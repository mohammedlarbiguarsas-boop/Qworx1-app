type UploadTarget = {
  uploadURL: string;
  objectPath: string;
};

export async function uploadQworxMedia(
  file: File,
  requestUpload: () => Promise<UploadTarget>,
): Promise<string> {
  const target = await requestUpload();
  const response = await fetch(target.uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("Media upload failed");
  return target.objectPath;
}
