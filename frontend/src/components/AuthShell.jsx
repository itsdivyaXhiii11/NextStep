import { Link } from 'react-router-dom'
import { GraduationCap, CheckCircle2 } from 'lucide-react'
import campusImg from '../assets/gsss-campus.jpg'

const POINTS = [
  'Role-based access with admin-approved faculty accounts',
  'Instant notifications for requests and decisions',
  'Signed LOR PDFs generated automatically on approval',
]

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-[#F6F7FE] lg:grid lg:grid-cols-[1.02fr_0.98fr]">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col justify-between overflow-hidden bg-[#14123A] p-9 xl:p-11 text-white">
        <div className="absolute -top-28 -left-20 w-96 h-96 rounded-full bg-primary/40 blur-3xl" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }} />

        <Link to="/" className="relative flex items-center gap-3 w-fit">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-950/40">
            <GraduationCap size={19} className="text-white" />
          </div>
          <div className="leading-tight">
            <p className="font-display font-semibold text-white tracking-tight">NextStep</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-indigo-200/70">GSSS IETW</p>
          </div>
        </Link>

        <div className="relative my-7">
          <div className="relative rounded-[2rem] border border-white/15 bg-white/10 p-2 shadow-2xl shadow-black/35 backdrop-blur">
            <div className="relative rounded-[1.55rem] overflow-hidden aspect-[4/3] bg-slate-900">
              <img
                src={campusImg}
                alt="GSSS Institute of Engineering & Technology for Women campus building in Mysuru"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
              <div className="absolute left-3 right-3 bottom-3 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/10 px-4 py-3">
                <p className="font-display text-sm font-semibold text-white leading-snug">GSSS Institute of Engineering &amp; Technology for Women</p>
                <p className="text-[11px] text-indigo-100/75 mt-1">KRS Road, Metagalli, Mysuru, Karnataka</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative">
          <h2 className="font-display text-2xl xl:text-[2rem] font-semibold leading-tight tracking-tight max-w-md">
            One place for every Letter of Recommendation.
          </h2>
          <p className="text-sm text-indigo-100/75 mt-3 max-w-md leading-relaxed">
            From request to signed PDF, NextStep keeps students, faculty and coordinators moving together.
          </p>
          <ul className="mt-6 space-y-2.5">
            {POINTS.map(point => (
              <li key={point} className="flex items-start gap-2.5 text-sm text-indigo-100/85">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex justify-center mb-7">
            <Link to="/" className="inline-flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-primary-light flex items-center justify-center shadow-glow">
                <GraduationCap size={19} className="text-white" />
              </div>
              <div className="leading-tight text-left">
                <p className="font-display font-semibold text-slate-900 tracking-tight">NextStep</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">GSSS IETW</p>
              </div>
            </Link>
          </div>

          <div className="text-center lg:text-left">
            <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-slate-500 mt-2 leading-relaxed">{subtitle}</p>}
          </div>

          <div className="card p-6 sm:p-7 mt-6">
            {children}
          </div>

          {footer && <div className="text-center text-sm text-slate-500 mt-6">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
