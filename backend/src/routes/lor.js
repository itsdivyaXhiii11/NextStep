const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { authMiddleware, requireRole } = require('../middleware/auth');
const emailService = require('../services/emailService');
const { notify } = require('../services/notificationService');
const { uploadToStorage } = require('../utils/storage');
const { buildScope, coordinatorScopeError, coordinatorCanAccessStudent } = require('../utils/scope');
const { cleanAdditionalInfo } = require('../services/pdfService');
const {
  fetchDocumentsForLors,
  emptyDocuments,
  isDocumentTemplate,
} = require('../services/lorDocumentService');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const PLACEMENT_MARKER = 'placement_cell';
const PLACEMENT_PURPOSES = ['Placement', 'Internship'];
const LOR_PURPOSES = [
  'Higher Studies Abroad',
  'Higher Studies in India',
  'Research Program',
  'Research Paper',
  'IEEE Program',
];
const ALLOWED_EXTS = ['.pdf', '.doc', '.docx'];
const ALLOWED_MIME = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
];

const LOR_SELECT = `
  *,
  student:users!lor_requests_student_id_fkey(name, usn, branch, batch),
  faculty:users!lor_requests_faculty_id_fkey(name, designation, department)
`;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 2 },
});

// Wrap multer so size/field errors come back as friendly JSON instead of a 500.
function uploadFields(req, res, next) {
  upload.fields([{ name: 'sop', maxCount: 1 }, { name: 'resume', maxCount: 1 }])(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File too large. Maximum size is 5 MB.' });
      }
      return res.status(400).json({ error: 'Invalid file upload. Please check the files and try again.' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed' });
  });
}

function validateUploadedFile(file, label) {
  if (!file) return null;
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTS.includes(ext)) {
    return `${label} must be a PDF, DOC or DOCX file.`;
  }
  if (file.mimetype && !ALLOWED_MIME.includes(file.mimetype)) {
    return `${label} must be a PDF, DOC or DOCX file.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `${label} is too large. Maximum size is 5 MB.`;
  }
  return null;
}

function canAccessRequest(user, lor) {
  if (!user || !lor) return false;
  if (user.role === 'student') return lor.student_id === user.id;
  if (user.role === 'faculty') return lor.faculty_id === user.id;
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator') return coordinatorCanAccessStudent(user, lor.student);
  return false;
}

// Student: submit new LOR request. Students must choose at least one faculty
// member and may add a second faculty member for the same request.
router.post('/', authMiddleware, requireRole('student'), uploadFields, async (req, res) => {
  const { faculty_id, faculty_id_2, purpose, institution_name, program_name, deadline, additional_info } = req.body;
  const sb = req.supabase;

  try {
    const cleanFacultyId = String(faculty_id || '').trim();
    const cleanFacultyId2 = String(faculty_id_2 || '').trim();
    const cleanPurpose = String(purpose || '').trim();

    if (!cleanFacultyId) return res.status(400).json({ error: 'Please select at least one faculty member.' });
    if (cleanFacultyId2 && cleanFacultyId2 === cleanFacultyId) {
      return res.status(400).json({ error: 'Please choose two different faculty members.' });
    }
    const selectedFacultyIds = [cleanFacultyId, cleanFacultyId2].filter(Boolean);
    if (selectedFacultyIds.length > 2) {
      return res.status(400).json({ error: 'You can choose up to two faculty members.' });
    }
    if (!cleanPurpose) return res.status(400).json({ error: 'Purpose is required.' });
    if (!LOR_PURPOSES.includes(cleanPurpose)) {
      return res.status(400).json({
        error: 'Faculty LOR requests are only for higher studies abroad/in India, research programs, research papers and IEEE programs. For placements and internships, use the Placements & Internships section.',
      });
    }
    if (deadline && Number.isNaN(Date.parse(deadline))) {
      return res.status(400).json({ error: 'Invalid deadline date.' });
    }

    // Validate files before touching the database
    const fileError = validateUploadedFile(req.files?.sop?.[0], 'Statement of Purpose')
      || validateUploadedFile(req.files?.resume?.[0], 'Resume');
    if (fileError) return res.status(400).json({ error: fileError });

    // Validate the chosen faculty and check duplicate pending requests in
    // parallel so the submit path needs one fewer round trip.
    const [facultyResult, duplicateResult] = await Promise.all([
      sb
        .from('users')
        .select('id, name, email, role, status')
        .in('id', selectedFacultyIds),
      sb
        .from('lor_requests')
        .select('faculty_id')
        .eq('student_id', req.user.id)
        .eq('status', 'pending')
        .in('faculty_id', selectedFacultyIds),
    ]);

    const { data: faculties, error: facultyError } = facultyResult;
    const { data: duplicates, error: duplicateError } = duplicateResult;

    if (facultyError) {
      return res.status(500).json({ error: 'Could not verify the selected faculty members. Please try again.' });
    }
    if (duplicateError) {
      return res.status(500).json({ error: 'Could not check existing requests. Please try again.' });
    }

    const facultyById = new Map((faculties || []).map(f => [f.id, f]));
    const chosenFaculties = selectedFacultyIds.map(id => facultyById.get(id));

    if (chosenFaculties.some(f => !f || f.role !== 'faculty' || f.status !== 'active')) {
      return res.status(400).json({ error: 'One or more selected faculty members are not available. Please choose active faculty members.' });
    }

    if (duplicates?.length) {
      const names = duplicates.map(d => facultyById.get(d.faculty_id)?.name).filter(Boolean);
      return res.status(409).json({
        error: `You already have a pending LOR request with ${names.length ? names.join(' and ') : 'one of the selected faculty members'}.`,
      });
    }

    let sop_url = null;
    let resume_url = null;

    try {
      const [sopFile, resumeFile] = [req.files?.sop?.[0], req.files?.resume?.[0]];
      const [uploadedSop, uploadedResume] = await Promise.all([
        sopFile
          ? uploadToStorage(sb, {
              folder: `sops/${req.user.id}`,
              buffer: sopFile.buffer,
              originalName: sopFile.originalname,
              contentType: sopFile.mimetype,
            })
          : Promise.resolve(null),
        resumeFile
          ? uploadToStorage(sb, {
              folder: `resumes/${req.user.id}`,
              buffer: resumeFile.buffer,
              originalName: resumeFile.originalname,
              contentType: resumeFile.mimetype,
            })
          : Promise.resolve(null),
      ]);
      sop_url = uploadedSop;
      resume_url = uploadedResume;
    } catch (uploadErr) {
      req.logger.error('File upload error', { err: uploadErr.message });
      return res.status(502).json({ error: 'Could not upload your files. Please try again.' });
    }

    const rows = selectedFacultyIds.map(fid => ({
      student_id: req.user.id,
      faculty_id: fid,
      purpose: cleanPurpose,
      institution_name: institution_name || null,
      program_name: program_name || null,
      deadline: deadline || null,
      additional_info: additional_info || null,
      sop_url,
      resume_url,
      status: 'pending',
    }));

    const { data: inserted, error } = await sb.from('lor_requests').insert(rows).select();
    if (error) return res.status(400).json({ error: error.message });

    const lors = inserted || [];
    const student = { name: req.user.name, usn: req.user.usn, branch: req.user.branch };

    // Notify all selected faculty in parallel; email delivery is fire-and-forget
    // so SMTP latency never delays the student's submit response.
    await Promise.all(lors.map(async (lor) => {
      const faculty = facultyById.get(lor.faculty_id);
      if (!faculty) return;

      await notify(sb, {
        userId: faculty.id,
        title: 'New LOR request',
        message: `${student.name || 'A student'}${student.usn ? ` (${student.usn})` : ''} has requested an LOR for ${lor.institution_name || lor.purpose}.`,
        type: 'lor',
        lorId: lor.id,
      });

      if (faculty.email) {
        Promise.resolve(emailService.sendLORRequest(faculty.email, faculty.name, student, lor)).catch(() => {});
      }
    }));

    res.status(201).json({
      message: `LOR request submitted to ${lors.length} faculty member${lors.length === 1 ? '' : 's'}`,
      lor: lors[0],
      lors,
    });
  } catch (err) {
    req.logger.error('LOR submit error', { err: err.message });
    res.status(500).json({ error: 'Failed to submit LOR request' });
  }
});

// Get LOR requests (role-based, paginated, searchable)
router.get('/', authMiddleware, async (req, res) => {
  const sb = req.supabase;
  const { status, search } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  try {
    // Coordinators only see requests of students in their mapped branch(es).
    // Fetching scoped rows first gives an accurate total under the embedded
    // student branch filter.
    if (req.user.role === 'coordinator') {
      const scope = buildScope(req.user);
      const scopeError = coordinatorScopeError(scope);
      if (scopeError) return res.status(403).json({ error: scopeError });

      const scopedRows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('lor_requests')
          .select(LOR_SELECT)
          .not('purpose', 'in', `(${PLACEMENT_PURPOSES.join(',')})`)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + 999);
        if (error) return res.status(400).json({ error: error.message });
        // Filter by the embedded student's branch in JS; PostgREST embedded
        // filters are left joins and cannot be relied on for strict scoping.
        scopedRows.push(...(data || []).filter(r => scope.branches.includes(r.student?.branch)));
        if (!data || data.length < 1000) break;
      }

      let filtered = scopedRows;
      if (status) filtered = filtered.filter(r => r.status === status);
      const term = String(search || '').trim().toLowerCase();
      if (term) {
        filtered = filtered.filter(r => [
          r.student?.name, r.student?.usn, r.faculty?.name,
          r.purpose, r.institution_name, r.program_name,
        ].some(v => String(v || '').toLowerCase().includes(term)));
      }
      const pageRows = filtered.slice(offset, offset + limit);
      let requests = pageRows;
      try {
        const docsMap = await fetchDocumentsForLors(sb, pageRows);
        requests = pageRows.map(r => ({ ...r, documents: docsMap.get(r.id) || emptyDocuments() }));
      } catch (docErr) {
        req.logger.error('Document attach error', { err: docErr.message });
        requests = pageRows.map(r => ({ ...r, documents: emptyDocuments() }));
      }
      return res.json({ requests, total: filtered.length, page, limit });
    }

    let query = sb.from('lor_requests')
      .select(LOR_SELECT, { count: 'exact' })
      .not('purpose', 'in', `(${PLACEMENT_PURPOSES.join(',')})`)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (req.user.role === 'student') query = query.eq('student_id', req.user.id);
    else if (req.user.role === 'faculty') query = query.eq('faculty_id', req.user.id);

    if (status) query = query.eq('status', status);

    // Optional search (used by the faculty requests screen). Matches text
    // fields on the request plus the student/faculty name, USN or email.
    const term = String(search || '').replace(/[,()"']/g, ' ').trim();
    if (term) {
      const like = `%${term}%`;
      const [byName, byUsn, byEmail] = await Promise.all([
        sb.from('users').select('id').ilike('name', like).limit(50),
        sb.from('users').select('id').ilike('usn', like).limit(50),
        sb.from('users').select('id').ilike('email', like).limit(50),
      ]);
      const userIds = [...new Set([
        ...(byName.data || []), ...(byUsn.data || []), ...(byEmail.data || []),
      ].map(u => u.id))];

      const orParts = [
        `purpose.ilike."${like}"`,
        `institution_name.ilike."${like}"`,
        `program_name.ilike."${like}"`,
      ];
      if (userIds.length) {
        orParts.push(`student_id.in.(${userIds.join(',')})`, `faculty_id.in.(${userIds.join(',')})`);
      }
      query = query.or(orParts.join(','));
    }

    const { data, error, count } = await query;
    if (error) return res.status(400).json({ error: error.message });

    // Attach post-approval documents (stamped hard copy + admission proof).
    let requests = data || [];
    try {
      const docsMap = await fetchDocumentsForLors(sb, requests);
      requests = requests.map(r => ({
        ...r,
        documents: docsMap.get(r.id) || emptyDocuments(),
      }));
    } catch (docErr) {
      req.logger.error('Document attach error', { err: docErr.message });
      requests = requests.map(r => ({ ...r, documents: emptyDocuments() }));
    }

    res.json({ requests, total: count, page, limit });
  } catch (err) {
    req.logger.error('LOR list error', { err: err.message });
    res.status(500).json({ error: 'Failed to fetch LOR requests' });
  }
});

// Activity is read only after the same per-request access check as the letter.
router.get('/:id/activity', authMiddleware, async (req, res) => {
  const sb = req.supabase;
  try {
    const { data: lor, error } = await sb.from('lor_requests')
      .select('id, student_id, faculty_id, letter_template, student:users!lor_requests_student_id_fkey(branch)')
      .eq('id', req.params.id).single();
    if (error || !lor || lor.letter_template === PLACEMENT_MARKER || isDocumentTemplate(lor.letter_template)) {
      return res.status(404).json({ error: 'LOR request not found' });
    }
    if (!canAccessRequest(req.user, lor)) {
      return res.status(403).json({ error: 'You do not have permission to view this request' });
    }
    const { data: events, error: activityError } = await sb.from('lor_activity')
      .select('id, event_type, occurred_at').eq('lor_id', lor.id)
      .order('occurred_at', { ascending: true }).order('id', { ascending: true });
    if (activityError) {
      req.logger.error('LOR activity load error', { err: activityError.message });
      return res.status(503).json({ error: 'Activity history is temporarily unavailable.' });
    }
    res.json({ events: events || [] });
  } catch (err) {
    req.logger.error('LOR activity load error', { err: err.message });
    res.status(500).json({ error: 'Failed to load activity history.' });
  }
});

// Get single LOR (students: own only, faculty: assigned only, coordinator/admin: all)
router.get('/:id', authMiddleware, async (req, res) => {
  const { data, error } = await req.supabase.from('lor_requests')
    .select(LOR_SELECT)
    .eq('id', req.params.id)
    .single();

  if (error || !data || data.letter_template === PLACEMENT_MARKER || isDocumentTemplate(data.letter_template)) {
    return res.status(404).json({ error: 'LOR request not found' });
  }
  if (!canAccessRequest(req.user, data)) {
    return res.status(403).json({ error: 'You do not have permission to view this request' });
  }
  let documents = emptyDocuments();
  try {
    const docsMap = await fetchDocumentsForLors(req.supabase, [data]);
    documents = docsMap.get(data.id) || emptyDocuments();
  } catch (docErr) {
    req.logger.error('Document attach error', { err: docErr.message });
  }
  res.json({ ...data, documents });
});

// Student: withdraw own pending request
router.patch('/:id/withdraw', authMiddleware, requireRole('student'), async (req, res) => {
  const sb = req.supabase;

  try {
    const { data: existing, error: fetchError } = await sb
      .from('lor_requests')
      .select('id, student_id, faculty_id, purpose, institution_name, status, letter_template')
      .eq('id', req.params.id)
      .single();

    if (fetchError || !existing || existing.letter_template === PLACEMENT_MARKER || isDocumentTemplate(existing.letter_template)) return res.status(404).json({ error: 'LOR request not found' });
    if (existing.student_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only withdraw your own requests' });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be withdrawn' });
    }

    const { data: updated, error } = await sb.from('lor_requests')
      .update({
        status: 'withdrawn',
        withdrawn_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .eq('status', 'pending')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(name, usn, branch, batch),
        faculty:users!lor_requests_faculty_id_fkey(name, email, designation, department)
      `)
      .single();

    if (error || !updated || updated.letter_template === PLACEMENT_MARKER || isDocumentTemplate(updated.letter_template)) {
      return res.status(409).json({ error: 'This request could not be withdrawn because it is no longer pending' });
    }

    const student = { name: req.user.name, usn: req.user.usn, branch: req.user.branch };

    await notify(sb, {
      userId: existing.faculty_id,
      title: 'LOR request withdrawn',
      message: `${student.name || 'A student'} withdrew their LOR request for ${updated.institution_name || updated.purpose}.`,
      type: 'lor',
      lorId: updated.id,
    });

    if (updated.faculty?.email) {
      emailService.sendLORWithdrawn(updated.faculty.email, updated.faculty.name, student, updated);
    }

    res.json({ message: 'LOR request withdrawn', lor: updated });
  } catch (err) {
    req.logger.error('LOR withdraw error', { err: err.message });
    res.status(500).json({ error: 'Failed to withdraw request' });
  }
});

// Student: reopen an approved request when they want the letter edited.
// The request goes back to the assigned faculty with the change note attached.
router.patch('/:id/request-changes', authMiddleware, requireRole('student'), async (req, res) => {
  const note = String(req.body?.note || '').replace(/\s+/g, ' ').trim();
  if (!note) return res.status(400).json({ error: 'Please describe the changes you need.' });
  if (note.length > 1000) return res.status(400).json({ error: 'Change request must be 1000 characters or fewer.' });

  const sb = req.supabase;

  try {
    const { data: existing, error: fetchError } = await sb
      .from('lor_requests')
      .select('id, student_id, faculty_id, additional_info, status, letter_template')
      .eq('id', req.params.id)
      .single();

    if (fetchError || !existing || existing.letter_template === PLACEMENT_MARKER || isDocumentTemplate(existing.letter_template)) return res.status(404).json({ error: 'LOR request not found' });
    if (existing.student_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only request changes to your own requests' });
    }
    if (existing.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved requests can be reopened for changes' });
    }

    const originalInfo = cleanAdditionalInfo(existing.additional_info);
    const updatedInfo = `${originalInfo ? `${originalInfo}\n\n` : ''}[Change requested] ${note}`;

    const { data: updated, error } = await sb
      .from('lor_requests')
      .update({
        status: 'pending',
        pdf_url: null,
        approved_at: null,
        decision_at: null,
        faculty_remarks: null,
        additional_info: updatedInfo,
      })
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .eq('status', 'approved')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch),
        faculty:users!lor_requests_faculty_id_fkey(name, email, designation, department, phone)
      `)
      .single();

    if (error || !updated) {
      return res.status(409).json({ error: 'This request can no longer be reopened for changes.' });
    }

    const student = { name: req.user.name, usn: req.user.usn, branch: req.user.branch };

    await notify(sb, {
      userId: existing.faculty_id,
      title: 'Change requested',
      message: `${student.name || 'A student'}${student.usn ? ` (${student.usn})` : ''} requested changes to their LOR: ${note}`,
      type: 'lor',
      lorId: updated.id,
    });

    if (updated.faculty?.email) {
      emailService.sendLORChangeRequest(updated.faculty.email, updated.faculty.name, student, updated, note);
    }

    res.json({ message: 'Change request sent to faculty', lor: updated });
  } catch (err) {
    req.logger.error('Request changes error', { err: err.message });
    res.status(500).json({ error: 'Failed to send change request' });
  }
});

// Student: update placement outcome (own, approved requests only)
router.patch('/:id/outcome', authMiddleware, requireRole('student'), async (req, res) => {
  const { placement_status, company_name, offer_type, package_lpa, program_admitted } = req.body || {};

  const ALLOWED_OUTCOMES = ['placed', 'higher_studies', 'not_placed', 'pending'];
  if (placement_status !== undefined && placement_status !== null && placement_status !== '' &&
      !ALLOWED_OUTCOMES.includes(placement_status)) {
    return res.status(400).json({ error: 'Invalid placement status' });
  }

  let packageValue = null;
  if (package_lpa !== undefined && package_lpa !== null && package_lpa !== '') {
    const n = Number(package_lpa);
    if (!Number.isFinite(n) || n < 0 || n > 999.99) {
      return res.status(400).json({ error: 'Package must be a number between 0 and 999.99 LPA' });
    }
    packageValue = n;
  }

  const sb = req.supabase;

  try {
    const { data: existing, error: fetchError } = await sb
      .from('lor_requests')
      .select('id, student_id, status, letter_template')
      .eq('id', req.params.id)
      .single();

    if (fetchError || !existing || existing.letter_template === PLACEMENT_MARKER || isDocumentTemplate(existing.letter_template)) return res.status(404).json({ error: 'LOR request not found' });
    if (existing.student_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own requests' });
    }
    if (existing.status !== 'approved') {
      return res.status(400).json({ error: 'Outcome can only be updated for approved requests' });
    }

    const { data, error } = await sb.from('lor_requests')
      .update({
        placement_status: placement_status || null,
        company_name: company_name || null,
        offer_type: offer_type || null,
        package_lpa: packageValue,
        program_admitted: program_admitted || null,
        outcome_updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .eq('status', 'approved')
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    res.json({ message: 'Outcome updated', data });
  } catch (err) {
    req.logger.error('Outcome update error', { err: err.message });
    res.status(500).json({ error: 'Failed to update outcome' });
  }
});

// Download PDF (same access rules as viewing a single request)
router.get('/:id/download', authMiddleware, async (req, res) => {
  const { data, error } = await req.supabase.from('lor_requests')
    .select(`
      id, student_id, faculty_id, pdf_url, status, letter_template,
      student:users!lor_requests_student_id_fkey(name, branch, batch)
    `)
    .eq('id', req.params.id)
    .single();

  if (error || !data || data.letter_template === PLACEMENT_MARKER || isDocumentTemplate(data.letter_template)) {
    return res.status(404).json({ error: 'LOR request not found' });
  }
  if (!canAccessRequest(req.user, data)) {
    return res.status(403).json({ error: 'You do not have permission to download this PDF' });
  }
  if (!data.pdf_url) return res.status(404).json({ error: 'PDF not available' });
  res.json({ url: data.pdf_url });
});

// One-click PDF download: stream the generated college-template PDF as an
// attachment so the browser saves it directly instead of opening a viewer.
router.get('/:id/pdf', authMiddleware, async (req, res) => {
  const { data, error } = await req.supabase.from('lor_requests')
    .select(`
      id, student_id, faculty_id, pdf_url, status, letter_template,
      student:users!lor_requests_student_id_fkey(name, usn, branch, batch),
      faculty:users!lor_requests_faculty_id_fkey(name)
    `)
    .eq('id', req.params.id)
    .single();

  if (error || !data || data.letter_template === PLACEMENT_MARKER || isDocumentTemplate(data.letter_template)) {
    return res.status(404).json({ error: 'LOR request not found' });
  }
  if (!canAccessRequest(req.user, data)) {
    return res.status(403).json({ error: 'You do not have permission to download this PDF' });
  }
  if (data.status !== 'approved' || !data.pdf_url) {
    return res.status(404).json({ error: 'PDF is not available until the faculty approves the letter' });
  }

  try {
    const upstream = await fetch(data.pdf_url);
    if (!upstream.ok) throw new Error(`Storage returned ${upstream.status}`);
    const buffer = Buffer.from(await upstream.arrayBuffer());

    const safeStudent = `${data.student?.name || 'Student'}${data.student?.usn ? `-${data.student.usn}` : ''}`
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Student';
    const safeFaculty = String(data.faculty?.name || '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    const safeName = safeFaculty ? `${safeStudent}-${safeFaculty}` : safeStudent;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="LOR-${safeName}.pdf"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    req.logger.error('PDF download proxy error', { err: err.message });
    res.status(502).json({ error: 'Could not download the LOR PDF. Please try again.' });
  }
});

module.exports = router;
