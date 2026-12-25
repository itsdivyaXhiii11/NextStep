const { Resend } = require('resend');

let resend = null;
function getResend() {
  if (!resend && process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 'skip_for_now') {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

const FROM = process.env.RESEND_FROM || 'GSSS NextStep <noreply@nextstep.gsss.edu>';
const COLLEGE = 'GSSS Institute of Engineering & Technology for Women, Mysuru';

// Escape every piece of user-supplied text before it goes into an email.
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="background:#2563EB;color:#ffffff;padding:18px 24px;">
        <div style="font-size:17px;font-weight:700;">GSSS NextStep</div>
        <div style="font-size:12px;opacity:.85;margin-top:2px;">${escapeHtml(COLLEGE)}</div>
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.6;">
        <h2 style="margin:0 0 14px;font-size:18px;color:#111827;">${escapeHtml(title)}</h2>
        ${bodyHtml}
      </div>
      <div style="padding:14px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;">
        This is an automated message from GSSS NextStep. Please do not reply to this email.
      </div>
    </div>
  </body>
</html>`;
}

async function send(to, subject, html) {
  const r = getResend();
  if (!r) {
    console.log(`[EMAIL SKIPPED] To: ${to} | Subject: ${subject}`);
    return;
  }
  try {
    await r.emails.send({ from: FROM, to, subject, html });
  } catch (err) {
    console.error('Email send error:', err.message);
  }
}

async function sendLORRequest(facultyEmail, facultyName, student, lor) {
  if (!facultyEmail) return;
  const body = `
    <p>Dear ${escapeHtml(facultyName)},</p>
    <p><b>${escapeHtml(student?.name)}</b> (USN: ${escapeHtml(student?.usn || '—')}, Branch: ${escapeHtml(student?.branch || '—')}) has submitted a Letter of Recommendation request.</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;">
      <tr><td style="padding:6px 0;color:#6b7280;width:120px;">Purpose</td><td style="padding:6px 0;"><b>${escapeHtml(lor?.purpose || '—')}</b></td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Institution</td><td style="padding:6px 0;">${escapeHtml(lor?.institution_name || 'Not specified')}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Program</td><td style="padding:6px 0;">${escapeHtml(lor?.program_name || 'Not specified')}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Deadline</td><td style="padding:6px 0;">${lor?.deadline ? escapeHtml(new Date(lor.deadline).toLocaleDateString('en-IN')) : 'Not specified'}</td></tr>
    </table>
    <p>Please log in to GSSS NextStep to review and respond.</p>`;
  await send(facultyEmail, `New LOR Request from ${student?.name || 'a student'}`, layout('New LOR Request', body));
}

async function sendLORApproved(studentEmail, studentName, lor, pdfUrl) {
  if (!studentEmail) return;
  const target = lor?.institution_name || lor?.purpose || 'your application';
  const body = `
    <p>Dear ${escapeHtml(studentName)},</p>
    <p>Great news! Your Letter of Recommendation for <b>${escapeHtml(target)}</b> has been <b>approved</b>.</p>
    ${pdfUrl ? `<p style="margin:18px 0;"><a href="${escapeHtml(pdfUrl)}" style="background:#2563EB;color:#ffffff;padding:10px 20px;text-decoration:none;border-radius:6px;display:inline-block;">Download Your LOR</a></p>` : ''}
    <p>Best wishes for your journey ahead!</p>
    <p>— GSSS NextStep</p>`;
  await send(studentEmail, 'Your LOR has been approved', layout('LOR Approved', body));
}

async function sendLORRejected(studentEmail, studentName, lor, remarks) {
  if (!studentEmail) return;
  const target = lor?.institution_name || lor?.purpose || 'your application';
  const body = `
    <p>Dear ${escapeHtml(studentName)},</p>
    <p>Your LOR request for <b>${escapeHtml(target)}</b> could not be approved at this time.</p>
    ${remarks ? `<div style="background:#fef2f2;border-left:3px solid #ef4444;padding:10px 14px;margin:14px 0;"><b>Remarks:</b> ${escapeHtml(remarks)}</div>` : ''}
    <p>Please contact your faculty for further guidance.</p>
    <p>— GSSS NextStep</p>`;
  await send(studentEmail, 'Update on Your LOR Request', layout('LOR Request Update', body));
}

// Sent when a student withdraws a pending request.
async function sendLORWithdrawn(facultyEmail, facultyName, student, lor) {
  if (!facultyEmail) return;
  const body = `
    <p>Dear ${escapeHtml(facultyName)},</p>
    <p><b>${escapeHtml(student?.name || 'A student')}</b>${student?.usn ? ` (USN: ${escapeHtml(student.usn)})` : ''} has withdrawn their LOR request for <b>${escapeHtml(lor?.institution_name || lor?.purpose || 'their application')}</b>.</p>
    <p>No action is needed from you for this request.</p>
    <p>— GSSS NextStep</p>`;
  await send(facultyEmail, `LOR request withdrawn by ${student?.name || 'a student'}`, layout('LOR Request Withdrawn', body));
}

// Sent by the reminder cron job to faculty with pending requests older than 3 days.
async function sendLORReminder(facultyEmail, facultyName, lor, student) {
  if (!facultyEmail) return;
  const body = `
    <p>Dear ${escapeHtml(facultyName)},</p>
    <p>This is a friendly reminder that you have a pending LOR request from <b>${escapeHtml(student?.name || 'a student')}</b>${student?.usn ? ` (USN: ${escapeHtml(student.usn)})` : ''}.</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;">
      <tr><td style="padding:6px 0;color:#6b7280;width:120px;">Purpose</td><td style="padding:6px 0;"><b>${escapeHtml(lor?.purpose || '—')}</b></td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Institution</td><td style="padding:6px 0;">${escapeHtml(lor?.institution_name || 'Not specified')}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Deadline</td><td style="padding:6px 0;">${lor?.deadline ? escapeHtml(new Date(lor.deadline).toLocaleDateString('en-IN')) : 'Not specified'}</td></tr>
    </table>
    <p>Please log in to GSSS NextStep to review and respond at the earliest.</p>
    <p>— GSSS NextStep</p>`;
  await send(facultyEmail, `Reminder: pending LOR request from ${student?.name || 'a student'}`, layout('Reminder: Pending LOR Request', body));
}

// Sent when a student asks for edits to an already-approved letter.
async function sendLORChangeRequest(facultyEmail, facultyName, student, lor, note) {
  if (!facultyEmail) return;
  const target = lor?.institution_name || lor?.purpose || 'their application';
  const body = `
    <p>Dear ${escapeHtml(facultyName)},</p>
    <p><b>${escapeHtml(student?.name || 'A student')}</b>${student?.usn ? ` (USN: ${escapeHtml(student.usn)})` : ''} has requested a change to their approved LOR for <b>${escapeHtml(target)}</b>.</p>
    <div style="background:#eff6ff;border-left:3px solid #2563EB;padding:10px 14px;margin:14px 0;"><b>Requested change:</b> ${escapeHtml(note)}</div>
    <p>The request is back in your pending queue. Please edit the letter text and approve it again to generate the updated PDF.</p>
    <p>— GSSS NextStep</p>`;
  await send(facultyEmail, `Change requested for ${student?.name || 'a student'}'s LOR`, layout('LOR Change Requested', body));
}

// Account approval / rejection (used by Member 1's admin approval endpoints).
async function sendAccountApproved(email, name) {
  if (!email) return;
  const body = `
    <p>Dear ${escapeHtml(name)},</p>
    <p>Your GSSS NextStep account has been <b>approved</b>. You can now sign in and start using the portal.</p>
    <p>— GSSS NextStep</p>`;
  await send(email, 'Your GSSS NextStep account has been approved', layout('Account Approved', body));
}

async function sendAccountRejected(email, name, reason) {
  if (!email) return;
  const body = `
    <p>Dear ${escapeHtml(name)},</p>
    <p>Your GSSS NextStep account request could not be approved at this time.</p>
    ${reason ? `<div style="background:#fef2f2;border-left:3px solid #ef4444;padding:10px 14px;margin:14px 0;"><b>Reason:</b> ${escapeHtml(reason)}</div>` : ''}
    <p>Please contact the placement department for further help.</p>
    <p>— GSSS NextStep</p>`;
  await send(email, 'Update on your GSSS NextStep account request', layout('Account Request Update', body));
}

// Generic wrapper so admin routes can call one function with a decision string.
async function sendAccountDecision(email, name, decision, remarks) {
  if (decision === 'approved') return sendAccountApproved(email, name);
  return sendAccountRejected(email, name, remarks);
}

module.exports = {
  escapeHtml,
  sendLORRequest,
  sendLORApproved,
  sendLORRejected,
  sendLORWithdrawn,
  sendLORReminder,
  sendLORChangeRequest,
  sendAccountApproved,
  sendAccountRejected,
  sendAccountDecision,
};
