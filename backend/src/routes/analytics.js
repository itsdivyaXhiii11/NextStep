const router = require('express').Router();
const { authMiddleware, requireRole } = require('../middleware/auth');

const PAGE_SIZE = 1000;

// Supabase returns at most 1000 rows per request by default. Loop in pages
// so reports/lists are never silently truncated.
async function fetchAllRequests(sb, select, orderColumn = 'created_at') {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('lor_requests')
      .select(select)
      .not('purpose', 'in', '(Placement,Internship)')
      .order(orderColumn, { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

router.get('/dashboard', authMiddleware, async (req, res) => {
  const sb = req.supabase;
  const role = req.user.role;

  try {
    if (role === 'student') {
      const { data: requests } = await sb
        .from('lor_requests')
        .select('id, status, created_at, institution_name, purpose')
        .eq('student_id', req.user.id)
        .not('purpose', 'in', '(Placement,Internship)')
        .order('created_at', { ascending: false });
      return res.json({
        total: requests?.length || 0,
        pending: requests?.filter(r => r.status === 'pending').length || 0,
        approved: requests?.filter(r => r.status === 'approved').length || 0,
        rejected: requests?.filter(r => r.status === 'rejected').length || 0,
        withdrawn: requests?.filter(r => r.status === 'withdrawn').length || 0,
        requests: requests || []
      });
    }

    if (role === 'faculty') {
      const { data: requests } = await sb
        .from('lor_requests')
        .select('id, status, created_at, purpose, institution_name, student:users!lor_requests_student_id_fkey(name)')
        .eq('faculty_id', req.user.id)
        .not('purpose', 'in', '(Placement,Internship)')
        .order('created_at', { ascending: false });
      return res.json({
        total: requests?.length || 0,
        pending: requests?.filter(r => r.status === 'pending').length || 0,
        approved: requests?.filter(r => r.status === 'approved').length || 0,
        rejected: requests?.filter(r => r.status === 'rejected').length || 0,
        requests: requests || []
      });
    }

    // Coordinator / Admin - full stats
    const { data: allRequests } = await sb
      .from('lor_requests')
      .select('status, created_at, purpose, institution_name, student:users!lor_requests_student_id_fkey(name, branch)')
      .not('purpose', 'in', '(Placement,Internship)');
    const { data: userCounts } = await sb.from('users').select('role');

    const branchStats = {};
    allRequests?.forEach(r => {
      const branch = r.student?.branch || 'Unknown';
      if (!branchStats[branch]) branchStats[branch] = { total: 0, approved: 0 };
      branchStats[branch].total++;
      if (r.status === 'approved') branchStats[branch].approved++;
    });

    res.json({
      total: allRequests?.length || 0,
      pending: allRequests?.filter(r => r.status === 'pending').length || 0,
      approved: allRequests?.filter(r => r.status === 'approved').length || 0,
      rejected: allRequests?.filter(r => r.status === 'rejected').length || 0,
      withdrawn: allRequests?.filter(r => r.status === 'withdrawn').length || 0,
      students: userCounts?.filter(u => u.role === 'student').length || 0,
      faculty: userCounts?.filter(u => u.role === 'faculty').length || 0,
      branchStats,
      recentRequests: allRequests?.slice(0, 10) || []
    });
  } catch (err) {
    req.logger.error('Analytics error', { err: err.message });
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Coordinator Requests page: filterable, paginated, read-only listing.
// Kept in analytics.js because lor.js belongs to Member 2.
router.get('/requests', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  const sb = req.supabase;
  const { status, branch, batch, faculty_id, from, to, search, page = 1, limit = 10 } = req.query;

  try {
    const select = `
      *,
      student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch),
      faculty:users!lor_requests_faculty_id_fkey(name, email, designation, department)
    `;

    let rows = await fetchAllRequests(sb, select);

    if (status) rows = rows.filter(r => r.status === status);
    if (branch) rows = rows.filter(r => r.student?.branch === branch);
    if (batch) rows = rows.filter(r => Number(r.student?.batch) === Number(batch));
    if (faculty_id) rows = rows.filter(r => r.faculty_id === faculty_id);
    if (from) {
      const fromDate = new Date(`${from}T00:00:00`);
      rows = rows.filter(r => new Date(r.created_at) >= fromDate);
    }
    if (to) {
      const toDate = new Date(`${to}T23:59:59.999`);
      rows = rows.filter(r => new Date(r.created_at) <= toDate);
    }
    if (search) {
      const q = String(search).trim().toLowerCase();
      rows = rows.filter(r => [
        r.student?.name, r.student?.usn, r.student?.email,
        r.faculty?.name, r.purpose, r.institution_name, r.program_name,
      ].some(v => (v || '').toLowerCase().includes(q)));
    }

    const total = rows.length;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit) || 10));
    const start = (pageNum - 1) * pageSize;

    res.json({
      requests: rows.slice(start, start + pageSize),
      total,
      page: pageNum,
      limit: pageSize,
    });
  } catch (err) {
    req.logger.error('Coordinator requests error', { err: err.message });
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Higher-education destinations for recent batches. Stored in a private
// Supabase Storage object because the live schema has no alumni table.
router.get('/higher-education', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  try {
    const { data, error } = await req.supabase.storage
      .from('nextstep-data')
      .download('higher-education/2023-24.json');
    if (error) throw error;
    const records = JSON.parse(await data.text());
    res.json({ batch: '2023-24', count: records.length, records });
  } catch (err) {
    req.logger.error('Higher education data error', { err: err.message });
    res.status(500).json({ error: 'Higher education data unavailable' });
  }
});

module.exports = router;
