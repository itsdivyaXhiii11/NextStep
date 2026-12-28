import test from 'node:test'
import assert from 'node:assert/strict'
import { ACTIVITY_LABELS, sortActivity } from '../src/utils/lorActivity.js'

test('orders repeated review cycles without removing events', () => {
  const events = [
    { event_type: 'approved', occurred_at: '2026-12-31T10:00:00Z' },
    { event_type: 'submitted', occurred_at: '2026-12-28T10:00:00Z' },
    { event_type: 'changes_requested', occurred_at: '2026-12-30T10:00:00Z' },
    { event_type: 'approved', occurred_at: '2026-12-29T10:00:00Z' },
  ]
  assert.deepEqual(sortActivity(events).map(e => e.event_type), ['submitted', 'approved', 'changes_requested', 'approved'])
  assert.equal(events[0].event_type, 'approved')
})

test('places PDF generation after approval at the same timestamp', () => {
  const occurred_at = '2026-12-31T10:00:00Z'
  assert.deepEqual(sortActivity([
    { event_type: 'pdf_generated', occurred_at }, { event_type: 'approved', occurred_at },
  ]).map(e => e.event_type), ['approved', 'pdf_generated'])
  assert.ok(ACTIVITY_LABELS.changes_requested)
})
