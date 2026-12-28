import test from 'node:test'
import assert from 'node:assert/strict'
import { daysUntilDeadline, deadlineReminders, deadlineLabel } from '../src/utils/deadlineReminders.js'

const now = new Date(2027, 2, 15, 23, 30)

test('compares local calendar days and rejects invalid dates', () => {
  assert.equal(daysUntilDeadline('2027-03-15', now), 0)
  assert.equal(daysUntilDeadline('2027-03-16', now), 1)
  assert.equal(daysUntilDeadline('2027-03-14', now), -1)
  assert.equal(daysUntilDeadline('2027-02-30', now), null)
  assert.equal(daysUntilDeadline(null, now), null)
  assert.equal(daysUntilDeadline('not a date', now), null)
})

test('shows pending deadlines within seven days and overdue, most urgent first', () => {
  const reminders = deadlineReminders([
    { id: 'later', status: 'pending', deadline: '2027-03-23' },
    { id: 'week', status: 'pending', deadline: '2027-03-22' },
    { id: 'approved', status: 'approved', deadline: '2027-03-15' },
    { id: 'late', status: 'pending', deadline: '2027-03-14' },
    { id: 'today', status: 'pending', deadline: '2027-03-15' },
    { id: 'none', status: 'pending', deadline: null },
  ], now)
  assert.deepEqual(reminders.map(r => r.id), ['late', 'today', 'week'])
  assert.equal(deadlineLabel(reminders[0].daysLeft), 'Overdue by 1 day')
  assert.equal(deadlineLabel(0), 'Due today')
  assert.equal(deadlineLabel(1), 'Due tomorrow')
})
