// Shared department / branch scope helpers.
// Coordinators are always limited to the student branch(es) mapped to their
// department. Admin is read-only and can view every branch.

const { BRANCHES, DEPARTMENT_BRANCHES } = require('../constants/academics');

function buildScope(user) {
  if (!user) {
    return { isAdmin: false, isCoordinator: false, department: '', branches: [] };
  }
  if (user.role === 'admin') {
    return { isAdmin: true, isCoordinator: false, department: null, branches: BRANCHES };
  }
  const department = String(user.department || user.branch || '').trim();
  return {
    isAdmin: false,
    isCoordinator: user.role === 'coordinator',
    department,
    branches: DEPARTMENT_BRANCHES[department] || [],
  };
}

function coordinatorScopeError(scope) {
  if (scope.isAdmin) return null;
  if (!scope.department) {
    return 'Your coordinator account is not assigned to a department yet. Contact the administrator.';
  }
  if (!scope.branches.length) {
    return `Student records are not mapped for the ${scope.department} department.`;
  }
  return null;
}

// True when the coordinator's department maps to the student's branch.
function coordinatorCanAccessBranch(user, branch) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'coordinator') return false;
  const scope = buildScope(user);
  return Boolean(branch) && scope.branches.includes(branch);
}

function coordinatorCanAccessStudent(user, student) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'coordinator') return false;
  return coordinatorCanAccessBranch(user, student?.branch);
}

function batchLabel(batch) {
  const year = Number(batch);
  return Number.isFinite(year) && year > 0 ? `${year - 4}-${year}` : '';
}

module.exports = {
  buildScope,
  coordinatorScopeError,
  coordinatorCanAccessBranch,
  coordinatorCanAccessStudent,
  batchLabel,
};
