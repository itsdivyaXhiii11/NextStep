export function requestListParams({ page, limit, status, search }) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) params.set('status', status)
  const term = String(search || '').trim()
  if (term) params.set('search', term)
  return params
}
