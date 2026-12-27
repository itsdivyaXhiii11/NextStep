// Department coordinator user management (students and department faculty).
// Coordinators are scoped by users.department. Admin accounts are read-only.

const router = require('express').Router();
const crypto = require('crypto');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { notify } = require('../services/notificationService');
const emailService = require('../services/emailService');
const { BRANCHES } = require('../constants/academics');
const { buildScope, batchLabel } = require('../utils/scope');
const { fetchDocumentsForLors, emptyDocuments } = require('../services/lorDocumentService');
const { createZip } = require('../services/zipService');
const placementModule = require('./placement');
const { formatOffer } = placementModule;

const USER_STATUSES = ['active', 'pending', 'readonly', 'deactivated'];
const EDITABLE_STATUSES = ['active', 'readonly', 'deactivated'];
const PAGE_SIZE = 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value, max = 200) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase().slice(0, 254);
}

function requireDepartment(scope, res) {
  if (scope.isAdmin) return true;
  if (!scope.department) {
    res.status(403).json({ error: 'Your coordinator account is not assigned to a department yet. Contact the administrator.' });
    return false;
  }
  return true;
}

function requireBranchScope(scope, res) {
  if (!requireDepartment(scope, res)) return false;
  if (!scope.branches.length) {
    res.status(403).json({ error: `Student records are not mapped for the ${scope.department} department.` });
    return false;
  }
  return true;
}

function canManageTarget(scope, target, res) {
  if (target.role === 'faculty') {
    if (target.department !== scope.department) {
      res.status(403).json({ error: `You can only manage faculty in the ${scope.department} department.` });
      return false;
    }
    return true;
  }
  if (target.role === 'student') {
    if (!scope.branches.includes(target.branch)) {
      res.status(403).json({ error: `You can only manage students in ${scope.branches.join(', ') || 'your department'}.` });
      return false;
    }
    return true;
  }
  res.status(403).json({ error: 'Only student and faculty accounts can be managed from the coordinator portal.' });
  return false;
}

function parseBatch(value) {
  const batch = parseInt(value, 10);
  return Number.isInteger(batch) && batch >= 2000 && batch <= 2100 ? batch : null;
}

async function fetchScopedUsers(sb, role, scope) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = sb
      .from('users')
      .select('id, name, email, role, status, usn, branch, batch, designation, department, phone, last_login, created_at')
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (role === 'staff') {
      query = query.in('role', ['coordinator', 'admin']);
    } else {
      query = query.eq('role', role);
    }

    if (!scope.isAdmin && role === 'faculty') {
      query = query.eq('department', scope.department);
    }
    if (!scope.isAdmin && role === 'student') {
      query = query.in('branch', scope.branches);
    }

    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

// List students, faculty or (admin only) coordinator/admin staff. Admin can
// read all accounts here for the read-only directory.
router.get('/users', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  const requestedRole = req.query.role === 'faculty'
    ? 'faculty'
    : req.query.role === 'staff'
      ? 'staff'
      : 'student';
  const role = requestedRole;
  const scope = buildScope(req.user);

  if (role === 'staff' && !scope.isAdmin) {
    return res.status(403).json({ error: 'Only administrators can view coordinator and admin accounts.' });
  }

  if (!scope.isAdmin) {
    if (!requireDepartment(scope, res)) return;
    if (role === 'student' && !scope.branches.length) {
      return res.status(403).json({
        error: `Student management is not mapped for the ${scope.department} department.`,
      });
    }
  }

  try {
    const users = await fetchScopedUsers(req.supabase, role, scope);

    if (role === 'student') {
      users.sort((a, b) => (b.batch || 0) - (a.batch || 0) || String(a.name).localeCompare(String(b.name)));
    }

    const batchMap = {};
    if (role === 'student') {
      users.forEach(u => {
        if (u.batch) batchMap[u.batch] = (batchMap[u.batch] || 0) + 1;
      });
    }
    const batchCounts = Object.entries(batchMap)
      .map(([batch, count]) => ({ batch: Number(batch), count }))
      .sort((a, b) => b.batch - a.batch);

    res.json({
      users,
      total: users.length,
      batchCounts,
      scope: {
        isAdmin: scope.isAdmin,
        department: scope.department,
        branches: scope.isAdmin ? BRANCHES : scope.branches,
      },
    });
  } catch (err) {
    req.logger.error('Coordinator users list error', { err: err.message });
    res.status(500).json({ error: 'Failed to load users' });
  }
});

// Create a student or department faculty member.
router.post('/users', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireDepartment(scope, res)) return;

  try {
    const role = cleanText(req.body?.role, 20);
    if (!['student', 'faculty'].includes(role)) {
      return res.status(400).json({ error: 'Choose student or faculty.' });
    }

    const name = cleanText(req.body?.name, 150);
    const email = normalizeEmail(req.body?.email);
    const phone = cleanText(req.body?.phone, 30) || null;
    const status = EDITABLE_STATUSES.includes(req.body?.status) ? req.body.status : 'active';
    const rawPassword = String(req.body?.password || '');
    const password = rawPassword.trim() || `${crypto.randomBytes(24).toString('base64url')}A1!`;

    if (!name) return res.status(400).json({ error: 'Full name is required.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (rawPassword.trim() && rawPassword.trim().length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const profile = { name, email, role, phone, status };

    if (role === 'faculty') {
      const department = cleanText(req.body?.department, 80) || scope.department;
      const designation = cleanText(req.body?.designation, 120);
      if (department !== scope.department) {
        return res.status(403).json({ error: `You can only add faculty to the ${scope.department} department.` });
      }
      if (!designation) return res.status(400).json({ error: 'Designation is required.' });
      Object.assign(profile, { designation, department: scope.department, usn: null, branch: null, batch: null });
    } else {
      if (!scope.branches.length) {
        return res.status(403).json({ error: `Student management is not mapped for the ${scope.department} department.` });
      }
      const branch = cleanText(req.body?.branch, 40);
      const batch = parseBatch(req.body?.batch);
      const usn = cleanText(req.body?.usn, 40).toUpperCase() || null;
      if (!scope.branches.includes(branch)) {
        return res.status(403).json({ error: `You can only add students in ${scope.branches.join(', ')}.` });
      }
      if (!batch) return res.status(400).json({ error: 'Batch is required.' });
      Object.assign(profile, { usn, branch, batch, designation: null, department: null });
    }

    const { data: authData, error: authError } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError) return res.status(400).json({ error: authError.message });

    const { data: created, error: profileError } = await sb
      .from('users')
      .insert({ id: authData.user.id, ...profile })
      .select('id, name, email, role, status, usn, branch, batch, designation, department, phone, last_login, created_at')
      .single();

    if (profileError) {
      await sb.auth.admin.deleteUser(authData.user.id).catch(() => {});
      return res.status(400).json({ error: profileError.message });
    }

    res.status(201).json({
      message: rawPassword.trim()
        ? `${role === 'faculty' ? 'Faculty' : 'Student'} account created.`
        : `${role === 'faculty' ? 'Faculty' : 'Student'} account created. The user can set a password using Forgot Password on the login page.`,
      user: created,
    });
  } catch (err) {
    req.logger.error('Coordinator create user error', { err: err.message });
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Bulk import / update students for a batch in one go.
// Creates auth + profile for new students with a shared dummy password (which
// they can change from Profile or Forgot Password) and updates existing
// students matched by email or USN.
const BULK_MAX_ROWS = 1000;
const DEFAULT_BULK_PASSWORD = 'NextStep@123';
const BULK_CONCURRENCY = 5;

function parseBatchFlexible(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const range = text.match(/(\d{4})\s*[-–/]\s*(\d{4})/);
  if (range) return parseBatch(range[2]);
  return parseBatch(text);
}

function normalizeBranch(value, allowed) {
  const text = cleanText(value, 40);
  if (!text) return '';
  const match = allowed.find(b => b.toLowerCase() === text.toLowerCase());
  return match || text;
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function chunkArray(items, size = 100) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

router.post('/users/bulk', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireDepartment(scope, res)) return;
  if (!scope.branches.length) {
    return res.status(403).json({ error: `Student management is not mapped for the ${scope.department} department.` });
  }

  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (!rawRows.length) return res.status(400).json({ error: 'Add at least one student row.' });
  if (rawRows.length > BULK_MAX_ROWS) {
    return res.status(400).json({ error: `A single import can contain at most ${BULK_MAX_ROWS} students.` });
  }

  const defaultBatch = parseBatchFlexible(req.body?.batch);
  if (!defaultBatch) return res.status(400).json({ error: 'Enter a valid batch (for example 2024-2028).' });

  const defaultBranch = normalizeBranch(req.body?.branch, scope.branches);
  if (defaultBranch && !scope.branches.includes(defaultBranch)) {
    return res.status(403).json({ error: `You can only import students in ${scope.branches.join(', ')}.` });
  }

  const rawPassword = String(req.body?.password || '');
  const dummyPassword = rawPassword.trim() || DEFAULT_BULK_PASSWORD;
  if (dummyPassword.length < 8) {
    return res.status(400).json({ error: 'Dummy password must be at least 8 characters.' });
  }

  // Validate + normalise rows before touching auth.
  const seenEmails = new Map();
  const seenUsns = new Map();
  const prepared = rawRows.map((raw, index) => {
    const rowNumber = index + 1;
    const name = cleanText(raw?.name, 150);
    const email = normalizeEmail(raw?.email);
    const usn = cleanText(raw?.usn, 40).toUpperCase() || null;
    const phone = cleanText(raw?.phone, 30) || null;
    const branch = normalizeBranch(raw?.branch, scope.branches)
      || defaultBranch
      || (scope.branches.length === 1 ? scope.branches[0] : '');
    const batchRaw = raw?.batch;
    const batch = batchRaw !== undefined && batchRaw !== null && String(batchRaw).trim() !== ''
      ? parseBatchFlexible(batchRaw)
      : defaultBatch;

    const base = { rowNumber, name, email, usn, phone, branch, batch };

    if (!name) return { ...base, error: 'Name is required.' };
    if (!EMAIL_RE.test(email)) return { ...base, error: 'Please enter a valid email address.' };
    if (!scope.branches.includes(branch)) {
      return { ...base, error: `Branch must be one of ${scope.branches.join(', ')}.` };
    }
    if (!batch) return { ...base, error: 'Batch is invalid.' };

    if (seenEmails.has(email)) {
      return { ...base, error: `Duplicate email in file (also on row ${seenEmails.get(email)}).` };
    }
    seenEmails.set(email, rowNumber);
    if (usn) {
      if (seenUsns.has(usn)) {
        return { ...base, error: `Duplicate USN in file (also on row ${seenUsns.get(usn)}).` };
      }
      seenUsns.set(usn, rowNumber);
    }
    return base;
  });

  try {
    // Look up existing accounts by email and USN in chunks.
    const emails = [...new Set(prepared.filter(r => !r.error).map(r => r.email))];
    const usns = [...new Set(prepared.filter(r => !r.error && r.usn).map(r => r.usn))];
    const selectCols = 'id, name, email, role, status, usn, branch, batch, phone, designation, department';

    const [emailLookups, usnLookups] = await Promise.all([
      Promise.all(chunkArray(emails).map(chunk => sb.from('users').select(selectCols).in('email', chunk))),
      Promise.all(chunkArray(usns).map(chunk => sb.from('users').select(selectCols).in('usn', chunk))),
    ]);

    const byEmail = new Map();
    const byUsn = new Map();
    for (const result of [...emailLookups, ...usnLookups]) {
      if (result.error) throw result.error;
      for (const user of result.data || []) {
        if (user.email) byEmail.set(normalizeEmail(user.email), user);
        if (user.usn) byUsn.set(String(user.usn).toUpperCase(), user);
      }
    }

    const credentials = [];

    const outcomes = await mapWithConcurrency(prepared, BULK_CONCURRENCY, async (row) => {
      const base = {
        row: row.rowNumber,
        name: row.name,
        email: row.email,
        usn: row.usn,
        phone: row.phone,
        branch: row.branch,
        batch: row.batch,
      };
      if (row.error) return { ...base, status: 'failed', error: row.error };

      const emailMatch = byEmail.get(row.email) || null;
      const usnMatch = row.usn ? byUsn.get(row.usn) || null : null;

      if (emailMatch && usnMatch && emailMatch.id !== usnMatch.id) {
        return { ...base, status: 'failed', error: 'Email and USN belong to two different existing accounts.' };
      }

      const existing = emailMatch || usnMatch || null;

      if (existing) {
        if (existing.role !== 'student') {
          return { ...base, status: 'failed', error: `This ${row.usn && usnMatch && !emailMatch ? 'USN' : 'email'} belongs to a ${existing.role} account.` };
        }
        if (existing.branch && !scope.branches.includes(existing.branch)) {
          return { ...base, status: 'failed', error: `Existing student is outside your department (${existing.branch}).` };
        }

        const updates = {
          name: row.name,
          branch: row.branch,
          batch: row.batch,
          updated_at: new Date().toISOString(),
        };
        if (row.usn) updates.usn = row.usn;
        if (row.phone) updates.phone = row.phone;

        const emailChanged = normalizeEmail(existing.email) !== row.email;
        if (emailChanged) {
          const { error: authEmailError } = await sb.auth.admin.updateUserById(existing.id, {
            email: row.email,
            email_confirm: true,
          });
          if (authEmailError) {
            return { ...base, status: 'failed', error: authEmailError.message || 'Could not update the student email.' };
          }
          updates.email = row.email;
        }

        const { data: updated, error: updateError } = await sb
          .from('users')
          .update(updates)
          .eq('id', existing.id)
          .select(selectCols)
          .single();

        if (updateError) {
          if (emailChanged) {
            await sb.auth.admin.updateUserById(existing.id, { email: existing.email, email_confirm: true }).catch(() => {});
          }
          return { ...base, status: 'failed', error: updateError.message || 'Could not update the student profile.' };
        }

        byEmail.set(row.email, updated);
        if (row.usn) byUsn.set(row.usn, updated);
        return { ...base, status: 'updated', user_id: updated.id, email: updated.email };
      }

      // New student: create auth user with the dummy password, then profile.
      const { data: authData, error: authError } = await sb.auth.admin.createUser({
        email: row.email,
        password: dummyPassword,
        email_confirm: true,
      });
      if (authError || !authData?.user) {
        return { ...base, status: 'failed', error: authError?.message || 'Could not create the login account.' };
      }

      const { data: created, error: profileError } = await sb
        .from('users')
        .insert({
          id: authData.user.id,
          name: row.name,
          email: row.email,
          role: 'student',
          status: 'active',
          usn: row.usn,
          branch: row.branch,
          batch: row.batch,
          phone: row.phone,
          designation: null,
          department: null,
        })
        .select(selectCols)
        .single();

      if (profileError) {
        await sb.auth.admin.deleteUser(authData.user.id).catch(() => {});
        return { ...base, status: 'failed', error: profileError.message || 'Could not create the student profile.' };
      }

      byEmail.set(row.email, created);
      if (row.usn) byUsn.set(row.usn, created);
      credentials.push({
        name: row.name,
        email: row.email,
        usn: row.usn || '',
        phone: row.phone || '',
        branch: row.branch,
        batch: row.batch,
        password: dummyPassword,
      });
      return { ...base, status: 'created', user_id: created.id };
    });

    const createdCount = outcomes.filter(o => o.status === 'created').length;
    const updatedCount = outcomes.filter(o => o.status === 'updated').length;
    const failedCount = outcomes.filter(o => o.status === 'failed').length;

    res.json({
      message: `Batch import complete: ${createdCount} created, ${updatedCount} updated${failedCount ? `, ${failedCount} failed` : ''}.`,
      summary: {
        total: outcomes.length,
        created: createdCount,
        updated: updatedCount,
        failed: failedCount,
      },
      results: outcomes,
      credentials,
      batch: defaultBatch,
    });
  } catch (err) {
    req.logger.error('Coordinator bulk import error', { err: err.message });
    res.status(500).json({ error: 'Bulk import failed. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Department + batch scoped records for the coordinator portal.
// Every query here is constrained to the coordinator's mapped branch(es), so
// a CSE coordinator can never see ECE/ISE records, and the selected batch
// filter is applied strictly within that scope.
// ---------------------------------------------------------------------------

async function fetchStudentsInBranches(sb, branches) {
  if (!Array.isArray(branches) || !branches.length) return [];
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('users')
      .select('id, name, email, phone, usn, branch, batch, status, created_at')
      .eq('role', 'student')
      .in('branch', branches)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

async function fetchScopedLorRows(sb, branches) {
  if (!Array.isArray(branches) || !branches.length) return [];
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('lor_requests')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(id, name, email, phone, usn, branch, batch),
        faculty:users!lor_requests_faculty_id_fkey(id, name, email, designation, department)
      `)
      .not('purpose', 'in', '(Placement,Internship)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  // Filter in JS: PostgREST embedded-resource filters behave as left-join
  // filters and can return rows whose student embed is null. Explicit branch
  // filtering here guarantees strict department isolation.
  return rows.filter(r => branches.includes(r.student?.branch));
}

async function fetchScopedPlacementRows(sb, branches) {
  if (!Array.isArray(branches) || !branches.length) return [];
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('lor_requests')
      .select(`
        *,
        student:users!lor_requests_student_id_fkey(id, name, email, phone, usn, branch, batch)
      `)
      .eq('letter_template', 'placement_cell')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows.filter(r => branches.includes(r.student?.branch));
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function zipSafePart(value, fallback = '') {
  return String(value || '')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70) || fallback;
}

// Lightweight scope + available batch list for coordinator filter dropdowns.
router.get('/scope', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!scope.isAdmin) {
    if (!requireDepartment(scope, res)) return;
    if (!scope.branches.length) {
      return res.status(403).json({ error: `Student records are not mapped for the ${scope.department} department.` });
    }
  }
  try {
    const students = await fetchStudentsInBranches(sb, scope.isAdmin ? BRANCHES : scope.branches);
    const batchMap = {};
    students.forEach(s => {
      if (s.batch) batchMap[s.batch] = (batchMap[s.batch] || 0) + 1;
    });
    const batches = Object.entries(batchMap)
      .map(([batch, count]) => ({
        batch: Number(batch),
        label: batchLabel(Number(batch)),
        count,
      }))
      .sort((a, b) => b.batch - a.batch);
    res.json({
      scope: {
        department: scope.department,
        branches: scope.isAdmin ? BRANCHES : scope.branches,
        isAdmin: scope.isAdmin,
      },
      batches,
      batchYears: batches.map(b => b.batch),
    });
  } catch (err) {
    req.logger.error('Coordinator scope error', { err: err.message });
    res.status(500).json({ error: 'Failed to load department scope' });
  }
});

// One section with every student, LOR request, placement and internship of a
// single batch in the coordinator's department.
router.get('/batch-records', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireBranchScope(scope, res)) return;

  const requestedBatch = req.query.batch;
  let requested = null;
  if (requestedBatch !== undefined && String(requestedBatch).trim() !== '') {
    requested = parseBatchFlexible(requestedBatch);
    if (!requested) return res.status(400).json({ error: 'Enter a valid batch (for example 2024-2028).' });
  }

  try {
    const [allStudents, allLors, allPlacements] = await Promise.all([
      fetchStudentsInBranches(sb, scope.branches),
      fetchScopedLorRows(sb, scope.branches),
      fetchScopedPlacementRows(sb, scope.branches),
    ]);

    const batchSet = new Set();
    allStudents.forEach(s => { if (s.batch) batchSet.add(Number(s.batch)); });
    allLors.forEach(l => { if (l.student?.batch) batchSet.add(Number(l.student.batch)); });
    allPlacements.forEach(p => { if (p.student?.batch) batchSet.add(Number(p.student.batch)); });
    const availableBatches = [...batchSet].filter(y => Number.isInteger(y) && y > 0).sort((a, b) => b - a);

    const batch = requested || availableBatches[0] || null;
    const emptyCounts = {
      students: 0, lorTotal: 0, lorApproved: 0, lorPending: 0, lorRejected: 0, lorWithdrawn: 0,
      hardCopies: 0, admissionDocs: 0, placements: 0, internships: 0,
      offersTotal: 0, offersVerified: 0, offersPending: 0, offersRejected: 0,
    };

    if (!batch) {
      return res.json({
        scope: { department: scope.department, branches: scope.branches },
        batch: null,
        batchLabel: '',
        availableBatches,
        counts: emptyCounts,
        students: [],
        lorRequests: [],
        placements: [],
      });
    }

    const students = allStudents.filter(s => Number(s.batch) === batch);
    const lorfiltered = allLors.filter(l => Number(l.student?.batch) === batch);
    const placementFiltered = allPlacements
      .filter(p => Number(p.student?.batch) === batch)
      .map(formatOffer);

    let docsMap = new Map();
    try {
      docsMap = await fetchDocumentsForLors(sb, lorfiltered);
    } catch (docErr) {
      req.logger.error('Batch records document attach error', { err: docErr.message });
    }
    const lorRequests = lorfiltered.map(l => ({
      ...l,
      documents: docsMap.get(l.id) || emptyDocuments(),
    }));

    const activeOffers = placementFiltered.filter(p => p.status !== 'withdrawn');
    const counts = {
      students: students.length,
      lorTotal: lorRequests.length,
      lorApproved: lorRequests.filter(l => l.status === 'approved').length,
      lorPending: lorRequests.filter(l => l.status === 'pending').length,
      lorRejected: lorRequests.filter(l => l.status === 'rejected').length,
      lorWithdrawn: lorRequests.filter(l => l.status === 'withdrawn').length,
      hardCopies: lorRequests.filter(l => l.documents?.hard_copy).length,
      admissionDocs: lorRequests.filter(l => l.documents?.admission_doc).length,
      placements: activeOffers.filter(p => p.category === 'Placement').length,
      internships: activeOffers.filter(p => p.category === 'Internship').length,
      offersTotal: activeOffers.length,
      offersVerified: placementFiltered.filter(p => p.status === 'approved').length,
      offersPending: placementFiltered.filter(p => p.status === 'pending').length,
      offersRejected: placementFiltered.filter(p => p.status === 'rejected').length,
    };

    const enrichedStudents = students.map(s => {
      const studentLors = lorRequests.filter(l => l.student_id === s.id);
      const studentOffers = placementFiltered.filter(p => p.student_id === s.id);
      return {
        ...s,
        lor_count: studentLors.length,
        approved_lor_count: studentLors.filter(l => l.status === 'approved').length,
        offer_count: studentOffers.filter(p => p.status !== 'withdrawn').length,
        hard_copy_submitted: studentLors.some(l => l.documents?.hard_copy),
        admission_doc_submitted: studentLors.some(l => l.documents?.admission_doc),
      };
    });

    res.json({
      scope: { department: scope.department, branches: scope.branches },
      batch,
      batchLabel: batchLabel(batch),
      availableBatches,
      counts,
      students: enrichedStudents,
      lorRequests,
      placements: placementFiltered,
    });
  } catch (err) {
    req.logger.error('Coordinator batch records error', { err: err.message });
    res.status(500).json({ error: 'Failed to load batch records' });
  }
});

// One-click ZIP of every approved LOR PDF for a batch (department scoped).
// Files are named with the student name, and a summary CSV is included.
router.get('/batch-records/lor-archive', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireBranchScope(scope, res)) return;

  const batch = parseBatchFlexible(req.query.batch);
  if (!batch) return res.status(400).json({ error: 'Choose the batch to download.' });

  try {
    const allLors = await fetchScopedLorRows(sb, scope.branches);
    const approved = allLors.filter(l => (
      Number(l.student?.batch) === batch
      && l.status === 'approved'
      && Boolean(l.pdf_url)
    ));

    if (!approved.length) {
      return res.status(404).json({ error: `No approved LOR PDFs found for ${batchLabel(batch)} in ${scope.department}.` });
    }

    const downloaded = await mapWithConcurrency(approved, 4, async (lor) => {
      try {
        const upstream = await fetch(lor.pdf_url);
        if (!upstream.ok) return { lor, error: `Storage returned ${upstream.status}` };
        const buffer = Buffer.from(await upstream.arrayBuffer());
        return { lor, buffer };
      } catch (err) {
        return { lor, error: err.message };
      }
    });

    const entries = [];
    const summaryRows = [];
    const usedNames = new Set();

    downloaded.forEach(({ lor, buffer }) => {
      if (!buffer) return;
      const student = lor.student || {};
      const parts = [
        zipSafePart(student.name, 'Student'),
        zipSafePart(student.usn),
        zipSafePart(lor.purpose, 'LOR'),
      ].filter(Boolean);
      const baseName = parts.join(' - ');
      let fileName = `${baseName}.pdf`;
      let n = 2;
      while (usedNames.has(fileName.toLowerCase())) {
        fileName = `${baseName} (${n}).pdf`;
        n += 1;
      }
      usedNames.add(fileName.toLowerCase());
      entries.push({ name: fileName, buffer });
      summaryRows.push([
        student.name || '', student.usn || '', student.email || '', student.branch || '',
        batchLabel(Number(student.batch)), lor.faculty?.name || '', lor.purpose || '',
        lor.institution_name || '', lor.program_name || '', lor.status || '',
        lor.approved_at || lor.decision_at || '', fileName,
      ]);
    });

    if (!entries.length) {
      return res.status(502).json({ error: 'Could not download the LOR PDFs from storage. Please try again.' });
    }

    const summaryHeader = [
      'Student Name', 'USN', 'Email', 'Branch', 'Batch', 'Faculty', 'Purpose',
      'Institution', 'Program', 'Status', 'Approved Date', 'Zip File Name',
    ];
    const csv = [summaryHeader, ...summaryRows]
      .map(row => row.map(csvCell).join(','))
      .join('\n');
    entries.unshift({ name: 'LOR-Summary.csv', buffer: Buffer.from(`\uFEFF${csv}`, 'utf8') });

    const zipBuffer = createZip(entries);
    const zipName = `NextStep-LORs-${zipSafePart(scope.department, 'Department')}-${batchLabel(batch)}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipName}"`);
    res.setHeader('Content-Length', zipBuffer.length);
    res.send(zipBuffer);
  } catch (err) {
    req.logger.error('Coordinator LOR archive error', { err: err.message });
    res.status(500).json({ error: 'Failed to build the LOR ZIP archive. Please try again.' });
  }
});

// Update a student or faculty member within the coordinator's scope.
router.patch('/users/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireDepartment(scope, res)) return;

  try {
    const { data: target, error: findError } = await sb
      .from('users')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });
    if (!canManageTarget(scope, target, res)) return;

    const updates = {};
    const emailChanged = req.body?.email !== undefined;
    let nextEmail = target.email;

    if (req.body?.name !== undefined) {
      const name = cleanText(req.body.name, 150);
      if (!name) return res.status(400).json({ error: 'Full name is required.' });
      updates.name = name;
    }
    if (emailChanged) {
      const email = normalizeEmail(req.body.email);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
      nextEmail = email;
      if (email !== target.email) updates.email = email;
    }
    if (req.body?.phone !== undefined) updates.phone = cleanText(req.body.phone, 30) || null;
    if (req.body?.status !== undefined) {
      if (!USER_STATUSES.includes(req.body.status)) return res.status(400).json({ error: 'Invalid account status.' });
      if (req.body.status !== target.status) updates.status = req.body.status;
    }

    if (target.role === 'faculty') {
      if (req.body?.designation !== undefined) {
        const designation = cleanText(req.body.designation, 120);
        if (!designation) return res.status(400).json({ error: 'Designation is required.' });
        updates.designation = designation;
      }
      if (req.body?.department !== undefined && cleanText(req.body.department, 80) !== scope.department) {
        return res.status(403).json({ error: `Faculty can only be kept in the ${scope.department} department.` });
      }
    } else {
      if (req.body?.branch !== undefined) {
        const branch = cleanText(req.body.branch, 40);
        if (!scope.branches.includes(branch)) {
          return res.status(403).json({ error: `You can only manage students in ${scope.branches.join(', ')}.` });
        }
        updates.branch = branch;
      }
      if (req.body?.batch !== undefined) {
        const batch = parseBatch(req.body.batch);
        if (!batch) return res.status(400).json({ error: 'Batch is required.' });
        updates.batch = batch;
      }
      if (req.body?.usn !== undefined) {
        updates.usn = cleanText(req.body.usn, 40).toUpperCase() || null;
      }
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ error: 'No changes to save.' });
    }

    let authEmailChanged = false;
    if (updates.email && updates.email !== target.email) {
      const { error: authError } = await sb.auth.admin.updateUserById(target.id, {
        email: updates.email,
        email_confirm: true,
      });
      if (authError) return res.status(400).json({ error: authError.message });
      authEmailChanged = true;
    }

    const { data: updated, error: updateError } = await sb
      .from('users')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', target.id)
      .select('id, name, email, role, status, usn, branch, batch, designation, department, phone, last_login, created_at')
      .single();

    if (updateError) {
      if (authEmailChanged) {
        await sb.auth.admin.updateUserById(target.id, { email: target.email, email_confirm: true }).catch(() => {});
      }
      return res.status(400).json({ error: updateError.message });
    }

    if (updates.status && updates.status !== target.status) {
      await notify(sb, {
        userId: target.id,
        title: 'Account status updated',
        message: updates.status === 'active'
          ? 'Your account is now active.'
          : updates.status === 'readonly'
            ? 'Your account is now read-only. Contact your coordinator for changes.'
            : updates.status === 'pending'
              ? 'Your account is pending approval.'
              : 'Your account has been deactivated. Contact your coordinator for help.',
        type: 'account',
      });
      if (target.status === 'pending' && updates.status === 'active') {
        emailService.sendAccountApproved(nextEmail, updated.name);
      }
    }

    res.json({ message: 'User updated', user: updated });
  } catch (err) {
    req.logger.error('Coordinator update user error', { err: err.message });
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Permanently delete a user only when there is no LOR/offer history.
router.delete('/users/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  const sb = req.supabase;
  const scope = buildScope(req.user);
  if (!requireDepartment(scope, res)) return;

  try {
    const { data: target, error: findError } = await sb
      .from('users')
      .select('id, role, status, name, email, branch, department')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });
    if (!canManageTarget(scope, target, res)) return;

    const [{ count: studentRecords }, { count: facultyRecords }] = await Promise.all([
      sb.from('lor_requests').select('id', { count: 'exact', head: true }).eq('student_id', target.id),
      sb.from('lor_requests').select('id', { count: 'exact', head: true }).eq('faculty_id', target.id),
    ]);

    if ((studentRecords || 0) + (facultyRecords || 0) > 0) {
      return res.status(409).json({
        error: 'This user has LOR or placement records and cannot be deleted. Update the status to deactivated instead.',
      });
    }

    const { error: deleteError } = await sb.auth.admin.deleteUser(target.id);
    if (deleteError) return res.status(400).json({ error: deleteError.message });

    // Safety cleanup in case the auth user was already missing.
    try {
      await sb.from('users').delete().eq('id', target.id);
    } catch {
      // Profile row is normally removed by cascade when auth user is deleted.
    }

    res.json({ message: 'User deleted', id: target.id });
  } catch (err) {
    req.logger.error('Coordinator delete user error', { err: err.message });
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

module.exports = router;
