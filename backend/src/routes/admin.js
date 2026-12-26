const router = require('express').Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const { notify } = require('../services/notificationService');
const emailService = require('../services/emailService');

const USER_STATUSES = ['active', 'deactivated', 'readonly'];
const USER_ROLES = ['student', 'faculty', 'coordinator', 'admin'];

async function countActiveAdmins(sb) {
  const { count, error } = await sb
    .from('users')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('status', 'active');
  if (error) return null;
  return count ?? 0;
}

// Get all users
router.get('/users', authMiddleware, requireRole('admin', 'coordinator'), async (req, res) => {
  const { role, status } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 30));
  const offset = (page - 1) * limit;

  let query = req.supabase.from('users').select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (role) query = query.eq('role', role);
  if (status) query = query.eq('status', status);

  const { data, error, count } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ users: data, total: count, page, limit });
});

// Activate / deactivate / make read-only
router.patch('/users/:id/status', authMiddleware, requireRole('admin'), async (req, res) => {
  const { status } = req.body || {};
  if (!USER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  try {
    const { data: target, error: findError } = await req.supabase
      .from('users')
      .select('id, role, status, name, email')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });

    if (target.id === req.user.id && status !== 'active') {
      return res.status(400).json({ error: 'You cannot deactivate or restrict your own account.' });
    }

    if (target.role === 'admin' && target.status === 'active' && status !== 'active') {
      const activeAdmins = await countActiveAdmins(req.supabase);
      if (activeAdmins !== null && activeAdmins <= 1) {
        return res.status(400).json({ error: 'At least one active admin account is required.' });
      }
    }

    const { data, error } = await req.supabase
      .from('users')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    if (target.status !== status) {
      await notify(req.supabase, {
        userId: target.id,
        title: 'Account status updated',
        message: status === 'active'
          ? 'Your account is now active.'
          : status === 'readonly'
            ? 'Your account is now read-only. Contact admin for changes.'
            : 'Your account has been deactivated. Contact admin for help.',
        type: 'account',
      });

      if (target.status === 'pending' && status === 'active') {
        emailService.sendAccountApproved(target.email, target.name);
      }
    }

    res.json({ message: 'User status updated', user: data });
  } catch (err) {
    req.logger.error('User status update error', { err: err.message });
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

// Approve a pending account
router.patch('/users/:id/approve', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const { data: target, error: findError } = await req.supabase
      .from('users')
      .select('id, name, email, role, status')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });
    if (target.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending accounts can be approved.' });
    }

    const { data, error } = await req.supabase
      .from('users')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', target.id)
      .eq('status', 'pending')
      .select()
      .single();
    if (error || !data) return res.status(400).json({ error: error?.message || 'Could not approve account' });

    await notify(req.supabase, {
      userId: target.id,
      title: 'Account approved',
      message: 'Your account has been approved. You can now sign in and use NextStep.',
      type: 'account',
    });
    emailService.sendAccountApproved(target.email, target.name);

    res.json({ message: 'Account approved', user: data });
  } catch (err) {
    req.logger.error('Account approve error', { err: err.message });
    res.status(500).json({ error: 'Failed to approve account' });
  }
});

// Reject a pending account
router.patch('/users/:id/reject', authMiddleware, requireRole('admin'), async (req, res) => {
  const reason = String(req.body?.reason || '').trim().slice(0, 500);

  try {
    const { data: target, error: findError } = await req.supabase
      .from('users')
      .select('id, name, email, role, status')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });
    if (target.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending accounts can be rejected.' });
    }

    const { data, error } = await req.supabase
      .from('users')
      .update({ status: 'deactivated', updated_at: new Date().toISOString() })
      .eq('id', target.id)
      .eq('status', 'pending')
      .select()
      .single();
    if (error || !data) return res.status(400).json({ error: error?.message || 'Could not reject account' });

    await notify(req.supabase, {
      userId: target.id,
      title: 'Account request not approved',
      message: reason
        ? `Your account request was not approved. Reason: ${reason}`
        : 'Your account request was not approved. Please contact the placement department.',
      type: 'account',
    });
    emailService.sendAccountRejected(target.email, target.name, reason);

    res.json({ message: 'Account rejected', user: data });
  } catch (err) {
    req.logger.error('Account reject error', { err: err.message });
    res.status(500).json({ error: 'Failed to reject account' });
  }
});

// Change user role
router.patch('/users/:id/role', authMiddleware, requireRole('admin'), async (req, res) => {
  const { role } = req.body || {};
  if (!USER_ROLES.includes(role)) return res.status(400).json({ error: 'Invalid role' });

  try {
    const { data: target, error: findError } = await req.supabase
      .from('users')
      .select('id, role, status, name, email')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError || !target) return res.status(404).json({ error: 'User not found' });

    if (target.id === req.user.id && role !== target.role) {
      return res.status(400).json({ error: 'You cannot change your own role.' });
    }

    if (target.role === 'admin' && role !== 'admin') {
      const activeAdmins = await countActiveAdmins(req.supabase);
      if (activeAdmins !== null && activeAdmins <= 1) {
        return res.status(400).json({ error: 'At least one active admin account is required.' });
      }
    }

    const { data, error } = await req.supabase
      .from('users')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    if (target.role !== role) {
      await notify(req.supabase, {
        userId: target.id,
        title: 'Account role updated',
        message: `Your account role has been updated to ${role}.`,
        type: 'account',
      });
    }

    res.json({ message: 'Role updated', user: data });
  } catch (err) {
    req.logger.error('Role update error', { err: err.message });
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// System stats
router.get('/stats', authMiddleware, requireRole('admin', 'coordinator'), async (req, res) => {
  const sb = req.supabase;
  const [users, lors] = await Promise.all([
    sb.from('users').select('role, status'),
    sb.from('lor_requests').select('status, created_at').not('purpose', 'in', '(Placement,Internship)')
  ]);

  const thisMonth = new Date();
  thisMonth.setDate(1); thisMonth.setHours(0, 0, 0, 0);

  res.json({
    users: {
      total: users.data?.length || 0,
      students: users.data?.filter(u => u.role === 'student').length || 0,
      faculty: users.data?.filter(u => u.role === 'faculty').length || 0,
      active: users.data?.filter(u => u.status === 'active').length || 0,
      pending: users.data?.filter(u => u.status === 'pending').length || 0,
    },
    lors: {
      total: lors.data?.length || 0,
      pending: lors.data?.filter(l => l.status === 'pending').length || 0,
      approved: lors.data?.filter(l => l.status === 'approved').length || 0,
      thisMonth: lors.data?.filter(l => new Date(l.created_at) >= thisMonth).length || 0,
    }
  });
});

module.exports = router;
