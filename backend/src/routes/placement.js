// Placement & Internship Cell
// Offers are stored in lor_requests using a dedicated marker so the existing
// live schema does not need a migration. They never appear in LOR queues,
// counts or reports, and no faculty member is involved.

const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { notify, notifyMany } = require('../services/notificationService');
const emailService = require('../services/emailService');
const { uploadToStorage } = require('../utils/storage');
const {
  buildScope,
  coordinatorScopeError,
  coordinatorCanAccessStudent,
} = require('../utils/scope');
const { BRANCHES } = require('../constants/academics');

const PLACEMENT_MARKER = 'placement_cell';
const CATEGORIES = ['Placement', 'Internship'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTS = ['.pdf'];
const ALLOWED_MIME = ['application/pdf', 'application/octet-stream'];
const PAGE_SIZE = 1000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
});

function uploadOffer(req, res, next) {
  upload.single('offer_letter')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Offer letter is too large. Maximum size is 5 MB.' });
      }
      return res.status(400).json({ error: 'Invalid offer letter upload. Please try again.' });
    }
    return res.status(400).json({ error: err.message || 'Offer letter upload failed' });
  });
}

function cleanText(value, max = 200) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function parseOptionalNumber(value, label) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be a non-negative number.`);
  return n;
}

function parseOptionalDate(value, label) {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (Number.isNaN(Date.parse(text))) throw new Error(`${label} is not a valid date.`);
  return text;
}

function parseMeta(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : { notes: String(raw) };
  } catch {
    return { notes: String(raw) };
  }
}

function serializeMeta(meta) {
  return JSON.stringify({
    location: meta.location || '',
    stipend: meta.stipend ?? null,
    offer_date: meta.offer_date || null,
    joining_date: meta.joining_date || null,
    notes: meta.notes || '',
  });
}

function formatOffer(row) {
  const meta = parseMeta(row.additional_info);
  return {
    id: row.id,
    student_id: row.student_id,
    student: row.student || undefined,
    category: row.purpose,
    company: row.company_name || row.institution_name || '',
    role: row.program_name || '',
    location: meta.location || '',
    package_lpa: row.package_lpa === null || row.package_lpa === undefined ? null : Number(row.package_lpa),
    stipend: meta.stipend === null || meta.stipend === undefined ? null : Number(meta.stipend),
    offer_date: meta.offer_date || null,
    joining_date: meta.joining_date || null,
    notes: meta.notes || '',
    status: row.status,
    remarks: row.faculty_remarks || '',
    has_offer_letter: Boolean(row.pdf_url),
    created_at: row.created_at,
    decision_at: row.decision_at || null,
    approved_at: row.approved_at || null,
    withdrawn_at: row.withdrawn_at || null,
  };
}

function canAccessOffer(user, row) {
  if (!user || !row) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator') return coordinatorCanAccessStudent(user, row.student);
  if (user.role === 'student') return row.student_id === user.id;
  return false;
}

async function getPlacementOwnerId(sb) {
  const { data: coordinator } = await sb
    .from('users')
    .select('id')
    .eq('role', 'coordinator')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (coordinator?.id) return coordinator.id;

  const { data: admin } = await sb
    .from('users')
    .select('id')
    .eq('role', 'admin')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  return admin?.id || null;
}

async function getCoordinators(sb, branch) {
  const { data } = await sb
    .from('users')
    .select('id, name, email, department, branch')
    .eq('role', 'coordinator')
    .eq('status', 'active');
  return (data || [])
    .filter(u => !branch || buildScope(u).branches.includes(branch));
}

async function fetchAllPlacementRows(sb) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('lor_requests')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch)
      `)
      .eq('letter_template', PLACEMENT_MARKER)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

function buildSummary(records) {
  const active = records.filter(r => r.status !== 'withdrawn');
  const companyMap = new Map();
  for (const r of active) {
    const key = r.company.trim().toLowerCase();
    if (!key) continue;
    if (!companyMap.has(key)) {
      companyMap.set(key, {
        company: r.company.trim(),
        total: 0,
        placements: 0,
        internships: 0,
        verified: 0,
        pending: 0,
        students: new Set(),
      });
    }
    const c = companyMap.get(key);
    c.total++;
    if (r.category === 'Placement') c.placements++;
    if (r.category === 'Internship') c.internships++;
    if (r.status === 'approved') c.verified++;
    if (r.status === 'pending') c.pending++;
    c.students.add(r.student_id);
  }

  return {
    total: active.length,
    placements: active.filter(r => r.category === 'Placement').length,
    internships: active.filter(r => r.category === 'Internship').length,
    verified: active.filter(r => r.status === 'approved').length,
    pending: active.filter(r => r.status === 'pending').length,
    rejected: active.filter(r => r.status === 'rejected').length,
    withdrawn: records.length - active.length,
    students: new Set(active.map(r => r.student_id)).size,
    companies: companyMap.size,
    companyStats: [...companyMap.values()]
      .map(c => ({ ...c, students: c.students.size }))
      .sort((a, b) => b.total - a.total || a.company.localeCompare(b.company)),
  };
}

// Student: submit a placement or internship offer with the offer letter PDF.
router.post('/', authMiddleware, requireRole('student'), uploadOffer, async (req, res) => {
  const sb = req.supabase;
  const file = req.files?.offer_letter?.[0] || req.file;

  try {
    const category = cleanText(req.body?.category, 30);
    const company = cleanText(req.body?.company, 200);
    const role = cleanText(req.body?.role, 200);
    const location = cleanText(req.body?.location, 200);
    const notes = cleanText(req.body?.notes, 1000);

    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Choose Placement or Internship.' });
    }
    if (!company) return res.status(400).json({ error: 'Company name is required.' });
    if (!role) return res.status(400).json({ error: 'Role or position is required.' });

    let packageLpa = null;
    let stipend = null;
    try {
      if (category === 'Placement') {
        packageLpa = parseOptionalNumber(req.body?.package_lpa, 'Annual package');
        if (packageLpa !== null && packageLpa > 999.99) {
          throw new Error('Annual package must be between 0 and 999.99 LPA.');
        }
      } else {
        stipend = parseOptionalNumber(req.body?.stipend, 'Monthly stipend');
        if (stipend !== null && stipend > 10000000) {
          throw new Error('Monthly stipend is too large.');
        }
      }
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    let offerDate = null;
    let joiningDate = null;
    try {
      offerDate = parseOptionalDate(req.body?.offer_date, 'Offer date');
      joiningDate = parseOptionalDate(req.body?.joining_date, 'Joining date');
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!file) return res.status(400).json({ error: 'Please upload the offer letter PDF.' });
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTS.includes(ext) || (file.mimetype && !ALLOWED_MIME.includes(file.mimetype))) {
      return res.status(400).json({ error: 'Offer letter must be a PDF file.' });
    }
    if (file.size > MAX_FILE_SIZE) {
      return res.status(400).json({ error: 'Offer letter is too large. Maximum size is 5 MB.' });
    }

    const ownerId = await getPlacementOwnerId(sb);
    if (!ownerId) {
      return res.status(503).json({ error: 'Placement cell is not available right now. Please try again later.' });
    }

    let offerUrl = null;
    try {
      offerUrl = await uploadToStorage(sb, {
        folder: `offers/${req.user.id}`,
        buffer: file.buffer,
        originalName: file.originalname || 'offer-letter.pdf',
        contentType: 'application/pdf',
      });
    } catch (uploadErr) {
      req.logger.error('Offer letter upload error', { err: uploadErr.message });
      return res.status(502).json({ error: 'Could not upload the offer letter. Please try again.' });
    }

    const meta = {
      location,
      stipend: category === 'Internship' ? stipend : null,
      offer_date: offerDate,
      joining_date: joiningDate,
      notes,
    };

    const { data: inserted, error } = await sb
      .from('lor_requests')
      .insert({
        student_id: req.user.id,
        faculty_id: ownerId,
        purpose: category,
        institution_name: company,
        program_name: role,
        company_name: company,
        offer_type: category,
        package_lpa: category === 'Placement' ? packageLpa : null,
        additional_info: serializeMeta(meta),
        pdf_url: offerUrl,
        letter_template: PLACEMENT_MARKER,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) {
      req.logger.error('Offer insert error', { err: error.message });
      return res.status(400).json({ error: error.message });
    }

    const coordinators = await getCoordinators(sb, req.user.branch);
    await notifyMany(sb, coordinators.map(c => c.id), {
      title: `New ${category.toLowerCase()} offer submitted`,
      message: `${req.user.name || 'A student'}${req.user.usn ? ` (${req.user.usn})` : ''} submitted a ${category.toLowerCase()} offer from ${company} for ${role}.`,
      type: 'placement',
      lorId: inserted.id,
    });
    for (const coordinator of coordinators) {
      if (coordinator.email) {
        // Email delivery is best effort; an email failure must not undo the offer.
        void emailService.sendOfferSubmitted(coordinator.email, coordinator.name, req.user, {
          category, company, role,
        });
      }
    }

    res.status(201).json({
      message: 'Offer submitted to the Placement & Internship Cell for verification.',
      offer: formatOffer(inserted),
    });
  } catch (err) {
    req.logger.error('Placement submit error', { err: err.message });
    res.status(500).json({ error: 'Failed to submit offer' });
  }
});

// Student: own offer submissions.
router.get('/mine', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('lor_requests')
      .select('*')
      .eq('student_id', req.user.id)
      .eq('letter_template', PLACEMENT_MARKER)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ offers: (data || []).map(formatOffer) });
  } catch (err) {
    req.logger.error('My offers error', { err: err.message });
    res.status(500).json({ error: 'Failed to load offers' });
  }
});

// Coordinator / Admin: all offers + one-click summary counts and company-wise stats.
// Coordinators only receive offers belonging to students in their department.
router.get('/', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  try {
    const scope = buildScope(req.user);
    if (!scope.isAdmin) {
      const scopeError = coordinatorScopeError(scope);
      if (scopeError) return res.status(403).json({ error: scopeError });
    }
    const rows = await fetchAllPlacementRows(req.supabase);
    const scopedRows = scope.isAdmin
      ? rows
      : rows.filter(r => scope.branches.includes(r.student?.branch));
    const records = scopedRows.map(formatOffer);
    res.json({
      records,
      summary: buildSummary(records),
      scope: {
        department: scope.department,
        branches: scope.isAdmin ? BRANCHES : scope.branches,
        isAdmin: scope.isAdmin,
      },
    });
  } catch (err) {
    req.logger.error('Placement list error', { err: err.message });
    res.status(500).json({ error: 'Failed to load placement offers' });
  }
});

// Student: withdraw own pending offer.
router.patch('/:id/withdraw', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const { data: existing, error: fetchError } = await req.supabase
      .from('lor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError || !existing || existing.letter_template !== PLACEMENT_MARKER) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    if (existing.student_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only withdraw your own offers' });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending offers can be withdrawn' });
    }

    const { data: updated, error } = await req.supabase
      .from('lor_requests')
      .update({ status: 'withdrawn', withdrawn_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .eq('status', 'pending')
      .select('*')
      .single();
    if (error || !updated) {
      return res.status(409).json({ error: 'This offer can no longer be withdrawn' });
    }
    res.json({ message: 'Offer withdrawn', offer: formatOffer(updated) });
  } catch (err) {
    req.logger.error('Placement withdraw error', { err: err.message });
    res.status(500).json({ error: 'Failed to withdraw offer' });
  }
});

// Coordinator / Admin: verify or reject an offer.
router.patch('/:id/review', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  const decision = String(req.body?.decision || '').trim();
  const remarks = cleanText(req.body?.remarks, 1000);

  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be approved or rejected' });
  }
  if (decision === 'rejected' && !remarks) {
    return res.status(400).json({ error: 'Please add a remark explaining why the offer needs attention.' });
  }

  try {
    const { data: existing, error: fetchError } = await req.supabase
      .from('lor_requests')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch)
      `)
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError || !existing || existing.letter_template !== PLACEMENT_MARKER) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    if (req.user.role === 'coordinator' && !canAccessOffer(req.user, existing)) {
      return res.status(403).json({ error: 'You can only review offers for students in your department.' });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({ error: `This offer has already been ${existing.status}` });
    }

    const now = new Date().toISOString();
    const updates = {
      status: decision,
      faculty_remarks: remarks || null,
      decision_at: now,
    };
    if (decision === 'approved') updates.approved_at = now;

    const { data: updated, error } = await req.supabase
      .from('lor_requests')
      .update(updates)
      .eq('id', req.params.id)
      .eq('status', 'pending')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch)
      `)
      .single();
    if (error || !updated) {
      return res.status(409).json({ error: 'This offer has already been processed' });
    }

    const label = existing.purpose === 'Internship' ? 'internship' : 'placement';
    await notify(req.supabase, {
      userId: existing.student_id,
      title: decision === 'approved' ? 'Offer verified' : 'Offer needs attention',
      message: decision === 'approved'
        ? `Your ${label} offer from ${existing.company_name || 'the company'} has been verified by the Placement & Internship Cell.`
        : `Your ${label} offer from ${existing.company_name || 'the company'} was not verified.${remarks ? ` Remark: ${remarks}` : ''}`,
      type: 'placement',
      lorId: updated.id,
    });

    res.json({
      message: decision === 'approved' ? 'Offer verified' : 'Offer marked as needs attention',
      offer: formatOffer(updated),
    });
  } catch (err) {
    req.logger.error('Placement review error', { err: err.message });
    res.status(500).json({ error: 'Failed to update offer' });
  }
});

// Offer letter PDF. Inline by default for in-portal preview; ?download=1 for download.
router.get('/:id/offer-letter', authMiddleware, async (req, res) => {
  try {
    const { data: existing, error } = await req.supabase
      .from('lor_requests')
      .select(`
        id, student_id, purpose, company_name, institution_name, pdf_url, letter_template,
        student:users!lor_requests_student_id_fkey(name, usn, branch, batch)
      `)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error || !existing || existing.letter_template !== PLACEMENT_MARKER) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    if (!canAccessOffer(req.user, existing)) {
      return res.status(403).json({ error: 'You do not have permission to view this offer letter' });
    }
    if (!existing.pdf_url) {
      return res.status(404).json({ error: 'Offer letter not available' });
    }

    const upstream = await fetch(existing.pdf_url);
    if (!upstream.ok) throw new Error(`Storage returned ${upstream.status}`);
    const buffer = Buffer.from(await upstream.arrayBuffer());

    const safeStudent = `${existing.student?.name || 'Student'}${existing.student?.usn ? `-${existing.student.usn}` : ''}`
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Student';
    const safeCompany = String(existing.company_name || existing.institution_name || 'Company')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Company';
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="Offer-${safeStudent}-${safeCompany}.pdf"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    req.logger.error('Offer letter proxy error', { err: err.message });
    res.status(502).json({ error: 'Could not load the offer letter. Please try again.' });
  }
});

module.exports = router;
module.exports.PLACEMENT_MARKER = PLACEMENT_MARKER;
module.exports.PLACEMENT_PURPOSES = CATEGORIES;
module.exports.formatOffer = formatOffer;
