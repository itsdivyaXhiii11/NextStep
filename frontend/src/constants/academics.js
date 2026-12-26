// Academic branches offered at GSSS IETW. Mechanical and Civil are not
// offered, so they must not appear in registration or filter dropdowns.
export const BRANCHES = ['CSE', 'ISE', 'ECE', 'EEE', 'AI & ML', 'AIDS']

// Teaching departments represented in the staff directory. Kept separate from
// student branches because the college also has science, management and
// placement departments.
export const FACULTY_DEPARTMENTS = [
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
]

// Student branch -> the teaching department(s) whose faculty are recommended
// first when a student is choosing a recommender.
export const BRANCH_DEPARTMENTS = {
  'CSE': ['CSE'],
  'ISE': ['ISE'],
  'ECE': ['ECE'],
  'EEE': ['EEE'],
  'AI & ML': ['CSE (AI & ML)'],
  'AIDS': ['AI & DS'],
}

// Coordinator department -> student branch(es) they may manage. Mirrors the
// server-side scope so the UI only offers valid choices.
export const DEPARTMENT_BRANCHES = {
  'CSE': ['CSE'],
  'ISE': ['ISE'],
  'ECE': ['ECE'],
  'EEE': ['EEE'],
  'CSE (AI & ML)': ['AI & ML'],
  'AI & DS': ['AIDS'],
  'AI & ML': ['AI & ML'],
  'AIDS': ['AIDS'],
}

export function recommendedDepartments(branch) {
  return BRANCH_DEPARTMENTS[branch] || []
}

export function managedBranches(department) {
  return DEPARTMENT_BRANCHES[department] || []
}

// Batches are stored as the graduation year. Display them as the four-year
// study window, e.g. 2028 -> "2024-2028".
export function batchLabel(batch) {
  const year = Number(batch)
  return Number.isFinite(year) && year > 0 ? `${year - 4}-${year}` : '—'
}

// Graduation-year options for selects. Includes recent/upcoming batches plus
// any batch values already present in the data.
export function batchOptions(extra = []) {
  const currentYear = new Date().getFullYear()
  const years = new Set()
  for (let i = 0; i < 12; i += 1) years.add(currentYear + 2 - i)
  extra.forEach(value => {
    const year = Number(value)
    if (Number.isInteger(year) && year >= 2000 && year <= 2100) years.add(year)
  })
  return [...years].sort((a, b) => b - a)
}
