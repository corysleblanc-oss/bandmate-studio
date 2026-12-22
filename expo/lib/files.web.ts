export type PickedFile = { uri: string; name: string; mimeType?: string; file?: unknown };

export async function readBytes(picked: PickedFile): Promise<Uint8Array> {
  if (picked.file instanceof Blob) return new Uint8Array(await picked.file.arrayBuffer());
  return fetchBytes(picked.uri);
}

export async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Download failed");
  return new Uint8Array(await response.arrayBuffer());
}

export async function uploadBytes(url: string, bytes: Uint8Array, mime: string): Promise<void> {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "content-type": mime, "x-upsert": "true" },
    body: new Blob([bytes as BlobPart], { type: mime }),
  });
  if (!response.ok) throw new Error("Upload failed");
}
