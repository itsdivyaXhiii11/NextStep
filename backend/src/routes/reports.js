const router = require('express').Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const { buildScope, coordinatorScopeError } = require('../utils/scope');
const { BRANCHES } = require('../constants/academics');

const PAGE_SIZE = 1000;

async function fetchAllForReport(sb) {
  const rows = [];
  const select = `
    id, status, purpose, institution_name, program_name, deadline,
    created_at, decision_at, approved_at, pdf_url,
    placement_status, company_name, offer_type, package_lpa, program_admitted, outcome_updated_at,
    student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch),
    faculty:users!lor_requests_faculty_id_fkey(name, email, designation, department)
  `;

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await sb
      .from('lor_requests')
      .select(select)
      .not('purpose', 'in', '(Placement,Internship)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

router.get('/export', authMiddleware, requireRole('coordinator', 'admin'), async (req, res) => {
  const sb = req.supabase;
  const { branch, batch, status, from, to } = req.query;

  try {
    const scope = buildScope(req.user);
    if (!scope.isAdmin) {
      const scopeError = coordinatorScopeError(scope);
      if (scopeError) return res.status(403).json({ error: scopeError });
    }

    let rows = await fetchAllForReport(sb);
    if (!scope.isAdmin) rows = rows.filter(r => scope.branches.includes(r.student?.branch));

    const availableBatches = [...new Set(
      rows.map(r => Number(r.student?.batch)).filter(y => Number.isInteger(y) && y > 0)
    )].sort((a, b) => b - a);

    if (status) rows = rows.filter(r => r.status === status);
    if (branch) rows = rows.filter(r => r.student?.branch === branch);
    if (batch) rows = rows.filter(r => Number(r.student?.batch) === Number(batch));
    // "To" must include the whole selected day
    if (from) {
      const fromDate = new Date(`${from}T00:00:00`);
      rows = rows.filter(r => new Date(r.created_at) >= fromDate);
    }
    if (to) {
      const toDate = new Date(`${to}T23:59:59.999`);
      rows = rows.filter(r => new Date(r.created_at) <= toDate);
    }

    res.json({
      count: rows.length,
      data: rows,
      batches: availableBatches,
      scope: {
        department: scope.department,
        branches: scope.isAdmin ? BRANCHES : scope.branches,
        isAdmin: scope.isAdmin,
      },
    });
  } catch (err) {
    req.logger.error('Report export error', { err: err.message });
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

module.exports = router;
