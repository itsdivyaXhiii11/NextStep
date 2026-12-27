// Shared Supabase Storage upload helper (Member 2, task 1).
// Throws on failure so callers never save a broken file URL.

const path = require('path');

const BUCKET = 'nextstep-files';

function sanitizeFilename(originalName) {
  const base = path.basename(String(originalName || 'file'));
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(-120);
  return cleaned || 'file';
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isRetryableStorageError(message, statusCode) {
  if (statusCode >= 500 || statusCode === 429 || statusCode === 408) return true;
  return /fetch failed|network|timeout|timed out|econn|enotfound|etimedout|socket|temporar|service unavailable|bad gateway/i
    .test(String(message || ''));
}

async function uploadToStorage(supabase, { folder, buffer, originalName, contentType }) {
  if (!supabase) throw new Error('Storage client unavailable');
  if (!buffer) throw new Error('No file data to upload');

  const cleanFolder = String(folder || '').replace(/^\/+|\/+$/g, '');
  if (!cleanFolder) throw new Error('Upload folder is required');

  const safeName = sanitizeFilename(originalName);
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${cleanFolder}/${unique}_${safeName}`;

  const bucket = supabase.storage.from(BUCKET);
  let lastError = null;

  // Supabase Storage can occasionally fail with a transient network/DNS error
  // (especially from hosted backends). Retry those a couple of times with a
  // short backoff before giving up; permanent errors (MIME type, bucket, size)
  // are returned immediately.
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const { error } = await bucket.upload(filePath, buffer, {
        contentType: contentType || 'application/octet-stream',
        upsert: false,
      });
      if (!error) {
        const { data } = bucket.getPublicUrl(filePath);
        if (!data?.publicUrl) {
          throw new Error('Could not generate public URL for uploaded file');
        }
        return data.publicUrl;
      }
      const err = new Error(error.message || 'File upload failed');
      err.statusCode = error.statusCode || error.status;
      lastError = err;
      if (!isRetryableStorageError(err.message, err.statusCode)) throw err;
    } catch (err) {
      lastError = err;
      if (!isRetryableStorageError(err.message, err.statusCode)) throw err;
    }
    if (attempt < 3) await sleep(attempt === 1 ? 450 : 1100);
  }

  throw lastError || new Error('File upload failed');
}

module.exports = { uploadToStorage, sanitizeFilename };
