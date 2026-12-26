const router = require('express').Router();

// Public (unauthenticated) stats for the landing page — real counts only.
router.get('/stats', async (req, res) => {
  const sb = req.supabase;
  try {
    const countOf = async (query) => {
      const { count, error } = await query;
      if (error) throw error;
      return count || 0;
    };

    const [letters, approved, students, faculty, coordinators] = await Promise.all([
      countOf(sb.from('lor_requests').select('id', { count: 'exact', head: true }).not('purpose', 'in', '(Placement,Internship)')),
      countOf(sb.from('lor_requests').select('id', { count: 'exact', head: true }).eq('status', 'approved').not('purpose', 'in', '(Placement,Internship)')),
      countOf(sb.from('users').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('status', 'active')),
      countOf(sb.from('users').select('id', { count: 'exact', head: true }).eq('role', 'faculty').eq('status', 'active')),
      countOf(sb.from('users').select('id', { count: 'exact', head: true }).eq('role', 'coordinator').eq('status', 'active')),
    ]);

    res.json({
      letters,
      students,
      faculty,
      coordinators,
      approvalRate: letters ? Math.round((approved / letters) * 100) : 0,
    });
  } catch (err) {
    req.logger.error('Public stats error', { err: err.message });
    res.status(500).json({ error: 'Stats unavailable' });
  }
});

// Real health check used by the admin dashboard (verifies DB reachability).
router.get('/health', async (req, res) => {
  try {
    const { error } = await req.supabase.from('users').select('id', { count: 'exact', head: true });
    if (error) throw error;
    res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'degraded', database: 'unreachable', time: new Date().toISOString() });
  }
});

module.exports = router;
