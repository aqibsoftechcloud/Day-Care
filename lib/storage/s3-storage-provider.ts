import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import type { StorageProvider, UploadInput } from "./types";

const REGION = process.env.AWS_REGION || "ap-south-1";
const BUCKET = process.env.S3_BUCKET_NAME;
const PUBLIC_BASE_URL = process.env.S3_PUBLIC_BASE_URL;

const s3 = new S3Client({ region: REGION });

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

export class S3StorageProvider implements StorageProvider {
  async upload(input: UploadInput, folder: string): Promise<string> {
    if (!BUCKET || !PUBLIC_BASE_URL) {
      throw new Error("S3 bucket or public image URL is not configured");
    }

    const extension = EXTENSIONS[input.mimeType];

    if (!extension) {
      throw new Error(`Unsupported MIME type: ${input.mimeType}`);
    }

    const safeFolder = folder.replace(/[^a-z0-9-]/gi, "");
    const key = `${safeFolder}/${randomUUID()}${extension}`;

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: input.buffer,
        ContentType: input.mimeType,
      })
    );

    return `${PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
  }

  async delete(storedPath: string): Promise<void> {
    if (!BUCKET || !PUBLIC_BASE_URL) return;

    const base = PUBLIC_BASE_URL.replace(/\/$/, "");

    // Preserve existing local uploads and unrelated external URLs.
    if (!storedPath.startsWith(`${base}/`)) return;

    const key = storedPath.slice(base.length + 1);

    await s3.send(
      new DeleteObjectCommand({
        Bucket: BUCKET,
        Key: key,
      })
    );
  }
}
