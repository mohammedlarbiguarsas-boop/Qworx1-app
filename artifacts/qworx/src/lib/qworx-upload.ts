import { finalizeUpload } from "@workspace/api-client-react";

type UploadTarget = {
  uploadURL: string;
  objectPath: string;
};

export type UploadVisibility = "authenticated" | "private";

export async function finalizeQworxUpload(
  objectPath: string,
  visibility: UploadVisibility = "authenticated",
): Promise<void> {
  await finalizeUpload({ objectPath, visibility });
}

export async function uploadQworxFile(
  file: File,
  uploadURL: string,
  objectPath: string,
  visibility: UploadVisibility = "authenticated",
): Promise<string> {
  const response = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("Media upload failed");
  await finalizeQworxUpload(objectPath, visibility);
  return objectPath;
}

export async function uploadQworxMedia(
  file: File,
  requestUpload: () => Promise<UploadTarget>,
): Promise<string> {
  const target = await requestUpload();
  return uploadQworxFile(file, target.uploadURL, target.objectPath);
}
