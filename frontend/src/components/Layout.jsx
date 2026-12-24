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
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-100 flex flex-col transition-transform duration-200
        ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>

        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-gray-100">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center">
            <GraduationCap size={18} className="text-white" />
          </div>
          <div>
            <p className="font-display text-base font-semibold text-gray-900 leading-tight">NextStep</p>
            <p className="text-[11px] text-gray-400 leading-tight">GSSS</p>
          </div>
        </div>

        {/* User pill */}
        <div className="px-4 py-3 mx-3 mt-3 bg-primary-soft rounded-xl">
          <p className="text-sm font-medium text-primary truncate">{user?.name}</p>
          <p className="text-xs text-primary/60 capitalize">{user?.role}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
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
        <div className="p-3 border-t border-gray-100">
          <button onClick={handleLogout} className="sidebar-link w-full text-red-500 hover:bg-red-50 hover:text-red-600">
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {open && <div className="fixed inset-0 z-30 bg-black/20 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-gray-100 px-4 lg:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100">
              <Menu size={20} />
            </button>
            <h1 className="font-display text-lg font-semibold text-gray-900">{title}</h1>
          </div>

          {/* Notification bell */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setBellOpen(o => !o)
                if (!bellOpen) loadNotifications()
              }}
              className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 relative transition-colors">
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">Notifications</p>
                  <button
                    type="button"
                    onClick={markAllRead}
                    disabled={!unreadCount}
                    className="flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:text-gray-300 disabled:no-underline">
                    <CheckCheck size={13} /> Mark all read
                  </button>
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-8">No notifications yet</p>
                  ) : (
                    notifications.map(n => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => openNotification(n)}
                        className={`w-full text-left px-4 py-3 border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors flex gap-3 ${n.read ? '' : 'bg-primary-soft/40'}`}>
                        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-primary'}`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className={`text-xs ${n.read ? 'text-gray-600' : 'font-semibold text-gray-900'}`}>{n.title}</span>
                            <span className="text-[10px] text-gray-400 shrink-0 mt-0.5">{formatWhen(n.created_at)}</span>
                          </span>
                          {n.message && <span className="block text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</span>}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
