// Post-approval LOR documents:
// 1. Stamped hard copy of the approved LOR (uploaded by the student).
// 2. Admission proof / college ID of the institution the student joined
//    (uploaded by the student, or on their behalf by faculty/coordinator).
// Both notify the faculty member and all active placement coordinators.

const router = require('express').Router();
const multer = require('multer');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { notifyMany } = require('../services/notificationService');
const emailService = require('../services/emailService');
const { uploadToStorage } = require('../utils/storage');
const { buildScope, coordinatorCanAccessStudent } = require('../utils/scope');
const {
  DOC_PURPOSE,
  ADMISSION_DOC_TYPES,
  MAX_FILE_SIZE,
  markerForKind,
  isDocumentTemplate,
  parseMeta,
  serializeMeta,
  formatDocument,
  emptyDocuments,
  fetchDocumentsForLors,
  validateDocumentFile,
} = require('../services/lorDocumentService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
});

function uploadDocument(req, res, next) {
  upload.single('document')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File is too large. Maximum size is 5 MB.' });
      }
      return res.status(400).json({ error: 'Invalid file upload. Please try again.' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed' });
  });
}

function cleanText(value, max = 200) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function canAccessLor(user, lor) {
  if (!user || !lor) return false;
  if (user.role === 'student') return lor.student_id === user.id;
  if (user.role === 'faculty') return lor.faculty_id === user.id;
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator') return coordinatorCanAccessStudent(user, lor.student);
  return false;
}

async function loadLor(sb, id) {
  const { data, error } = await sb
    .from('lor_requests')
    .select(`
      *,
      student:users!lor_requests_student_id_fkey(id, name, email, usn, branch, batch),
      faculty:users!lor_requests_faculty_id_fkey(id, name, email, designation, department)
    `)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.letter_template === 'placement_cell' || isDocumentTemplate(data.letter_template)) {
    return null;
  }
  return data;
}

async function getActiveRecipients(sb, branch) {
  const { data } = await sb
    .from('users')
    .select('id, name, email, role, department, branch')
    .eq('role', 'coordinator')
    .eq('status', 'active');
  if (!branch) return data || [];
  // Notify only the coordinator(s) whose department maps to the student's branch.
  return (data || []).filter(u => buildScope(u).branches.includes(branch));
}

function roleLabel(role) {
  if (role === 'coordinator') return 'placement coordinator';
  if (role === 'faculty') return 'faculty member';
  if (role === 'admin') return 'administrator';
  return 'student';
}

// Find an existing document row for this LOR + kind.
async function findExistingDocument(sb, lor, kind) {
  const { data, error } = await sb
    .from('lor_requests')
    .select('*')
    .eq('letter_template', markerForKind(kind))
    .eq('student_id', lor.student_id);
  if (error) throw error;
  return (data || []).find(row => parseMeta(row.additional_info).lor_request_id === lor.id) || null;
}

async function saveDocument({ sb, req, lor, kind, uploader, isOnBehalf }) {
  const file = req.file;
  const fileError = validateDocumentFile(file, kind);
  if (fileError) return { error: fileError, status: 400 };

  let documentType = 'Stamped LOR Hard Copy';
  let collegeName = '';
  let note = '';

  if (kind === 'admission_doc') {
    const rawType = cleanText(req.body?.document_type, 80);
    documentType = ADMISSION_DOC_TYPES.includes(rawType) ? rawType : 'Other Document';
    collegeName = cleanText(req.body?.college_name, 200);
    note = cleanText(req.body?.note, 500);
    if (!collegeName) {
      return { error: 'Please enter the name of the college or university you joined.', status: 400 };
    }
  }

  let fileUrl;
  try {
    fileUrl = await uploadToStorage(sb, {
      folder: `documents/${lor.student_id}/${kind}`,
      buffer: file.buffer,
      originalName: file.originalname || (kind === 'hard_copy' ? 'stamped-lor.pdf' : 'admission-document'),
      contentType: file.mimetype || 'application/octet-stream',
    });
  } catch (uploadErr) {
    req.logger.error('Post-approval document upload error', {
      err: uploadErr.message,
      statusCode: uploadErr.statusCode || null,
      kind,
      size: file?.size || null,
      filename: file?.originalname || null,
    });
    if (/maximum allowed size|payload too large|too large|exceeded/i.test(uploadErr.message || '')) {
      return { error: 'This file is larger than the 5 MB upload limit. Please compress the PDF and try again.', status: 413 };
    }
    return { error: 'Could not upload the document. Please try again.', status: 502 };
  }

  const marker = markerForKind(kind);
  const now = new Date().toISOString();
  const meta = {
    lor_request_id: lor.id,
    kind,
    document_type: documentType,
    college_name: kind === 'admission_doc' ? collegeName : '',
    uploaded_by_role: uploader.role,
    uploaded_by_id: uploader.id,
    uploaded_by_name: uploader.name || '',
    original_name: cleanText(file.originalname, 180),
    note,
  };

  const payload = {
    student_id: lor.student_id,
    faculty_id: lor.faculty_id,
    purpose: DOC_PURPOSE,
    institution_name: kind === 'admission_doc' ? collegeName : (lor.institution_name || 'Stamped LOR Hard Copy'),
    program_name: documentType,
    pdf_url: fileUrl,
    status: 'approved',
    approved_at: now,
    letter_template: marker,
    additional_info: serializeMeta(meta),
  };

  const existing = await findExistingDocument(sb, lor, kind);

  let saved;
  if (existing) {
    const { data, error } = await sb
      .from('lor_requests')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error || !data) return { error: error?.message || 'Could not save the document.', status: 400 };
    saved = data;
  } else {
    const { data, error } = await sb
      .from('lor_requests')
      .insert(payload)
      .select('*')
      .single();
    if (error || !data) return { error: error?.message || 'Could not save the document.', status: 400 };
    saved = data;
  }

  const document = formatDocument(saved);
  const student = lor.student || {};
  const label = kind === 'hard_copy' ? 'stamped LOR hard copy' : 'admission proof';
  const target = kind === 'hard_copy'
    ? (lor.institution_name || lor.purpose || 'the LOR')
    : `${documentType} for ${collegeName}`;
  const actor = `${student.name || 'A student'}${student.usn ? ` (${student.usn})` : ''}`;
  const onBehalfNote = isOnBehalf ? ` on their behalf by ${roleLabel(uploader.role)} ${uploader.name || ''}`.replace(/\s+/g, ' ').trimEnd() : '';

  const title = kind === 'hard_copy'
    ? 'Stamped LOR hard copy submitted'
    : 'Admission document submitted';
  const message = isOnBehalf
    ? `${actor}'s ${label} (${target}) was uploaded${onBehalfNote}.`
    : `${actor} submitted the ${label} (${target}).`;

  const coordinators = await getActiveRecipients(sb, student.branch);
  const faculty = lor.faculty || (lor.faculty_id ? { id: lor.faculty_id } : null);
  const studentRecipient = lor.student_id
    ? { id: lor.student_id, name: student.name, email: student.email, role: 'student' }
    : null;

  const recipients = [
    faculty ? { id: faculty.id, name: faculty.name, email: faculty.email, role: 'faculty' } : null,
    ...coordinators,
    studentRecipient,
  ].filter(r => r && r.id && r.id !== uploader.id);

  const uniqueRecipients = [...new Map(recipients.map(r => [r.id, r])).values()];

  if (uniqueRecipients.length) {
    await notifyMany(sb, uniqueRecipients.map(r => r.id), {
      title,
      message,
      type: 'document',
      lorId: lor.id,
    });
  }

  for (const recipient of uniqueRecipients) {
    if (!recipient.email) continue;
    Promise.resolve(emailService.sendDocumentUploaded(recipient.email, recipient.name, {
      title,
      message,
      student,
      lor,
      document,
      kind,
      role: recipient.role,
    })).catch(() => {});
  }

  return { document, message: isOnBehalf ? 'Document uploaded on behalf of the student.' : 'Document submitted.' };
}

// Any permitted viewer can load the post-approval documents for a request.
router.get('/:id/documents', authMiddleware, async (req, res) => {
  const sb = req.supabase;
  try {
    const lor = await loadLor(sb, req.params.id);
    if (!lor) return res.status(404).json({ error: 'LOR request not found' });
    if (!canAccessLor(req.user, lor)) {
      return res.status(403).json({ error: 'You do not have permission to view these documents' });
    }
    const map = await fetchDocumentsForLors(sb, [lor]);
    res.json({ documents: map.get(lor.id) || emptyDocuments() });
  } catch (err) {
    req.logger.error('Document list error', { err: err.message });
    res.status(500).json({ error: 'Failed to load documents' });
  }
});

function safeFilePart(value, fallback) {
  return String(value || '')
    .replace(/[^\w\s.-]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || fallback;
}

// Authenticated proxy for previewing (?download=1 to download) a submitted
// document. Used by the in-portal preview modal so every viewer (student,
// faculty, scoped coordinator) gets a consistent, correctly named PDF.
router.get('/:id/documents/:kind/file', authMiddleware, async (req, res) => {
  const sb = req.supabase;
  try {
    const kind = cleanText(req.params.kind, 30);
    if (!['hard_copy', 'admission_doc'].includes(kind)) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const lor = await loadLor(sb, req.params.id);
    if (!lor) return res.status(404).json({ error: 'LOR request not found' });
    if (!canAccessLor(req.user, lor)) {
      return res.status(403).json({ error: 'You do not have permission to view this document' });
    }
    const map = await fetchDocumentsForLors(sb, [lor]);
    const doc = map.get(lor.id)?.[kind];
    if (!doc?.file_url) return res.status(404).json({ error: 'Document is not submitted yet' });

    const upstream = await fetch(doc.file_url);
    if (!upstream.ok) throw new Error(`Storage returned ${upstream.status}`);
    const buffer = Buffer.from(await upstream.arrayBuffer());

    const student = lor.student || {};
    const label = kind === 'hard_copy' ? 'Stamped-LOR' : safeFilePart(doc.document_type, 'Admission-Document');
    const safeName = [
      label,
      safeFilePart(student.name, 'Student'),
      safeFilePart(student.usn, ''),
    ].filter(Boolean).join('-');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}.pdf"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    req.logger.error('Document file proxy error', { err: err.message, kind: req.params.kind });
    res.status(502).json({ error: 'Could not load the document. Please try again.' });
  }
});

// Student: upload stamped hard copy or admission proof for an approved LOR.
router.post('/:id/documents', authMiddleware, requireRole('student'), uploadDocument, async (req, res) => {
  const sb = req.supabase;
  try {
    const kind = cleanText(req.body?.kind, 30);
    if (!['hard_copy', 'admission_doc'].includes(kind)) {
      return res.status(400).json({ error: 'Choose a valid document type.' });
    }
    const lor = await loadLor(sb, req.params.id);
    if (!lor) return res.status(404).json({ error: 'LOR request not found' });
    if (lor.student_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only upload documents for your own LOR requests' });
    }
    if (lor.status !== 'approved') {
      return res.status(400).json({ error: 'Documents can be uploaded only after the LOR is approved.' });
    }

    const result = await saveDocument({
      sb,
      req,
      lor,
      kind,
      uploader: { id: req.user.id, name: req.user.name, role: 'student' },
      isOnBehalf: false,
    });
    if (result.error) return res.status(result.status || 400).json({ error: result.error });

    const map = await fetchDocumentsForLors(sb, [lor]);
    res.status(201).json({
      message: result.message,
      document: result.document,
      documents: map.get(lor.id) || emptyDocuments(),
    });
  } catch (err) {
    req.logger.error('Student document upload error', { err: err.message });
    res.status(500).json({ error: 'Failed to submit the document' });
  }
});

// Faculty (assigned) / coordinator / admin: upload on behalf of the student.
router.post('/:id/documents/on-behalf', authMiddleware, requireRole('faculty', 'coordinator', 'admin'), uploadDocument, async (req, res) => {
  const sb = req.supabase;
  try {
    const kind = cleanText(req.body?.kind, 30);
    if (!['hard_copy', 'admission_doc'].includes(kind)) {
      return res.status(400).json({ error: 'Choose a valid document type.' });
    }
    const lor = await loadLor(sb, req.params.id);
    if (!lor) return res.status(404).json({ error: 'LOR request not found' });

    if (req.user.role === 'faculty' && lor.faculty_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only upload documents for requests assigned to you' });
    }
    if (req.user.role === 'coordinator' && !canAccessLor(req.user, lor)) {
      return res.status(403).json({ error: 'You can only upload documents for students in your department.' });
    }
    if (lor.status !== 'approved') {
      return res.status(400).json({ error: 'Documents can be uploaded only after the LOR is approved.' });
    }

    const result = await saveDocument({
      sb,
      req,
      lor,
      kind,
      uploader: { id: req.user.id, name: req.user.name, role: req.user.role },
      isOnBehalf: true,
    });
    if (result.error) return res.status(result.status || 400).json({ error: result.error });

    const map = await fetchDocumentsForLors(sb, [lor]);
    res.status(201).json({
      message: result.message,
      document: result.document,
      documents: map.get(lor.id) || emptyDocuments(),
    });
  } catch (err) {
    req.logger.error('On-behalf document upload error', { err: err.message });
    res.status(500).json({ error: 'Failed to upload the document' });
  }
});

module.exports = router;
