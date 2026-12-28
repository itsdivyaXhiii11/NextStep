const { createGmailTransport } = require('./gmailTransport');
const gmail = createGmailTransport();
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

// Serialize sends within this process to avoid bursts.
let queue = Promise.resolve();

async function deliver(to, subject, html) {
  if (!gmail.configured()) {
    console.warn('[EMAIL SKIPPED] Gmail API is not configured');
    return false;
  }
  try {
    await gmail.send(to, subject, html);
    return true;
  } catch (err) {
    console.error(`[EMAIL FAILED] ${err.message}`);
    return false;
  }
}

function send(to, subject, html) {
  const result = queue.then(() => deliver(to, subject, html));
  queue = result.catch(() => false);
  return result;
}

const APP_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

function button(path, label) {
  return `<p style="margin:18px 0;"><a href="${escapeHtml(APP_URL + path)}" style="background:#2563EB;color:#ffffff;padding:10px 20px;text-decoration:none;border-radius:6px;display:inline-block;">${escapeHtml(label)}</a></p>`;
}

function requestPath(role, lor) {
  return lor?.id ? `/${role}/requests?id=${encodeURIComponent(lor.id)}` : `/${role}/requests`;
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
    ${button(requestPath('faculty', lor), 'Review request')}`;
  return send(facultyEmail, `New LOR Request from ${student?.name || 'a student'}`, layout('New LOR Request', body));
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
  return send(studentEmail, 'Your LOR has been approved', layout('LOR Approved', body));
}

async function sendLORRejected(studentEmail, studentName, lor, remarks) {
  if (!studentEmail) return;
  const target = lor?.institution_name || lor?.purpose || 'your application';
  const body = `
    <p>Dear ${escapeHtml(studentName)},</p>
    <p>Your LOR request for <b>${escapeHtml(target)}</b> could not be approved at this time.</p>
    ${remarks ? `<div style="background:#fef2f2;border-left:3px solid #ef4444;padding:10px 14px;margin:14px 0;"><b>Remarks:</b> ${escapeHtml(remarks).replace(/\r?\n/g, '<br>')}</div>` : ''}
    <p>Please contact your faculty for further guidance.</p>
    ${button(requestPath('student', lor), 'View request')}
    <p>— GSSS NextStep</p>`;
  return send(studentEmail, 'Update on Your LOR Request', layout('LOR Request Update', body));
}

// Sent when a student withdraws a pending request.
async function sendLORWithdrawn(facultyEmail, facultyName, student, lor) {
  if (!facultyEmail) return;
  const body = `
    <p>Dear ${escapeHtml(facultyName)},</p>
    <p><b>${escapeHtml(student?.name || 'A student')}</b>${student?.usn ? ` (USN: ${escapeHtml(student.usn)})` : ''} has withdrawn their LOR request for <b>${escapeHtml(lor?.institution_name || lor?.purpose || 'their application')}</b>.</p>
    <p>No action is needed from you for this request.</p>
    <p>— GSSS NextStep</p>`;
  return send(facultyEmail, `LOR request withdrawn by ${student?.name || 'a student'}`, layout('LOR Request Withdrawn', body));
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
    ${button(requestPath('faculty', lor), 'Review request')}
    <p>— GSSS NextStep</p>`;
  return send(facultyEmail, `Reminder: pending LOR request from ${student?.name || 'a student'}`, layout('Reminder: Pending LOR Request', body));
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
    ${button(requestPath('faculty', lor), 'Edit letter')}
    <p>— GSSS NextStep</p>`;
  return send(facultyEmail, `Change requested for ${student?.name || 'a student'}'s LOR`, layout('LOR Change Requested', body));
}

// Post-approval document submitted (stamped LOR hard copy / admission proof).
async function sendDocumentUploaded(toEmail, toName, { title, message, lor, document, role }) {
  if (!toEmail) return;
  const student = lor?.student || {};
  const linkRole = role === 'student' ? 'student' : role === 'faculty' ? 'faculty' : 'coordinator';
  const body = `
    <p>Dear ${escapeHtml(toName || 'there')},</p>
    <p>${escapeHtml(message || title || 'A document was submitted.')}</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;">
      <tr><td style="padding:6px 0;color:#6b7280;width:130px;">Student</td><td style="padding:6px 0;"><b>${escapeHtml(student?.name || '—')}</b>${student?.usn ? ` (${escapeHtml(student.usn)})` : ''}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Document</td><td style="padding:6px 0;">${escapeHtml(document?.document_type || 'Document')}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">LOR purpose</td><td style="padding:6px 0;">${escapeHtml(lor?.institution_name || lor?.purpose || '—')}</td></tr>
    </table>
    ${button(requestPath(linkRole, lor), 'Open in NextStep')}`;
  return send(toEmail, title || 'LOR document submitted', layout('LOR Document Submitted', body));
}

async function sendOfferSubmitted(email, name, student, offer) {
  if (!email) return;
  const body = `
    <p>Dear ${escapeHtml(name || 'Coordinator')},</p>
    <p><b>${escapeHtml(student?.name || 'A student')}</b> submitted a
      ${escapeHtml(String(offer.category || 'offer').toLowerCase())} offer.</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;">
      <tr><td>Company</td><td><b>${escapeHtml(offer.company)}</b></td></tr>
      <tr><td>Role</td><td>${escapeHtml(offer.role)}</td></tr>
    </table>
    ${button('/coordinator/placements', 'Review offer')}`;
  return send(email, 'New placement or internship offer', layout('Offer Awaiting Review', body));
}

// Account approval / rejection (used by Member 1's admin approval endpoints).
async function sendAccountApproved(email, name) {
  if (!email) return;
  const body = `
    <p>Dear ${escapeHtml(name)},</p>
    <p>Your GSSS NextStep account has been <b>approved</b>. You can now sign in and start using the portal.</p>
    ${button('/login', 'Sign in')}
    <p>— GSSS NextStep</p>`;
  return send(email, 'Your GSSS NextStep account has been approved', layout('Account Approved', body));
}

async function sendAccountRejected(email, name, reason) {
  if (!email) return;
  const body = `
    <p>Dear ${escapeHtml(name)},</p>
    <p>Your GSSS NextStep account request could not be approved at this time.</p>
    ${reason ? `<div style="background:#fef2f2;border-left:3px solid #ef4444;padding:10px 14px;margin:14px 0;"><b>Reason:</b> ${escapeHtml(reason)}</div>` : ''}
    <p>Please contact the placement department for further help.</p>
    <p>— GSSS NextStep</p>`;
  return send(email, 'Update on your GSSS NextStep account request', layout('Account Request Update', body));
}

// Generic wrapper so admin routes can call one function with a decision string.
async function sendAccountDecision(email, name, decision, remarks) {
  if (decision === 'approved') return sendAccountApproved(email, name);
  return sendAccountRejected(email, name, remarks);
}

const safe = fn => (...args) => fn(...args).catch(err => {
  console.error('[EMAIL FAILED]', err.message);
  return false;
});

module.exports = {
  escapeHtml,
  sendLORRequest: safe(sendLORRequest),
  sendLORApproved: safe(sendLORApproved),
  sendLORRejected: safe(sendLORRejected),
  sendLORWithdrawn: safe(sendLORWithdrawn),
  sendLORReminder: safe(sendLORReminder),
  sendLORChangeRequest: safe(sendLORChangeRequest),
  sendDocumentUploaded: safe(sendDocumentUploaded),
  sendOfferSubmitted: safe(sendOfferSubmitted),
  sendAccountApproved: safe(sendAccountApproved),
  sendAccountRejected: safe(sendAccountRejected),
  sendAccountDecision: safe(sendAccountDecision),
};
