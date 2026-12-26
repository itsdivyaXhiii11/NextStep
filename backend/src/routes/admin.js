// Admin portal is read-only: full statistics and a user directory.
// All user create/update/delete operations live in /api/coordinator/users and
// are available only to department coordinators.

const router = require('express').Router();
const { authMiddleware, requireRole } = require('../middleware/auth');

// Get all users (read-only directory, paginated)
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

// System statistics (read-only). Admin uses this for full system statistics.
router.get('/stats', authMiddleware, requireRole('admin', 'coordinator'), async (req, res) => {
  const sb = req.supabase;
  const [usersResult, lorsResult, placementsResult] = await Promise.all([
    sb.from('users').select('role, status, branch, batch, department'),
    sb.from('lor_requests').select('status, created_at').not('purpose', 'in', '(Placement,Internship)'),
    sb.from('lor_requests').select('status, purpose, company_name, created_at').eq('letter_template', 'placement_cell'),
  ]);

  const users = usersResult.data || [];
  const lors = lorsResult.data || [];
  const placements = placementsResult.data || [];

  const thisMonth = new Date();
  thisMonth.setDate(1);
  thisMonth.setHours(0, 0, 0, 0);

  const studentBatchMap = {};
  const facultyDepartmentMap = {};
  users.forEach(u => {
    if (u.role === 'student' && u.batch) {
      studentBatchMap[u.batch] = (studentBatchMap[u.batch] || 0) + 1;
    }
    if (u.role === 'faculty' && u.department) {
      facultyDepartmentMap[u.department] = (facultyDepartmentMap[u.department] || 0) + 1;
    }
  });

  const lorTotal = lors.length;
  const lorApproved = lors.filter(l => l.status === 'approved').length;
  const activePlacements = placements.filter(p => p.status !== 'withdrawn');
  const companySet = new Set(
    activePlacements.map(p => String(p.company_name || '').trim().toLowerCase()).filter(Boolean)
  );

  res.json({
    users: {
      total: users.length,
      students: users.filter(u => u.role === 'student').length,
      faculty: users.filter(u => u.role === 'faculty').length,
      coordinators: users.filter(u => u.role === 'coordinator').length,
      admins: users.filter(u => u.role === 'admin').length,
      active: users.filter(u => u.status === 'active').length,
      pending: users.filter(u => u.status === 'pending').length,
      readonly: users.filter(u => u.status === 'readonly').length,
      deactivated: users.filter(u => u.status === 'deactivated').length,
      studentBatches: Object.entries(studentBatchMap)
        .map(([batch, count]) => ({ batch: Number(batch), count }))
        .sort((a, b) => b.batch - a.batch),
      facultyDepartments: Object.entries(facultyDepartmentMap)
        .map(([department, count]) => ({ department, count }))
        .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department)),
    },
    lors: {
      total: lorTotal,
      pending: lors.filter(l => l.status === 'pending').length,
      approved: lorApproved,
      rejected: lors.filter(l => l.status === 'rejected').length,
      withdrawn: lors.filter(l => l.status === 'withdrawn').length,
      thisMonth: lors.filter(l => new Date(l.created_at) >= thisMonth).length,
      approvalRate: lorTotal ? Math.round((lorApproved / lorTotal) * 100) : 0,
    },
    placements: {
      total: activePlacements.length,
      placements: activePlacements.filter(p => p.purpose === 'Placement').length,
      internships: activePlacements.filter(p => p.purpose === 'Internship').length,
      verified: activePlacements.filter(p => p.status === 'approved').length,
      pending: activePlacements.filter(p => p.status === 'pending').length,
      rejected: activePlacements.filter(p => p.status === 'rejected').length,
      withdrawn: placements.length - activePlacements.length,
      thisMonth: activePlacements.filter(p => new Date(p.created_at) >= thisMonth).length,
      companies: companySet.size,
    },
  });
});

module.exports = router;
