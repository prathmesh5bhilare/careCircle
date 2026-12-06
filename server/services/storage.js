import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

const localDirectory = () => resolve(process.env.FILE_DIRECTORY || 'private-files');
let client;
const aws = () => client ??= new S3Client({
  region: process.env.AWS_REGION,
  ...(process.env.S3_ENDPOINT && { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true })
});
const s3 = (Command, options) => aws().send(new Command({ Bucket: process.env.S3_BUCKET, ...options }));

export function fileType(buffer) {
  if (buffer.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (buffer.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  throw Object.assign(new Error('Upload a PDF, PNG, or JPEG.'), { status: 415 });
}

export async function storeFile(buffer, type) {
  const key = randomUUID();
  if (process.env.S3_BUCKET) {
    await s3(PutObjectCommand, { Key: key, Body: buffer, ContentType: type });
    return { key, storage: 's3' };
  }
  if (process.env.NODE_ENV === 'production' && !process.env.FILE_DIRECTORY) {
    throw Object.assign(new Error('Report storage is unavailable.'), { status: 503 });
  }
  await mkdir(localDirectory(), { recursive: true });
  await writeFile(join(localDirectory(), key), buffer, { flag: 'wx' });
  return { key, storage: 'local' };
}

export async function readStoredFile({ key, storage }) {
  if(storage==='demo' && key==='sample-lab')return readFile(new URL('../assets/sample-lab.pdf',import.meta.url));
  if (storage === 's3') {
    const file = await s3(GetObjectCommand, { Key: key });
    return Buffer.from(await file.Body.transformToByteArray());
  }
  return readFile(join(localDirectory(), key));
}

export async function deleteStoredFile({ key, storage }) {
  if (storage === 's3') await s3(DeleteObjectCommand, { Key: key });
  else await unlink(join(localDirectory(), key)).catch(error => { if (error.code !== 'ENOENT') throw error; });
}

