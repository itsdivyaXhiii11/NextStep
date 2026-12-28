import test from 'node:test'
import assert from 'node:assert/strict'
import { requestListParams } from '../src/utils/requestSearch.js'

test('combines search with status and pagination', () => {
  const params = requestListParams({ page: 2, limit: 10, status: 'approved', search: ' University of Toronto ' })
  assert.equal(params.get('page'), '2')
  assert.equal(params.get('limit'), '10')
  assert.equal(params.get('status'), 'approved')
  assert.equal(params.get('search'), 'University of Toronto')
})

test('omits empty search and status', () => {
  const params = requestListParams({ page: 1, limit: 10, status: '', search: '  ' })
  assert.equal(params.has('search'), false)
  assert.equal(params.has('status'), false)
})

test('encodes special characters in search text', () => {
  const params = requestListParams({ page: 1, limit: 10, search: 'R&D' })
  assert.equal(new URLSearchParams(params.toString()).get('search'), 'R&D')
})
