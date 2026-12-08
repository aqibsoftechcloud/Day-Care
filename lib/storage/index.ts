import { LocalStorageProvider } from "./local-storage-provider";
import { S3StorageProvider } from "./s3-storage-provider";
import type { StorageProvider } from "./types";

export type { StorageProvider, UploadInput } from "./types";

export const storageProvider: StorageProvider =
  process.env.S3_BUCKET_NAME && process.env.S3_PUBLIC_BASE_URL
    ? new S3StorageProvider()
    : new LocalStorageProvider();
