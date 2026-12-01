import { finalizeUpload } from "@workspace/api-client-react";

type UploadTarget = {
  uploadURL: string;
  objectPath: string;
};

export async function finalizeQworxUpload(objectPath: string): Promise<void> {
  await finalizeUpload({ objectPath });
}

export async function uploadQworxFile(
  file: File,
  uploadURL: string,
  objectPath: string,
): Promise<string> {
  const response = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("Media upload failed");
  await finalizeQworxUpload(objectPath);
  return objectPath;
}

export async function uploadQworxMedia(
  file: File,
  requestUpload: () => Promise<UploadTarget>,
): Promise<string> {
  const target = await requestUpload();
  return uploadQworxFile(file, target.uploadURL, target.objectPath);
}
