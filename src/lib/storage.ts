import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { MAX_RESUME_BYTES } from "@/lib/constants";

function config() {
  const e = env();
  if (!e.R2_ACCOUNT_ID || !e.R2_ACCESS_KEY_ID || !e.R2_SECRET_ACCESS_KEY || !e.R2_BUCKET) {
    throw new Error("File storage is not configured. Set the R2_* environment variables.");
  }
  return e;
}

let client: S3Client | undefined;
function s3() {
  const e = config();
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.R2_ACCESS_KEY_ID!, secretAccessKey: e.R2_SECRET_ACCESS_KEY! },
    // R2 does not accept the SDK's default CRC32 checksum parameters on presigned requests.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket: e.R2_BUCKET! };
}

export function storageConfigured(): boolean {
  const e = env();
  return Boolean(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET);
}

export async function signResumeUpload(userId: string): Promise<{ key: string; url: string }> {
  const { client, bucket } = s3();
  const key = `resumes/${userId}/${randomUUID()}.pdf`;
  const url = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: "application/pdf" }),
    { expiresIn: 300 },
  );
  return { key, url };
}

/**
 * Presigned PUTs cannot enforce a size limit on R2, so the upload is verified after the fact:
 * size is checked with HEAD and the first bytes must be the PDF magic number. Bad objects are deleted.
 */
export async function verifyUploadedPdf(key: string): Promise<{ ok: true; size: number } | { ok: false; reason: string }> {
  const { client, bucket } = s3();
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    const size = head.ContentLength ?? 0;
    if (size <= 0 || size > MAX_RESUME_BYTES) {
      await deleteObject(key);
      return { ok: false, reason: "Resume must be a PDF of 5 MB or smaller." };
    }
    const part = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: "bytes=0-4" }));
    const bytes = await part.Body?.transformToByteArray();
    const magic = bytes ? Buffer.from(bytes).toString("latin1") : "";
    if (magic !== "%PDF-") {
      await deleteObject(key);
      return { ok: false, reason: "That file is not a valid PDF." };
    }
    return { ok: true, size };
  } catch {
    return { ok: false, reason: "The upload could not be found. Try again." };
  }
}

export async function copyObject(sourceKey: string, destKey: string): Promise<void> {
  const { client, bucket } = s3();
  await client.send(new CopyObjectCommand({ Bucket: bucket, Key: destKey, CopySource: `${bucket}/${sourceKey}` }));
}

export async function deleteObject(key: string): Promise<void> {
  const { client, bucket } = s3();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function signDownload(key: string, filename: string): Promise<string> {
  const { client, bucket } = s3();
  const safe = filename.replace(/[^\w.\- ]+/g, "_").slice(0, 100) || "resume.pdf";
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `inline; filename="${safe}"`,
    }),
    { expiresIn: 60 },
  );
}
