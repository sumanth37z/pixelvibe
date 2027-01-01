
const API_URL = import.meta.env.VITE_API_URL;

interface UploadUrlResponse {
  imageId: string;
  uploadUrl: string;
  objectKey: string;
  expiresIn: number;
}

export interface AWSImage {
  imageId: string;
  fileName: string;
  status: "uploading" | "processing" | "completed" | "failed";
  originalKey: string;
  processedKey: string | null;
  thumbnailKey: string | null;
  processedUrl: string | null;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  createdAt: string;
  processedAt: string | null;
}

export async function uploadImageToAWS(
  file: File,
  onProgress: (progress: number) => void,
): Promise<string> {
  if (!API_URL) {
    throw new Error("AWS API URL is missing. Check your .env file.");
  }

  const response = await fetch(`${API_URL}/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
    }),
  });

  if (!response.ok) {
    throw new Error(`Could not generate upload URL (${response.status})`);
  }

  const data: UploadUrlResponse = await response.json();

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", data.uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`S3 upload failed (${xhr.status})`));
    };

    xhr.onerror = () => reject(new Error("Network error during S3 upload"));
    xhr.send(file);
  });

  return data.imageId;
}

export async function getImagesFromAWS(): Promise<AWSImage[]> {
  if (!API_URL) {
    throw new Error("AWS API URL is missing. Check your .env file.");
  }

  const response = await fetch(`${API_URL}/images`);

  if (!response.ok) {
    throw new Error(`Could not load images (${response.status})`);
  }

  const data: { images: AWSImage[]; count: number } = await response.json();
  return data.images ?? [];
}
export async function deleteImageFromAWS(imageId: string): Promise<void> {
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/images/${encodeURIComponent(imageId)}`,
    {
      method: "DELETE",
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || "Failed to delete image");
  }
}