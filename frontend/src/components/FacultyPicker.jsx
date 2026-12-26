import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Check, ChevronDown, Sparkles, Users, Loader2, AlertCircle, Building2 } from 'lucide-react'
import { recommendedDepartments } from '../constants/academics'

function initials(name) {
  return String(name || 'F')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function FacultyRow({ member, selected, onSelect, recommended }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(member)}
      className={`w-full text-left flex items-center gap-3 px-3.5 py-3 rounded-2xl border transition-all ${
        selected
          ? 'border-primary bg-primary-soft/70 ring-1 ring-primary/20'
          : 'border-transparent hover:bg-slate-50 hover:border-slate-200'
      }`}
    >
      <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-xs font-semibold shrink-0">
        {initials(member.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-semibold text-slate-900 truncate">{member.name}</span>
          {recommended && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded-full">
              <Sparkles size={9} /> Recommended
            </span>
          )}
        </span>
        <span className="block text-xs text-slate-500 mt-0.5 truncate">
          {member.designation || 'Faculty'} · {member.department || 'Department not set'}
        </span>
      </span>
      {selected && (
        <span className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
          <Check size={13} />
        </span>
      )}
    </button>
  )
}

export default function FacultyPicker({
  faculty = [],
  value = '',
  onChange,
  label,
  placeholder = 'Search and choose faculty…',
  disabled = false,
  loading = false,
  error = '',
  excludeId = '',
  studentBranch = '',
  required = false,
  helperText = '',
  onClear,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [deptFilter, setDeptFilter] = useState('__recommended__')
  const searchRef = useRef(null)

  const recommended = useMemo(() => recommendedDepartments(studentBranch), [studentBranch])
  const selected = useMemo(() => faculty.find(f => f.id === value) || null, [faculty, value])

  const available = useMemo(
    () => faculty.filter(f => f.id !== excludeId),
    [faculty, excludeId],
  )

  const departments = useMemo(() => {
    const set = new Set()
    available.forEach(f => { if (f.department) set.add(f.department) })
    // Keep recommended departments visible even if they have no active faculty.
    recommended.forEach(d => set.add(d))
    return [...set].sort((a, b) => {
      const aRec = recommended.includes(a) ? 0 : 1
      const bRec = recommended.includes(b) ? 0 : 1
      return aRec - bRec || a.localeCompare(b)
    })
  }, [available, recommended])

  const recommendedFaculty = useMemo(
    () => available.filter(f => recommended.includes(f.department)),
    [available, recommended],
  )

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = f => !q || [f.name, f.designation, f.department, f.email]
      .some(v => String(v || '').toLowerCase().includes(q))

    if (deptFilter === '__recommended__') {
      return { recommended: recommendedFaculty.filter(matches), others: [] }
    }
    if (deptFilter === '__all__') {
      const rec = recommendedFaculty.filter(matches)
      const recIds = new Set(rec.map(f => f.id))
      const others = available.filter(f => !recIds.has(f.id) && matches(f))
      return { recommended: rec, others }
    }
    return {
      recommended: [],
      others: available.filter(f => f.department === deptFilter && matches(f)),
    }
  }, [available, deptFilter, query, recommendedFaculty])

  const resultCount = results.recommended.length + results.others.length

  useEffect(() => {
    if (!open) return
    setQuery('')
    setDeptFilter(recommendedFaculty.length ? '__recommended__' : '__all__')
    const timer = setTimeout(() => searchRef.current?.focus(), 30)
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // If the recommended department filter no longer makes sense after data loads,
  // fall back to all departments.
  useEffect(() => {
    if (deptFilter === '__recommended__' && !recommendedFaculty.length && !loading) {
      setDeptFilter('__all__')
    }
  }, [deptFilter, recommendedFaculty.length, loading])

  function choose(member) {
    onChange?.(member.id)
    setOpen(false)
  }

  const filterLabel = deptFilter === '__recommended__'
    ? 'Recommended'
    : deptFilter === '__all__'
      ? 'All departments'
      : deptFilter

  return (
    <div>
      {label && (
        <label className="form-label">
          {label} {required && <span className="text-rose-400">*</span>}
        </label>
      )}

      <div className="flex items-stretch gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className={`flex-1 min-w-0 flex items-center gap-3 text-left px-4 py-3 rounded-2xl border shadow-sm transition-all ${
            disabled
              ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
              : selected
                ? 'bg-white border-primary/40 hover:border-primary ring-1 ring-primary/10'
                : 'bg-white border-slate-200 hover:border-primary/50 focus:outline-none focus:ring-4 focus:ring-primary/15'
          }`}
          aria-haspopup="dialog"
        >
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            selected ? 'bg-primary text-white text-xs font-semibold' : 'bg-slate-100 text-slate-400'
          }`}>
            {selected ? initials(selected.name) : <Search size={15} />}
          </span>
          <span className="min-w-0 flex-1">
            {selected ? (
              <>
                <span className="block text-sm font-semibold text-slate-900 truncate">{selected.name}</span>
                <span className="block text-xs text-slate-500 truncate">
                  {selected.designation || 'Faculty'} · {selected.department || '—'}
                </span>
              </>
            ) : (
              <>
                <span className="block text-sm text-slate-500 truncate">{placeholder}</span>
                <span className="block text-[11px] text-slate-400 truncate">
                  {loading ? 'Loading faculty…' : 'Search by name or department'}
                </span>
              </>
            )}
          </span>
          {loading
            ? <Loader2 size={15} className="text-slate-400 animate-spin shrink-0" />
            : <ChevronDown size={15} className="text-slate-400 shrink-0" />}
        </button>
        {selected && onClear && !disabled && (
          <button
            type="button"
            onClick={onClear}
            className="px-3 rounded-2xl border border-slate-200 text-slate-400 hover:text-rose-500 hover:border-rose-200 hover:bg-rose-50 transition-colors"
            aria-label="Clear selected faculty"
            title="Clear selection"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {error ? (
        <p className="text-[11px] text-rose-500 mt-1.5 flex items-center gap-1">
          <AlertCircle size={11} /> {error}
        </p>
      ) : helperText ? (
        <p className="text-[11px] text-slate-400 mt-1.5">{helperText}</p>
      ) : null}

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-3 sm:p-5"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={label || 'Choose faculty'}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-100">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">Choose faculty member</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {recommended.length
                      ? `Recommended first for ${studentBranch || 'your branch'}: ${recommended.join(', ')}`
                      : 'Search all active faculty by name, designation or department.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchRef}
                    className="form-input !py-2.5 !pl-10 text-sm"
                    placeholder="Search faculty name, designation or department…"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    aria-label="Search faculty"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <select
                  className="form-select !py-2.5 text-sm sm:w-[210px]"
                  value={deptFilter}
                  onChange={e => setDeptFilter(e.target.value)}
                  aria-label="Filter by department"
                >
                  {recommendedFaculty.length > 0 && (
                    <option value="__recommended__">Recommended ({recommendedFaculty.length})</option>
                  )}
                  <option value="__all__">All departments ({available.length})</option>
                  {departments.filter(d => !recommended.includes(d)).map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                  {recommended.map(d => (
                    <option key={`rec-${d}`} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-3 py-3 bg-slate-50/50">
              {loading ? (
                <div className="py-12 flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 size={22} className="animate-spin text-primary" />
                  <p className="text-sm">Loading faculty…</p>
                </div>
              ) : error ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : resultCount === 0 ? (
                <div className="py-12 text-center">
                  <Users size={28} className="text-slate-200 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-500">No faculty match this search</p>
                  {(query || deptFilter !== '__all__') && (
                    <button
                      type="button"
                      onClick={() => { setQuery(''); setDeptFilter('__all__') }}
                      className="text-xs font-semibold text-primary hover:underline mt-2"
                    >
                      Search all departments
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {results.recommended.length > 0 && (
                    <div>
                      <p className="px-3.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-700/80 flex items-center gap-1.5">
                        <Sparkles size={11} /> Recommended for {studentBranch || 'your branch'}
                        {recommended.length > 0 && (
                          <span className="font-normal normal-case tracking-normal text-amber-700/60">
                            · {recommended.join(', ')}
                          </span>
                        )}
                      </p>
                      <div className="space-y-1">
                        {results.recommended.map(member => (
                          <FacultyRow
                            key={member.id}
                            member={member}
                            selected={member.id === value}
                            onSelect={choose}
                            recommended
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {results.others.length > 0 && (
                    <div>
                      <p className="px-3.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 flex items-center gap-1.5">
                        <Building2 size={11} /> {deptFilter === '__all__' ? 'Other departments' : deptFilter}
                        <span className="font-normal normal-case tracking-normal text-slate-400">
                          · {results.others.length} faculty
                        </span>
                      </p>
                      <div className="space-y-1">
                        {results.others.map(member => (
                          <FacultyRow
                            key={member.id}
                            member={member}
                            selected={member.id === value}
                            onSelect={choose}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400 truncate">
                {filterLabel} · {resultCount} result{resultCount === 1 ? '' : 's'}
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-ghost !py-2 !px-3.5 text-xs shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
