"""
BandBase track splitter.

Splits one song into five tracks (vocals, bass, drums, guitar, other) with Demucs and hands them
straight back to BandBase as MP3s. Nothing is kept here: the song and its tracks live only in a
temporary folder that disappears when the split ends.

Set up once:
  1. In Modal, create a secret named  bandbase-splitter  with one key,  BANDBASE_SPLIT_SECRET,
     holding the same phrase that is saved in BandBase.
  2. Run:  python -m modal deploy bandbase_splitter.py
  3. Copy the web address Modal prints for "start" into BandBase as MODAL_SPLIT_URL.
"""

import hashlib
import hmac
import json
import os
import subprocess
import tempfile
import urllib.request

import modal

app = modal.App("bandbase-splitter")
secret = modal.Secret.from_name("bandbase-splitter")

MODEL = "htdemucs_6s"  # vocals, drums, bass, guitar, piano, other
STEMS = ["vocals", "bass", "drums", "guitar", "other"]
MP3_BITRATE = "160k"
# Storage and BandBase turn away requests that don't say who they are.
AGENT = "BandBase-Splitter/1.0"


def _fetch_model():
    # Runs while the image is built, so a split never waits on downloading the model.
    from demucs.pretrained import get_model

    get_model(MODEL)


split_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    .pip_install("torch==2.1.2", "torchaudio==2.1.2", "numpy<2", "demucs==4.0.1")
    .run_function(_fetch_model)
)
web_image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]")


def _report(job: dict, status: str, error: str | None = None) -> None:
    """Tells BandBase how the split is going, signed with the shared phrase."""
    body = json.dumps({"jobId": job["jobId"], "status": status, **({"error": error} if error else {})})
    signature = hmac.new(os.environ["BANDBASE_SPLIT_SECRET"].encode(), body.encode(), hashlib.sha256).hexdigest()
    request = urllib.request.Request(
        job["callbackUrl"],
        data=body.encode(),
        method="POST",
        headers={"content-type": "application/json", "x-bandbase-signature": signature, "user-agent": AGENT},
    )
    try:
        urllib.request.urlopen(request, timeout=30).read()
    except Exception as problem:  # BandBase marks a silent split as lost on its own.
        print(f"could not report {status}: {problem}")


class SplitError(Exception):
    pass


@app.function(image=split_image, gpu="T4", memory=16384, timeout=1200, max_containers=1, secrets=[secret])
def split(job: dict) -> None:
    _report(job, "splitting")
    try:
        _split(job)
    except SplitError as problem:
        _report(job, "failed", str(problem))
        return
    except Exception as problem:
        print(f"split failed: {problem!r}")
        _report(job, "failed", "split_failed")
        return
    _report(job, "ready")


def _split(job: dict) -> None:
    import numpy as np
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    with tempfile.TemporaryDirectory() as folder:
        source = os.path.join(folder, "song")
        try:
            download = urllib.request.Request(job["sourceUrl"], headers={"user-agent": AGENT})
            with urllib.request.urlopen(download, timeout=300) as response, open(source, "wb") as file:
                while chunk := response.read(1 << 20):
                    file.write(chunk)
        except Exception:
            raise SplitError("download_failed")

        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", source],
            capture_output=True,
            text=True,
        )
        try:
            seconds = float(probe.stdout.strip())
        except ValueError:
            raise SplitError("download_failed")
        if seconds > float(job.get("maxSeconds", 600)) + 1:
            raise SplitError("too_long")

        model = get_model(MODEL)
        model.eval()
        rate = model.samplerate
        decoded = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", source, "-f", "f32le", "-ac", "2", "-ar", str(rate), "-"],
            capture_output=True,
        )
        if decoded.returncode != 0 or not decoded.stdout:
            raise SplitError("download_failed")
        mix = torch.from_numpy(np.frombuffer(decoded.stdout, dtype=np.float32).reshape(-1, 2).T.copy())

        # The same loudness handling Demucs' own command uses.
        reference = mix.mean(0)
        mean, spread = reference.mean(), reference.std() + 1e-8
        with torch.no_grad():
            parts = apply_model(model, ((mix - mean) / spread)[None], device="cuda", shifts=1, split=True, overlap=0.25)[0]
        parts = parts * spread + mean
        tracks = {name: parts[index].cpu() for index, name in enumerate(model.sources)}
        # The band asked for five tracks: piano joins "other".
        tracks["other"] = tracks["other"] + tracks.pop("piano")

        for stem in STEMS:
            audio = tracks[stem].clamp(-1, 1).T.contiguous().numpy().astype(np.float32)
            target = os.path.join(folder, f"{stem}.mp3")
            encoded = subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(rate), "-i", "-",
                 "-codec:a", "libmp3lame", "-b:a", MP3_BITRATE, target],
                input=audio.tobytes(),
                capture_output=True,
            )
            if encoded.returncode != 0:
                raise SplitError("split_failed")
            with open(target, "rb") as file:
                upload = urllib.request.Request(
                    job["uploads"][stem],
                    data=file.read(),
                    method="PUT",
                    headers={"content-type": "audio/mpeg", "x-upsert": "true", "user-agent": AGENT},
                )
            try:
                urllib.request.urlopen(upload, timeout=300).read()
            except Exception as problem:
                print(f"upload of {stem} failed: {problem!r}")
                raise SplitError("upload_failed")


@app.function(image=web_image, secrets=[secret])
@modal.fastapi_endpoint(method="POST")
def start(job: dict):
    """BandBase calls this to start a split. It answers at once; the split itself runs on its own."""
    from fastapi import HTTPException

    phrase = os.environ["BANDBASE_SPLIT_SECRET"]
    if not hmac.compare_digest(str(job.get("secret", "")).encode(), phrase.encode()):
        raise HTTPException(status_code=401, detail="Not allowed")
    uploads = job.get("uploads") or {}
    links = [job.get("sourceUrl"), job.get("callbackUrl"), *[uploads.get(stem) for stem in STEMS]]
    if not job.get("jobId") or not all(isinstance(link, str) and link.startswith("https://") for link in links):
        raise HTTPException(status_code=400, detail="Incomplete request")
    split.spawn({key: value for key, value in job.items() if key != "secret"})
    return {"ok": True}
