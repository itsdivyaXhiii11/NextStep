// Post-approval LOR documents (stamped hard copy + admission proof).
// The live schema has no dedicated table for these files, so each document is
// stored as a lor_requests row with a dedicated letter_template marker and
// purpose 'Placement'. That keeps documents out of every LOR queue, count,
// report and placement query (which all filter on purpose or the placement
// marker). The original LOR id is kept inside the JSON metadata.

const path = require('path');

const DOC_PURPOSE = 'Placement';
const HARD_COPY_MARKER = 'lor_hard_copy';
const ADMISSION_MARKER = 'admission_doc';
const DOC_MARKERS = [HARD_COPY_MARKER, ADMISSION_MARKER];
const DOC_KINDS = ['hard_copy', 'admission_doc'];
const ADMISSION_DOC_TYPES = [
  'College ID Card',
  'Admission Letter',
  'Fee Receipt',
  'Other Document',
];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const HARD_COPY_EXTS = ['.pdf'];
const HARD_COPY_MIME = ['application/pdf', 'application/octet-stream'];
// The storage bucket only accepts PDF documents, so admission proof is
// uploaded as a PDF (scan or export the ID card / admission letter as PDF).
const ADMISSION_EXTS = ['.pdf'];
const ADMISSION_MIME = ['application/pdf', 'application/octet-stream'];

function markerForKind(kind) {
  return kind === 'hard_copy' ? HARD_COPY_MARKER : ADMISSION_MARKER;
}

function kindForMarker(marker) {
  if (marker === HARD_COPY_MARKER) return 'hard_copy';
  if (marker === ADMISSION_MARKER) return 'admission_doc';
  return null;
}

function isDocumentTemplate(template) {
  return DOC_MARKERS.includes(template);
}

function parseMeta(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function serializeMeta(meta) {
  return JSON.stringify(meta);
}

function formatDocument(row) {
  if (!row) return null;
  const meta = parseMeta(row.additional_info);
  const kind = meta.kind || kindForMarker(row.letter_template);
  return {
    id: row.id,
    kind,
    lor_request_id: meta.lor_request_id || null,
    document_type: meta.document_type || (kind === 'hard_copy' ? 'Stamped LOR Hard Copy' : 'Other Document'),
    college_name: meta.college_name || (kind === 'admission_doc' ? row.institution_name || '' : ''),
    institution_name: row.institution_name || '',
    program_name: row.program_name || '',
    file_url: row.pdf_url || null,
    original_name: meta.original_name || '',
    uploaded_by_role: meta.uploaded_by_role || 'student',
    uploaded_by_id: meta.uploaded_by_id || null,
    uploaded_by_name: meta.uploaded_by_name || '',
    note: meta.note || '',
    uploaded_at: row.approved_at || row.created_at || null,
  };
}

function emptyDocuments() {
  return { hard_copy: null, admission_doc: null };
}

// Attach { hard_copy, admission_doc } to each LOR in a single extra query.
async function fetchDocumentsForLors(sb, lors) {
  const map = new Map();
  if (!Array.isArray(lors) || !lors.length) return map;

  const studentIds = [...new Set(lors.map(l => l.student_id).filter(Boolean))];
  if (!studentIds.length) return map;

  const { data, error } = await sb
    .from('lor_requests')
    .select('*')
    .in('letter_template', DOC_MARKERS)
    .in('student_id', studentIds);

  if (error) throw error;

  for (const row of data || []) {
    const meta = parseMeta(row.additional_info);
    const lorId = meta.lor_request_id;
    if (!lorId) continue;
    if (!map.has(lorId)) map.set(lorId, emptyDocuments());
    const kind = meta.kind || kindForMarker(row.letter_template);
    if (kind) map.get(lorId)[kind] = formatDocument(row);
  }
  return map;
}

function validateDocumentFile(file, kind) {
  if (!file) {
    return kind === 'hard_copy'
      ? 'Please upload the stamped LOR hard copy as a PDF.'
      : 'Please upload the admission document.';
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = kind === 'hard_copy' ? HARD_COPY_EXTS : ADMISSION_EXTS;
  const allowedMime = kind === 'hard_copy' ? HARD_COPY_MIME : ADMISSION_MIME;

  if (!allowedExts.includes(ext) || (file.mimetype && !allowedMime.includes(file.mimetype))) {
    return kind === 'hard_copy'
      ? 'The stamped LOR hard copy must be a PDF file.'
      : 'The admission document must be a PDF file.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'File is too large. Maximum size is 5 MB.';
  }
  return null;
}

module.exports = {
  DOC_PURPOSE,
  HARD_COPY_MARKER,
  ADMISSION_MARKER,
  DOC_MARKERS,
  DOC_KINDS,
  ADMISSION_DOC_TYPES,
  MAX_FILE_SIZE,
  markerForKind,
  kindForMarker,
  isDocumentTemplate,
  parseMeta,
  serializeMeta,
  formatDocument,
  emptyDocuments,
  fetchDocumentsForLors,
  validateDocumentFile,
};
