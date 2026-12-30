import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LogOut, Menu, X, Bell, CheckCheck, ArrowUpRight } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { initials as getInitials } from '../utils/format'

const ROLE_HOME = {
  student: '/student/requests',
  faculty: '/faculty/requests',
  coordinator: '/coordinator/requests',
  admin: '/admin',
}

const ROLE_THEME = {
  student: {
    label: 'Student',
    avatar: 'bg-role-student-container text-role-student',
    chip: 'bg-role-student-container text-role-student',
    navActive: 'bg-role-student-container text-role-student',
  },
  faculty: {
    label: 'Faculty',
    avatar: 'bg-role-faculty-container text-role-faculty',
    chip: 'bg-role-faculty-container text-role-faculty',
    navActive: 'bg-role-faculty-container text-role-faculty',
  },
  coordinator: {
    label: 'Coordinator',
    avatar: 'bg-role-coordinator-container text-role-coordinator',
    chip: 'bg-role-coordinator-container text-role-coordinator',
    navActive: 'bg-role-coordinator-container text-role-coordinator',
  },
  admin: {
    label: 'Admin',
    avatar: 'bg-role-admin-container text-role-admin',
    chip: 'bg-role-admin-container text-role-admin',
    navActive: 'bg-role-admin-container text-role-admin',
  },
}

const STATUS_LABEL = {
  active: 'Active',
  pending: 'Pending approval',
  readonly: 'Read only',
  deactivated: 'Deactivated',
}

function departmentLabel(user) {
  if (!user) return ''
  if (user.role === 'admin') return 'Administration'
  if (user.role === 'student') return `${user.branch || 'CSE'} Department`
  return user.department ? `${user.department} Department` : 'Department'
}

export default function Layout({ children, navItems, title }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [bellOpen, setBellOpen] = useState(false)
  const bellRef = useRef(null)

  const unreadCount = notifications.filter(n => !n.read).length
  const initials = getInitials(user?.name)
  const roleKey = user?.role || 'student'
  const theme = ROLE_THEME[roleKey] || ROLE_THEME.student
  const profileItem = navItems.find(item => item.to.endsWith('/profile'))
  const mainNav = navItems.filter(item => !item.to.endsWith('/profile'))

  async function loadNotifications() {
    try {
      const { data } = await api.get('/notifications')
      setNotifications(Array.isArray(data) ? data : [])
    } catch {
      // silently ignore — the bell just keeps its last known state
    }
  }

  // Poll every minute so the bell stays fresh without a page reload
  useEffect(() => {
    loadNotifications()
    const timer = setInterval(loadNotifications, 60 * 1000)
    return () => clearInterval(timer)
  }, [])

  // Close the dropdown when clicking outside
  useEffect(() => {
    function onPointerDown(e) {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  async function handleLogout() {
    await logout()
    toast.success('Logged out')
    navigate('/login')
  }

  function notificationTarget(n) {
    if (n.type === 'account') {
      return user?.role === 'admin' ? '/admin/users' : (ROLE_HOME[user?.role] || '/')
    }
    if (n.type === 'placement') {
      if (user?.role === 'student') return '/student/placements'
      if (user?.role === 'coordinator') return '/coordinator/placements'
      return ROLE_HOME[user?.role] || '/'
    }
    if (n.lor_id && (user?.role === 'student' || user?.role === 'faculty' || user?.role === 'coordinator')) {
      return `/${user.role}/requests?id=${n.lor_id}`
    }
    return ROLE_HOME[user?.role] || '/'
  }

  async function openNotification(n) {
    setBellOpen(false)
    if (!n.read) {
      try {
        await api.patch(`/notifications/${n.id}/read`)
        setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x))
      } catch {
        // keep going even if marking read fails
      }
    }
    navigate(notificationTarget(n))
  }

  async function markAllRead() {
    if (!unreadCount) return
    try {
      await api.patch('/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch {
      toast.error('Could not mark notifications as read')
    }
  }

  function formatWhen(dateStr) {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    const diff = Date.now() - d.getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return d.toLocaleDateString('en-IN')
  }

  return (
    <div className="min-h-screen flex bg-light-surface font-body text-light-on-surface">
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-light-scrim/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (260px) */}
      <aside
        id="app-sidebar"
        aria-label={`${theme.label} portal navigation`}
        className={`fixed inset-y-0 left-0 z-50 w-[260px] shrink-0 flex flex-col justify-between
          bg-light-surface-container-lowest border-r border-light-outline-variant
          transition-transform duration-surface-enter ease-surface-enter
          lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex flex-col gap-gutter-md p-gutter-md min-h-0 overflow-y-auto">
          {/* Brand */}
          <div className="flex items-center justify-between gap-gutter-sm px-gutter-xs py-gutter-xs">
            <Link
              to="/"
              className="flex items-center gap-gutter-sm rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <ArrowUpRight size={18} strokeWidth={2.2} />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-title text-title-md text-light-on-surface">NextStep</span>
                <span className="font-mono text-mono-md text-light-on-surface-variant mt-0.5">GSSS IETW</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* User card */}
          <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex items-center gap-gutter-sm">
            <div className={`w-9 h-9 rounded-full ${theme.avatar} flex items-center justify-center font-label text-label-lg shrink-0`}>
              {initials}
            </div>
            <div className="min-w-0 flex-1 flex flex-col">
              <span className="font-label text-label-lg text-light-on-surface truncate">{user?.name}</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full ${theme.chip} font-label text-label-sm`}>
                  {theme.label}
                </span>
                <span className="font-mono text-mono-md text-light-on-surface-variant truncate">
                  {STATUS_LABEL[user?.status] || 'Active'}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex flex-col gap-gutter-xs" aria-label="Primary">
            {mainNav.map(item => {
              const active = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                    active
                      ? theme.navActive
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <item.icon size={18} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Bottom navigation */}
        <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-xs">
          {profileItem && (
            <Link
              to={profileItem.to}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                location.pathname === profileItem.to
                  ? theme.navActive
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`}
            >
              <profileItem.icon size={18} strokeWidth={1.8} />
              <span>Profile</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded-sm font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-status-rejected transition-colors duration-state-change w-full text-left"
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        {/* Top bar (64px) */}
        <header className="sticky top-0 z-30 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md md:px-page-margin flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low shrink-0 transition-colors"
            >
              <Menu size={20} />
            </button>
            <h1 className="font-title text-title-lg text-light-on-surface truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className={`hidden sm:inline-flex items-center px-3 py-1 rounded-full ${theme.chip} font-label text-label-sm whitespace-nowrap`}>
              {departmentLabel(user)}
            </span>

            {/* Notification bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                onClick={() => {
                  setBellOpen(o => !o)
                  if (!bellOpen) loadNotifications()
                }}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <Bell size={19} strokeWidth={1.9} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-light-secondary text-light-on-secondary font-mono text-[11px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-light-surface-container-lowest rounded border border-light-outline-variant shadow-xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low">
                    <p className="font-label text-label-lg text-light-on-surface">Notifications</p>
                    <button
                      type="button"
                      onClick={markAllRead}
                      disabled={!unreadCount}
                      className="flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline disabled:text-light-on-surface-variant/40 disabled:no-underline"
                    >
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center px-4">
                        <div className="w-10 h-10 rounded-sm bg-light-surface-container-low text-light-on-surface-variant flex items-center justify-center mx-auto mb-2">
                          <Bell size={17} />
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant">No notifications yet</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => openNotification(n)}
                          className={`w-full text-left px-4 py-3 border-b border-light-outline-variant/60 last:border-0 hover:bg-light-surface-container-low transition-colors flex gap-3 ${
                            n.read ? '' : 'bg-light-surface-container-low/60'
                          }`}
                        >
                          <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-light-secondary'}`} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className={`font-body text-body-md ${n.read ? 'text-light-on-surface-variant' : 'font-semibold text-light-on-surface'}`}>
                                {n.title}
                              </span>
                              <span className="font-mono text-[11px] text-light-on-surface-variant shrink-0 mt-0.5">
                                {formatWhen(n.created_at)}
                              </span>
                            </span>
                            {n.message && (
                              <span className="block font-body text-body-md text-light-on-surface-variant mt-0.5 line-clamp-2">
                                {n.message}
                              </span>
                            )}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
          {children}
        </main>
      </div>
    </div>
  )
}
