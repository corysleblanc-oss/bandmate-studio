import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";

export type PickedFile = { uri: string; name: string; mimeType?: string; file?: unknown };

/** The whole content of a file the person picked. */
export async function readBytes(picked: PickedFile): Promise<Uint8Array> {
  return new File(picked.uri).bytes();
}

/** The whole content of a file behind a link. */
export async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await expoFetch(url);
  if (!response.ok) throw new Error("Download failed");
  return new Uint8Array(await response.arrayBuffer());
}

/** Sends a file's content to the upload link the backend handed out. */
export async function uploadBytes(url: string, bytes: Uint8Array, mime: string): Promise<void> {
  const response = await expoFetch(url, {
    method: "PUT",
    headers: { "content-type": mime, "x-upsert": "true" },
    body: bytes as unknown as ArrayBuffer,
  });
  if (!response.ok) throw new Error("Upload failed");
}
