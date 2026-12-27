import api from './api'
import toast from 'react-hot-toast'

function safePart(value, fallback = '') {
  return String(value || '')
    .replace(/[^a-zA-Z0-9\s._-]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || fallback
}

export function documentFileName(request, kind) {
  const doc = request?.documents?.[kind] || {}
  const student = request?.student || {}
  const label = kind === 'hard_copy' ? 'Stamped-LOR' : safePart(doc.document_type, 'Admission-Document')
  return [
    label,
    safePart(student.name, 'Student'),
    safePart(student.usn),
  ].filter(Boolean).join('-') + '.pdf'
}

// Download a submitted post-approval document (stamped LOR / admission proof)
// as a PDF with a readable, student-named filename.
export async function downloadSubmittedDocument(request, kind) {
  if (!request?.id) return
  try {
    const res = await api.get(`/lor/${request.id}/documents/${kind}/file`, {
      params: { download: 1 },
      responseType: 'blob',
    })
    const blob = new Blob([res.data], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = documentFileName(request, kind)
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (err) {
    toast.error(err.response?.data?.error || 'Could not download the document. Please try again.')
  }
}
