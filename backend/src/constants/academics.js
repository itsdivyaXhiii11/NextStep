// Shared academic reference data for server-side validation and scoping.

const BRANCHES = ['CSE', 'ISE', 'ECE', 'EEE', 'AI & ML', 'AIDS'];

const FACULTY_DEPARTMENTS = [
  'CSE',
  'ISE',
  'ECE',
  'EEE',
  'CSE (AI & ML)',
  'AI & DS',
  'MBA',
  'M.Tech - DCN',
  'Mathematics',
  'Physics',
  'Chemistry',
  'English',
  'Physical Education',
  'Training & Placement',
];

// Each department coordinator manages faculty of their department and
// students of the matching branch(es).
const DEPARTMENT_BRANCHES = {
  'CSE': ['CSE'],
  'ISE': ['ISE'],
  'ECE': ['ECE'],
  'EEE': ['EEE'],
  'CSE (AI & ML)': ['AI & ML'],
  'AI & DS': ['AIDS'],
  'AI & ML': ['AI & ML'],
  'AIDS': ['AIDS'],
};

module.exports = { BRANCHES, FACULTY_DEPARTMENTS, DEPARTMENT_BRANCHES };
