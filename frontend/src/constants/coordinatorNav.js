import {
  LayoutDashboard, List, Briefcase, FolderArchive, BarChart2, Users,
} from 'lucide-react'

// Shared navigation for every coordinator portal page.
export const COORDINATOR_NAV = [
  { to: '/coordinator',            label: 'Dashboard',               icon: LayoutDashboard },
  { to: '/coordinator/requests',   label: 'Requests',                icon: List },
  { to: '/coordinator/records',    label: 'Batch Records',           icon: FolderArchive },
  { to: '/coordinator/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/coordinator/reports',    label: 'Reports',                 icon: BarChart2 },
  { to: '/coordinator/users',      label: 'Users',                   icon: Users },
]
