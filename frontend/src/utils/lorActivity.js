export const ACTIVITY_LABELS = {
  submitted: 'Request submitted',
  changes_requested: 'Changes requested by you',
  approved: 'Approved by faculty',
  rejected: 'Rejected by faculty',
  withdrawn: 'Withdrawn by you',
  pdf_generated: 'LOR PDF generated',
  stamped_copy_uploaded: 'Stamped copy uploaded',
  admission_proof_uploaded: 'Admission proof uploaded',
}

// Approval and PDF generation can have the same timestamp.
const order = ['submitted', 'changes_requested', 'approved', 'pdf_generated', 'rejected', 'withdrawn', 'stamped_copy_uploaded', 'admission_proof_uploaded']

export function sortActivity(events) {
  return [...events].sort((a, b) => {
    const difference = new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
    return difference || order.indexOf(a.event_type) - order.indexOf(b.event_type)
  })
}
