import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LogOut, Menu, X, GraduationCap, Bell, CheckCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'

const ROLE_HOME = {
  student: '/student/requests',
  faculty: '/faculty/requests',
  coordinator: '/coordinator/requests',
  admin: '/admin',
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
  const initials = (user?.name || 'User')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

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
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-72 bg-[#14123A] text-white flex flex-col overflow-hidden transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-primary/35 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 -right-20 w-72 h-72 rounded-full bg-fuchsia-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col h-full">
          {/* Brand */}
          <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-white/10">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-950/40">
                <GraduationCap size={19} className="text-white" />
              </div>
              <div className="leading-tight">
                <p className="font-display text-base font-semibold text-white tracking-tight">NextStep</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-indigo-200/70">GSSS IETW</p>
              </div>
            </Link>
            <button onClick={() => setOpen(false)} className="lg:hidden p-1.5 rounded-xl text-indigo-200 hover:bg-white/10">
              <X size={18} />
            </button>
          </div>

          {/* User card */}
          <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.07] border border-white/10 px-3.5 py-3 backdrop-blur">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-fuchsia-400 flex items-center justify-center text-sm font-semibold text-white shrink-0 shadow-lg shadow-indigo-950/30">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-indigo-200/70 capitalize mt-0.5">
                {user?.status === 'pending' ? 'Pending approval' : user?.role}
              </p>
            </div>
          </div>

          {/* Nav */}
          <p className="px-6 mt-6 mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-indigo-200/45">Menu</p>
          <nav className="flex-1 px-3 pb-3 space-y-1 overflow-y-auto">
            {navItems.map(item => (
              <Link key={item.to} to={item.to}
                className={`sidebar-link ${location.pathname === item.to ? 'active' : ''}`}
                onClick={() => setOpen(false)}>
                <item.icon size={17} />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Logout */}
          <div className="relative z-10 p-3 border-t border-white/10">
            <button onClick={handleLogout}
              className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-2xl text-sm font-medium text-rose-200 hover:bg-rose-500/15 hover:text-rose-100 transition-all duration-150">
              <LogOut size={17} />
              Sign out
            </button>
            <p className="px-3.5 pt-2 pb-1 text-[10px] text-indigo-200/40">GSSS NextStep · LOR Portal</p>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {open && <div className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 lg:pl-72 flex flex-col min-h-screen min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-slate-200/70 px-4 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-600">
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <p className="hidden sm:block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Portal</p>
              <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setBellOpen(o => !o)
                  if (!bellOpen) loadNotifications()
                }}
                className="p-2.5 rounded-2xl border border-slate-200/80 bg-white hover:border-primary/30 hover:text-primary text-slate-500 relative transition-all shadow-sm">
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-3xl shadow-2xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 bg-slate-50/60">
                    <p className="text-sm font-semibold text-slate-900">Notifications</p>
                    <button
                      type="button"
                      onClick={markAllRead}
                      disabled={!unreadCount}
                      className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:text-slate-300 disabled:no-underline">
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center">
                        <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                          <Bell size={17} />
                        </div>
                        <p className="text-sm text-slate-400">No notifications yet</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => openNotification(n)}
                          className={`w-full text-left px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors flex gap-3 ${n.read ? '' : 'bg-primary-soft/45'}`}>
                          <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-primary'}`} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className={`text-xs ${n.read ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>{n.title}</span>
                              <span className="text-[10px] text-slate-400 shrink-0 mt-0.5">{formatWhen(n.created_at)}</span>
                            </span>
                            {n.message && <span className="block text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</span>}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-2">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center text-xs font-semibold text-white shadow-glow">
                {initials}
              </div>
              <div className="hidden md:block leading-tight max-w-[130px]">
                <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
                <p className="text-[10px] text-slate-400 capitalize">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
