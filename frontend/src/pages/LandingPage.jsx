import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap, FileText, Users, ArrowRight, Building2, CheckCircle2,
  FileCheck2, TrendingUp, ShieldCheck, Bell, Download, BarChart3,
} from 'lucide-react'
import api from '../utils/api'
import campusImg from '../assets/gsss-campus.jpg'

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="flex items-center gap-3 sm:gap-4 px-3 sm:px-6 first:pl-0 last:pr-0">
      <div className={`hidden sm:flex w-11 h-11 rounded-2xl items-center justify-center shrink-0 ${tone}`}>
        <Icon size={19} />
      </div>
      <div>
        <p className="text-2xl sm:text-3xl font-display font-semibold text-slate-900 leading-none">
          {value === null || value === undefined ? <span className="text-slate-200">—</span> : value}
        </p>
        <p className="text-[11px] sm:text-sm text-slate-500 mt-1.5">{label}</p>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const [stats, setStats] = useState(null)

  // Real counts from the database — no hardcoded or random numbers.
  useEffect(() => {
    let cancelled = false
    api.get('/public/stats')
      .then(r => { if (!cancelled) setStats(r.data) })
      .catch(() => { /* stats simply show dashes if unavailable */ })
    return () => { cancelled = true }
  }, [])

  const statCards = [
    { label: 'Letters Generated', value: stats ? Number(stats.letters || 0).toLocaleString('en-IN') : null, icon: FileCheck2, tone: 'bg-primary-soft text-primary' },
    { label: 'Students Helped',   value: stats ? Number(stats.students || 0).toLocaleString('en-IN') : null, icon: Users,        tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Approval Rate',     value: stats ? `${stats.approvalRate || 0}%` : null,                                   icon: TrendingUp,   tone: 'bg-amber-50 text-amber-600' },
  ]

  const roleCards = [
    {
      role: 'Student', icon: GraduationCap,
      tone: 'from-primary to-indigo-400', soft: 'bg-indigo-50 text-primary',
      desc: 'Request LORs, upload your SOP and resume, track approvals and download signed PDFs.',
      count: stats ? `${stats.students} active student${stats.students === 1 ? '' : 's'}` : '',
      to: '/register',
    },
    {
      role: 'Faculty', icon: FileText,
      tone: 'from-amber-500 to-orange-400', soft: 'bg-amber-50 text-amber-600',
      desc: 'Review assigned requests, draft letters from templates and approve with one click.',
      count: stats ? `${stats.faculty} active faculty` : '',
      to: '/register',
    },
    {
      role: 'Coordinator', icon: Users,
      tone: 'from-emerald-600 to-teal-400', soft: 'bg-emerald-50 text-emerald-700',
      desc: 'See department-wide activity, track outcomes and export reports when you need them.',
      count: stats ? `${stats.coordinators} coordinator${stats.coordinators === 1 ? '' : 's'}` : '',
      to: '/login',
    },
  ]

  const steps = [
    { n: '01', title: 'Submit your request', desc: 'Pick your faculty, add your SOP and resume, and submit in under three minutes.' },
    { n: '02', title: 'Faculty reviews', desc: 'Your faculty receives an instant notification and can approve or decline with remarks.' },
    { n: '03', title: 'PDF is generated', desc: 'On approval, a polished LOR PDF is generated automatically and stored securely.' },
    { n: '04', title: 'Update your outcome', desc: 'Placed or admitted? Update your outcome so the college can track your success.' },
  ]

  const highlights = [
    { icon: ShieldCheck, title: 'Role-based access', desc: 'Secure sign-in with approval checks for every account.' },
    { icon: Bell,        title: 'Instant updates',    desc: 'Notifications keep students and faculty in sync.' },
    { icon: Download,    title: 'Ready-to-use PDFs',  desc: 'Signed letters generated with a consistent layout.' },
    { icon: BarChart3,   title: 'Clear reporting',    desc: 'Department insights and CSV exports for coordinators.' },
  ]

  return (
    <div className="min-h-screen font-body overflow-x-hidden">

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#14123A]/90 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-950/40">
              <GraduationCap size={18} className="text-white" />
            </div>
            <div className="leading-tight">
              <p className="font-display font-semibold text-white tracking-tight">NextStep</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-indigo-200/70">GSSS IETW</p>
            </div>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login" className="text-sm font-medium text-indigo-100/80 hover:text-white px-3 py-2 transition-colors">Sign in</Link>
            <Link to="/register" className="inline-flex items-center gap-1.5 bg-white text-primary text-sm font-semibold px-4 py-2 rounded-2xl shadow-lg shadow-black/10 hover:-translate-y-0.5 transition-all">
              Get started <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero with campus image */}
      <section className="relative overflow-hidden bg-[#14123A] text-white">
        <div className="absolute -top-32 -right-24 w-[30rem] h-[30rem] rounded-full bg-primary/40 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 w-[26rem] h-[26rem] rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }} />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-6 pt-14 pb-24 lg:pt-20 lg:pb-32 grid lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-14 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/10 text-indigo-100 text-xs font-medium px-3.5 py-2 rounded-full mb-6 backdrop-blur">
              <Building2 size={13} className="text-amber-300" />
              GSSS Institute of Engineering &amp; Technology for Women, Mysuru
            </div>
            <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.65rem] font-semibold leading-[1.08] tracking-tight mb-5">
              Your recommendation letter,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-300">sorted.</span>
            </h1>
            <p className="text-base sm:text-lg text-indigo-100/80 max-w-xl leading-relaxed mb-8">
              One streamlined place for students, faculty and coordinators to request, review and deliver Letters of Recommendation.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/register" className="inline-flex items-center gap-2 bg-white text-primary font-semibold px-6 py-3.5 rounded-2xl shadow-xl shadow-black/25 hover:-translate-y-0.5 transition-all">
                Request your LOR <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="inline-flex items-center gap-2 border border-white/20 bg-white/5 text-white font-semibold px-6 py-3.5 rounded-2xl hover:bg-white/10 transition-all">
                Sign in
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm text-indigo-200/80">
              {['Students', 'Faculty', 'Coordinators & Admin'].map(item => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-300" /> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-tr from-primary/40 via-fuchsia-500/20 to-amber-300/20 blur-2xl" />
            <div className="relative rounded-[2rem] border border-white/15 bg-white/10 p-2 shadow-2xl shadow-black/40 backdrop-blur">
              <div className="relative rounded-[1.55rem] overflow-hidden aspect-[4/3] bg-slate-900">
                <img
                  src={campusImg}
                  alt="GSSS Institute of Engineering & Technology for Women campus building in Mysuru"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/5 to-transparent" />
                <div className="absolute top-4 right-4 bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-medium text-white px-3 py-1.5 rounded-full">
                  Campus · Mysuru
                </div>
                <div className="absolute left-3 right-3 bottom-3 sm:left-4 sm:right-4 sm:bottom-4 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/10 px-4 py-3">
                  <p className="font-display text-sm sm:text-[15px] font-semibold text-white leading-snug">GSSS Institute of Engineering &amp; Technology for Women</p>
                  <p className="text-[11px] sm:text-xs text-indigo-100/75 mt-1">KRS Road, Metagalli, Mysuru, Karnataka</p>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex absolute -bottom-5 -left-5 items-center gap-3 bg-white text-slate-900 rounded-2xl px-4 py-3 shadow-2xl shadow-black/30 border border-white/70">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <FileCheck2 size={17} />
              </div>
              <div>
                <p className="text-xs font-semibold leading-tight">Paperless LOR workflow</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Submit, approve, download</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live stats */}
      <section className="relative z-10 max-w-5xl mx-auto px-5 sm:px-6 -mt-12 sm:-mt-14">
        <div className="card p-6 sm:p-7 grid grid-cols-3 divide-x divide-slate-100">
          {statCards.map(s => <StatCard key={s.label} {...s} />)}
        </div>
      </section>

      {/* Roles */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
        <div className="max-w-2xl mb-9">
          <p className="text-xs font-semibold text-primary uppercase tracking-[0.2em] mb-3">Built for everyone</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight">One workflow. Three roles. Zero paperwork.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {roleCards.map(item => (
            <Link key={item.role} to={item.to}
              className="group relative card p-6 overflow-hidden hover:-translate-y-1 hover:shadow-glow transition-all duration-300">
              <div className={`absolute -top-16 -right-16 w-40 h-40 rounded-full bg-gradient-to-br ${item.tone} opacity-[0.08] blur-2xl group-hover:opacity-[0.16] transition-opacity`} />
              <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${item.soft}`}>
                <item.icon size={21} />
              </div>
              <h3 className="relative font-display text-lg font-semibold text-slate-900 mb-2">{item.role}</h3>
              <p className="relative text-sm text-slate-500 leading-relaxed mb-5">{item.desc}</p>
              <div className="relative flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{item.count || '\u00A0'}</span>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center ${item.soft} group-hover:translate-x-0.5 transition-transform`}>
                  <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Highlights */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 pb-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {highlights.map(item => (
            <div key={item.title} className="flex items-start gap-3 rounded-2xl bg-white/60 border border-white/80 px-4 py-4">
              <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <item.icon size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-14 bg-white/65 border-y border-slate-200/60">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
          <div className="max-w-2xl mb-9">
            <p className="text-xs font-semibold text-primary uppercase tracking-[0.2em] mb-3">How it works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight">From request to signed PDF in four clear steps.</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map(step => (
              <div key={step.n} className="rounded-3xl bg-white border border-slate-200/70 p-5 shadow-sm hover:shadow-soft transition-shadow">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary to-primary-light text-white font-display font-semibold text-sm flex items-center justify-center shadow-glow mb-5">
                  {step.n}
                </div>
                <h3 className="font-display font-semibold text-slate-900 mb-1.5">{step.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 py-14 sm:py-16">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-primary-dark via-primary to-indigo-500 p-8 sm:p-10 text-white shadow-glow">
          <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-28 left-1/3 w-72 h-72 rounded-full bg-fuchsia-400/20 blur-3xl" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Ready to request your LOR?</h2>
              <p className="text-sm sm:text-base text-indigo-100/85 mt-2 max-w-xl">Create an account, pick your faculty and track every step in one place.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link to="/register" className="inline-flex items-center gap-2 bg-white text-primary font-semibold px-5 py-3 rounded-2xl hover:-translate-y-0.5 transition-all">
                Get started <ArrowRight size={16} />
              </Link>
              <Link to="/login" className="inline-flex items-center border border-white/25 bg-white/5 text-white font-semibold px-5 py-3 rounded-2xl hover:bg-white/10 transition-all">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/70 bg-white/50 px-5 py-7">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-primary to-primary-light flex items-center justify-center">
              <GraduationCap size={14} className="text-white" />
            </div>
            <span className="font-display font-semibold text-slate-700">NextStep</span>
          </div>
          <p>© 2026 GSSS NextStep · GSSS Institute of Engineering &amp; Technology for Women, Mysuru</p>
        </div>
      </footer>
    </div>
  )
}
