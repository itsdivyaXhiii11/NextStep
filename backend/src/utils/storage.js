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

async function uploadToStorage(supabase, { folder, buffer, originalName, contentType }) {
  if (!supabase) throw new Error('Storage client unavailable');
  if (!buffer) throw new Error('No file data to upload');

  const cleanFolder = String(folder || '').replace(/^\/+|\/+$/g, '');
  if (!cleanFolder) throw new Error('Upload folder is required');

  const safeName = sanitizeFilename(originalName);
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${cleanFolder}/${unique}_${safeName}`;

  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(filePath, buffer, {
    contentType: contentType || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    throw new Error(error.message || 'File upload failed');
  }

  const { data } = bucket.getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Could not generate public URL for uploaded file');
  }

  return data.publicUrl;
}

module.exports = { uploadToStorage, sanitizeFilename };
