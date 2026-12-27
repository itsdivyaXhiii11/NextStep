import { useMemo, useState } from 'react'
import {
  X, UploadCloud, FileSpreadsheet, Download, Loader2, AlertCircle, CheckCircle,
  Users, UserPlus, RefreshCw, KeyRound, ChevronDown,
} from 'lucide-react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../constants/academics'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_ROWS = 1000
const DEFAULT_PASSWORD = 'NextStep@123'

const HEADER_ALIASES = {
  name: ['name', 'full name', 'fullname', 'student name', 'studentname'],
  email: ['email', 'email id', 'emailid', 'email address', 'mail'],
  usn: ['usn', 'usn no', 'usn no.', 'usn number', 'usnnumber', 'roll no', 'roll number', 'rollno'],
  phone: ['phone', 'phone no', 'phone no.', 'phone number', 'phoneno', 'mobile', 'mobile no', 'mobile no.', 'mobile number', 'mobileno', 'contact', 'contact no', 'contact number'],
  branch: ['branch', 'branch name', 'department', 'dept', 'course'],
  batch: ['batch', 'batch no', 'batch no.', 'batch year', 'batchyear', 'graduation year', 'year'],
}

function normalizeHeader(value) {
  return String(value || '').trim().toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ')
}

function headerField(header) {
  const key = normalizeHeader(header)
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(key)) return field
  }
  return null
}

function detectDelimiter(text) {
  const firstLine = String(text || '').split(/\r?\n/).find(line => line.trim())
  if (!firstLine) return ','
  return firstLine.includes('\t') ? '\t' : ','
}

// Small CSV/TSV parser with quoted-field support (handles pasted Excel data).
function parseDelimited(text, delimiter) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  const source = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') { field += '"'; i += 1 } else { inQuotes = false }
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter(r => r.some(cell => String(cell).trim() !== ''))
}

function parseBatchPreview(value) {
  const text = String(value ?? '').trim()
  if (!text) return null
  const range = text.match(/^(\d{4})\s*[-–/]\s*(\d{4})$/)
  if (range) {
    const start = Number(range[1])
    const end = Number(range[2])
    const valid = start >= 2000 && start <= 2100 && end > start && end <= 2100
    return valid ? end : null
  }
  const year = Number(text)
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : null
}

function parseDataset(text) {
  const source = String(text || '').trim()
  if (!source) return { rows: [], headers: [], error: '' }
  const delimiter = detectDelimiter(source)
  const table = parseDelimited(source, delimiter)
  if (table.length < 2) {
    return { rows: [], headers: [], error: 'Add a header row followed by at least one student row.' }
  }

  const headers = table[0].map(headerField)
  if (!headers.includes('name') || !headers.includes('email')) {
    return {
      rows: [],
      headers: table[0],
      error: 'Header row must include at least "name" and "email". Supported columns: name, email, usn, phone, branch, batch.',
    }
  }

  const rows = table.slice(1).map((cells, idx) => {
    const row = { rowNumber: idx + 1 }
    headers.forEach((field, i) => {
      if (field) row[field] = String(cells[i] ?? '').trim()
    })
    return row
  }).filter(row => Object.keys(row).some(k => k !== 'rowNumber' && String(row[k] || '').trim() !== ''))

  return { rows, headers: table[0], error: '' }
}

function csvEscape(value) {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadCsv(filename, lines) {
  const csv = lines.map(line => line.map(csvEscape).join(',')).join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function BulkImportModal({ scope, onClose, onImported }) {
  const branches = scope?.branches || []
  const [batch, setBatch] = useState('')
  const [branch, setBranch] = useState(branches[0] || '')
  const [password, setPassword] = useState(DEFAULT_PASSWORD)
  const [rawText, setRawText] = useState('')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const [showHelp, setShowHelp] = useState(false)

  const parsedBatch = useMemo(() => parseBatchPreview(batch), [batch])
  const parsed = useMemo(() => parseDataset(rawText), [rawText])
  const rowErrors = useMemo(() => {
    if (!parsed.rows.length) return []
    const errors = []
    const seenEmails = new Set()
    parsed.rows.forEach(row => {
      if (!row.name) errors.push(`Row ${row.rowNumber}: name is required`)
      else if (!EMAIL_RE.test(row.email || '')) errors.push(`Row ${row.rowNumber}: valid email is required`)
      else if (seenEmails.has(String(row.email).toLowerCase())) errors.push(`Row ${row.rowNumber}: duplicate email in file`)
      else seenEmails.add(String(row.email).toLowerCase())
      const rowBatch = row.batch ? parseBatchPreview(row.batch) : parseBatchPreview(batch)
      if (!rowBatch) errors.push(`Row ${row.rowNumber}: batch is missing or invalid`)
      const rowBranch = row.branch || branch || (branches.length === 1 ? branches[0] : '')
      if (!rowBranch) errors.push(`Row ${row.rowNumber}: branch is required`)
      else if (!branches.some(b => b.toLowerCase() === String(rowBranch).toLowerCase())) {
        errors.push(`Row ${row.rowNumber}: branch "${rowBranch}" is not in your scope`)
      }
    })
    return errors
  }, [parsed.rows, batch, branch, branches])

  const tooMany = parsed.rows.length > MAX_ROWS
  const canSubmit = Boolean(parsedBatch) && parsed.rows.length > 0 && !parsed.error && !tooMany
    && rowErrors.length === 0 && password.trim().length >= 8 && !saving

  function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setError('Please choose a CSV file (or paste rows copied from Excel).')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Dataset file is too large. Maximum size is 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setFileName(file.name)
      setRawText(String(reader.result || ''))
      setError('')
      setResult(null)
    }
    reader.onerror = () => setError('Could not read the selected file.')
    reader.readAsText(file)
  }

  function downloadTemplate() {
    const sampleBatch = parsedBatch ? batchLabel(parsedBatch) : '2024-2028'
    const sampleBranch = branch || branches[0] || 'CSE'
    const sampleYear = String(new Date().getFullYear()).slice(-2)
    downloadCsv(`nextstep-students-template-${sampleBatch}.csv`, [
      ['name', 'email', 'usn', 'phone', 'branch', 'batch'],
      ['Student Name', `student.${sampleYear}@example.com`, `1XX${sampleYear}${sampleBranch.slice(0, 2).toUpperCase()}001`, '+91 9876543210', sampleBranch, sampleBatch],
    ])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!canSubmit) return
    setSaving(true)
    setError('')
    try {
      const rows = parsed.rows.map(row => ({
        name: row.name || '',
        email: row.email || '',
        usn: row.usn || '',
        phone: row.phone || '',
        branch: row.branch || branch || '',
        batch: row.batch || batch.trim(),
      }))
      const { data } = await api.post('/coordinator/users/bulk', {
        batch: batch.trim(),
        branch: branch || undefined,
        password: password.trim(),
        rows,
      })
      setResult(data)
      toast.success(data.message || 'Batch import complete', { duration: 6000 })
      onImported?.(data, { refresh: false })
    } catch (err) {
      setError(err.response?.data?.error || 'Bulk import failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function downloadCredentials() {
    if (!result?.credentials?.length) return
    downloadCsv(`nextstep-credentials-${batchLabel(result.batch)}.csv`, [
      ['name', 'email', 'usn', 'phone', 'branch', 'batch', 'dummy_password'],
      ...result.credentials.map(c => [
        c.name, c.email, c.usn, c.phone, c.branch, batchLabel(c.batch), c.password,
      ]),
    ])
  }

  function close() {
    if (saving) return
    if (result) onImported?.(result, { refresh: true })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-3 sm:p-5"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Bulk import students"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-slate-900">Bulk import students</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Import or update a whole batch in one go · {scope?.department || 'your department'} · {(branches || []).join(', ')}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={saving}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto">
          {result ? (
            <div className="p-5 space-y-4">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 flex items-start gap-3">
                <CheckCircle size={18} className="text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">{result.message}</p>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    Batch {batchLabel(result.batch)} · New students can sign in with the dummy password and change it from Profile → Change Password.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Created', value: result.summary?.created || 0, icon: UserPlus, color: 'text-emerald-600 bg-emerald-50' },
                  { label: 'Updated', value: result.summary?.updated || 0, icon: RefreshCw, color: 'text-primary bg-primary-soft' },
                  { label: 'Failed', value: result.summary?.failed || 0, icon: AlertCircle, color: 'text-rose-600 bg-rose-50' },
                ].map(card => (
                  <div key={card.label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.color}`}>
                      <card.icon size={15} />
                    </span>
                    <p className="text-2xl font-display font-semibold text-slate-900 mt-2">{card.value}</p>
                    <p className="text-xs text-slate-500">{card.label}</p>
                  </div>
                ))}
              </div>

              {result.credentials?.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">New student credentials</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {result.credentials.length} new login{result.credentials.length === 1 ? '' : 's'} · Dummy password: <span className="font-mono text-slate-600">{result.credentials[0].password}</span>
                      </p>
                    </div>
                    <button type="button" onClick={downloadCredentials} className="btn-primary text-sm !px-4 !py-2.5">
                      <Download size={14} /> Download credentials CSV
                    </button>
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-400 text-left">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Name</th>
                          <th className="px-3 py-2 font-semibold">Email</th>
                          <th className="px-3 py-2 font-semibold">USN</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {result.credentials.slice(0, 50).map(c => (
                          <tr key={c.email}>
                            <td className="px-3 py-2 text-slate-700">{c.name}</td>
                            <td className="px-3 py-2 text-slate-500">{c.email}</td>
                            <td className="px-3 py-2 font-mono text-slate-500">{c.usn || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {result.credentials.length > 50 && (
                    <p className="text-[11px] text-slate-400">Showing first 50. Download the CSV for all credentials.</p>
                  )}
                </div>
              )}

              {result.results?.some(r => r.status === 'failed') && (
                <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4">
                  <p className="text-sm font-semibold text-rose-800">Rows that were not imported</p>
                  <div className="mt-2 max-h-48 overflow-y-auto space-y-1.5">
                    {result.results.filter(r => r.status === 'failed').map(r => (
                      <p key={`${r.row}-${r.email}`} className="text-xs text-rose-700">
                        <span className="font-semibold">Row {r.row}{r.email ? ` (${r.email})` : ''}:</span> {r.error}
                      </p>
                    ))}
                  </div>
                  <p className="text-[11px] text-rose-500 mt-2">Fix these rows in your file and run the import again — already created/updated students will simply be updated.</p>
                </div>
              )}

              <div className="flex justify-end">
                <button type="button" onClick={close} className="btn-primary text-sm">Done</button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50/70 px-3.5 py-3 text-xs text-rose-700" role="alert">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="form-label" htmlFor="bulk-batch">Batch to import <span className="text-rose-400">*</span></label>
                  <input
                    id="bulk-batch"
                    type="text"
                    className={`form-input text-sm${batch.trim() && !parsedBatch ? ' !border-rose-300' : ''}`}
                    value={batch}
                    onChange={e => setBatch(e.target.value)}
                    placeholder="e.g. 2024-2028"
                    autoComplete="off"
                    aria-invalid={batch.trim() && !parsedBatch ? 'true' : undefined}
                  />
                  <p className={`text-[11px] mt-1.5 ${batch.trim() && !parsedBatch ? 'text-rose-600' : 'text-slate-400'}`}>
                    {batch.trim() && !parsedBatch
                      ? 'Enter the batch as from-to years, for example 2024-2028.'
                      : 'Type the batch range, for example 2024-2028. Applied to rows without a batch column.'}
                  </p>
                </div>
                <div>
                  <label className="form-label" htmlFor="bulk-branch">Default branch</label>
                  <select
                    id="bulk-branch"
                    className="form-select text-sm"
                    value={branch}
                    onChange={e => setBranch(e.target.value)}
                  >
                    {(branches.length > 1 || !branch) && <option value="">Use branch column</option>}
                    {branches.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1.5">Used when the dataset has no branch column.</p>
                </div>
                <div className="sm:col-span-2">
                  <label className="form-label" htmlFor="bulk-password">Dummy password for new accounts</label>
                  <div className="relative">
                    <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      id="bulk-password"
                      className="form-input !pl-10 text-sm font-mono"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      autoComplete="off"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Minimum 8 characters. New students can change it from Profile → Change Password or Forgot Password.
                    Existing students keep their current password.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Student dataset</p>
                    <p className="text-xs text-slate-400 mt-0.5">Upload a CSV file or paste rows copied from Excel.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={downloadTemplate} className="btn-ghost text-xs !px-3 !py-2">
                      <Download size={13} /> Template
                    </button>
                    <label className="btn-primary text-xs !px-3 !py-2 cursor-pointer">
                      <FileSpreadsheet size={13} /> Choose CSV
                      <input type="file" className="hidden" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={handleFile} />
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowHelp(s => !s)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-primary"
                >
                  <ChevronDown size={12} className={showHelp ? 'rotate-180 transition-transform' : 'transition-transform'} />
                  Expected columns
                </button>
                {showHelp && (
                  <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 rounded-xl px-3 py-2">
                    First row must be headers: <span className="font-mono">name, email, usn, phone, branch, batch</span>.
                    Only name and email are required. <span className="font-mono">phone</span> accepts mobile numbers.
                    <span className="font-mono"> branch</span> is optional when a default branch is selected.
                    <span className="font-mono"> batch</span> can be a year like <span className="font-mono">2028</span> or
                    <span className="font-mono"> 2024-2028</span>. Existing students are matched by email or USN and updated.
                  </p>
                )}

                {fileName && (
                  <p className="text-[11px] text-primary font-medium inline-flex items-center gap-1.5">
                    <FileSpreadsheet size={12} /> {fileName}
                  </p>
                )}

                <textarea
                  className="form-input text-xs font-mono resize-y"
                  rows={7}
                  value={rawText}
                  onChange={e => { setRawText(e.target.value); setFileName(''); setResult(null); setError('') }}
                  placeholder={`name,email,usn,phone,branch,batch\nAarav Sharma,aarav@example.com,1XX24CS001,+91 9876543210,CSE,2024-2028`}
                  spellCheck={false}
                />

                {parsed.error && (
                  <p className="text-xs text-rose-600 flex items-start gap-1.5"><AlertCircle size={13} className="mt-0.5 shrink-0" /> {parsed.error}</p>
                )}

                {parsed.rows.length > 0 && !parsed.error && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-slate-600 inline-flex items-center gap-1.5">
                        <Users size={13} className="text-slate-400" />
                        {parsed.rows.length} row{parsed.rows.length === 1 ? '' : 's'} detected
                      </p>
                      {tooMany ? (
                        <p className="text-xs text-rose-600">Maximum {MAX_ROWS} rows per import.</p>
                      ) : rowErrors.length ? (
                        <p className="text-xs text-rose-600">{rowErrors.length} issue{rowErrors.length === 1 ? '' : 's'} to fix</p>
                      ) : (
                        <p className="text-xs text-emerald-600 inline-flex items-center gap-1"><CheckCircle size={12} /> Ready to import</p>
                      )}
                    </div>

                    <div className="max-h-52 overflow-auto rounded-xl border border-slate-100">
                      <table className="w-full text-xs min-w-[620px]">
                        <thead className="bg-slate-50 text-slate-400 text-left sticky top-0">
                          <tr>
                            {['#', 'Name', 'Email', 'USN', 'Phone', 'Branch', 'Batch'].map(h => (
                              <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {parsed.rows.slice(0, 12).map(row => (
                            <tr key={row.rowNumber}>
                              <td className="px-3 py-2 text-slate-400">{row.rowNumber}</td>
                              <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{row.name || <span className="text-rose-500">Missing</span>}</td>
                              <td className="px-3 py-2 text-slate-500">{row.email || '—'}</td>
                              <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{row.usn || '—'}</td>
                              <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{row.phone || '—'}</td>
                              <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{row.branch || branch || '—'}</td>
                              <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                                {batchLabel(parseBatchPreview(row.batch || batch))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {parsed.rows.length > 12 && (
                      <p className="text-[11px] text-slate-400">Showing first 12 rows. All {parsed.rows.length} rows will be imported.</p>
                    )}

                    {rowErrors.length > 0 && (
                      <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 max-h-28 overflow-y-auto space-y-1">
                        {rowErrors.slice(0, 20).map((msg, i) => (
                          <p key={i} className="text-[11px] text-rose-700">{msg}</p>
                        ))}
                        {rowErrors.length > 20 && <p className="text-[11px] text-rose-500">…and {rowErrors.length - 20} more issues.</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                <button type="button" onClick={close} disabled={saving} className="btn-ghost flex-1 text-sm disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={!canSubmit} className="btn-primary flex-1 text-sm disabled:opacity-50">
                  {saving
                    ? <><Loader2 size={15} className="animate-spin" /> Importing {parsed.rows.length} students…</>
                    : <><UploadCloud size={15} /> Import {parsed.rows.length || ''} student{parsed.rows.length === 1 ? '' : 's'}</>}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
