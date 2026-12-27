// Amazon S3 storage for the site's photos and admin data.
//   work/, clients/, founder/  -> photos, publicly readable (bucket policy)
//   data/                      -> JSON lists and settings, private
//
// Environment (Vercel -> Project Settings -> Environment Variables):
//   S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

// Raster formats only: the bucket serves these publicly, so nothing a browser
// could run as a page or script (HTML, SVG) may be stored.
const IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
};

export class StorageError extends Error {}

let client;
function s3() {
  const { S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_BUCKET || !S3_REGION || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new StorageError("S3 environment variables are missing");
  }
  client ??= new S3Client({
    region: S3_REGION,
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
  });
  return client;
}

async function send(command) {
  try {
    return await s3().send(command);
  } catch (err) {
    if (err instanceof StorageError || err?.name === "NoSuchKey") throw err;
    throw new StorageError(`${command.constructor.name}: ${err?.name} ${err?.message}`);
  }
}

const publicBase = () => `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION}.amazonaws.com/`;

// null means "this file was never created". Any other problem throws, so
// callers can't mistake unreachable storage for an empty list and then save
// that emptiness over real data.
export async function readJson(name) {
  let body;
  try {
    const res = await send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `data/${name}` }));
    body = await res.Body.transformToString();
  } catch (err) {
    if (err?.name === "NoSuchKey") return null;
    throw err instanceof StorageError ? err : new StorageError(`Reading data/${name}: ${err?.message}`);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new StorageError(`data/${name} is not valid JSON`);
  }
}

export async function writeJson(name, value) {
  await send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: `data/${name}`,
      Body: JSON.stringify(value, null, 2),
      ContentType: "application/json",
      CacheControl: "no-store",
    }),
  );
}

export const isSupportedImage = (type) => Object.hasOwn(IMAGE_EXTENSIONS, type);

// Every upload gets a new name, so browsers can cache photos for good.
export async function putImage(folder, buffer, type) {
  const key = `${folder}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[type]}`;
  await send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: type,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return publicBase() + key;
}

// Best effort: a leftover photo is harmless, so this never fails the request.
// URLs outside our bucket (e.g. the old Vercel store) are left alone.
export async function deleteImage(url) {
  try {
    if (!url?.startsWith(publicBase())) return;
    const key = decodeURIComponent(url.slice(publicBase().length));
    await send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  } catch (err) {
    console.error("[storage] could not delete old photo:", err?.message);
  }
}

// Wraps a route: storage trouble becomes a clear 503 instead of an empty list.
export function withStorage(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      if (!(err instanceof StorageError)) throw err;
      console.error("[storage]", err.message);
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({ error: "Photo storage can't be reached right now, so nothing was saved. Please try again later." });
    }
  };
}
