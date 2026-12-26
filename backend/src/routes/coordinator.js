// Department coordinator user management (students and department faculty).
// Coordinators are scoped by users.department. Admin accounts are read-only.

const router = require('express').Router();
const crypto = require('crypto');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { notify } = require('../services/notificationService');
const emailService = require('../services/emailService');
const { BRANCHES, DEPARTMENT_BRANCHES } = require('../constants/academics');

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

function buildScope(user) {
  if (user.role === 'admin') {
    return { isAdmin: true, department: null, branches: BRANCHES };
  }
  const department = String(user.department || user.branch || '').trim();
  return {
    isAdmin: false,
    department,
    branches: DEPARTMENT_BRANCHES[department] || [],
  };
}

function requireDepartment(scope, res) {
  if (scope.isAdmin) return true;
  if (!scope.department) {
    res.status(403).json({ error: 'Your coordinator account is not assigned to a department yet. Contact the administrator.' });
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
