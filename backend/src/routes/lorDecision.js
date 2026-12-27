// Faculty decision + letter draft routes (Member 3, tasks 2-5).
// Split out of routes/lor.js (task 1) and mounted on the same /api/lor path.

const router = require('express').Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const pdfService = require('../services/pdfService');
const emailService = require('../services/emailService');
const letterTemplates = require('../services/letterTemplates');
const { notify } = require('../services/notificationService');
const { uploadToStorage } = require('../utils/storage');
const { isDocumentTemplate } = require('../services/lorDocumentService');

const LOR_SELECT = `
  *,
  student:users!lor_requests_student_id_fkey(name, email, usn, branch, batch),
  faculty:users!lor_requests_faculty_id_fkey(name, email, designation, department, phone)
`;

// Faculty: load the editable letter draft for an assigned request.
// GET /api/lor/:id/draft?template=higher_studies
router.get('/:id/draft', authMiddleware, requireRole('faculty'), async (req, res) => {
  const sb = req.supabase;

  try {
    const { data: lor, error } = await sb
      .from('lor_requests')
      .select(LOR_SELECT)
      .eq('id', req.params.id)
      .single();

    if (error || !lor || lor.letter_template === 'placement_cell' || isDocumentTemplate(lor.letter_template)) return res.status(404).json({ error: 'LOR request not found' });
    if (lor.faculty_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only review requests assigned to you' });
    }

    const templates = letterTemplates.listTemplates();
    const requestedTemplate = req.query.template && letterTemplates.isValidTemplate(req.query.template)
      ? req.query.template
      : null;

    const template = requestedTemplate
      || (letterTemplates.isValidTemplate(lor.letter_template) ? lor.letter_template : null)
      || letterTemplates.pickTemplateForPurpose(lor.purpose);

    // A saved/edited letter is returned unless the client explicitly asks
    // for a fresh template (used by the dropdown and "Reset to template").
    const letter = (!requestedTemplate && lor.letter_body)
      ? lor.letter_body
      : letterTemplates.renderTemplate(template, {
          student: lor.student,
          faculty: lor.faculty,
          lor,
        });

    res.json({
      templates,
      template,
      letter,
      saved: Boolean(lor.letter_body) && !requestedTemplate,
      status: lor.status,
    });
  } catch (err) {
    req.logger.error('Draft load error', { err: err.message });
    res.status(500).json({ error: 'Failed to load letter draft' });
  }
});

// Faculty: approve or reject an assigned request (only while it is pending).
router.patch('/:id/decision', authMiddleware, requireRole('faculty'), async (req, res) => {
  const { decision, remarks, letter_body, letter_template } = req.body || {};
  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Invalid decision' });
  }

  const sb = req.supabase;

  try {
    const { data: existing, error: fetchError } = await sb
      .from('lor_requests')
      .select(LOR_SELECT)
      .eq('id', req.params.id)
      .single();

    if (fetchError || !existing || existing.letter_template === 'placement_cell' || isDocumentTemplate(existing.letter_template)) return res.status(404).json({ error: 'LOR request not found' });

    // Only the assigned faculty member may decide, and only once.
    if (existing.faculty_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the assigned faculty member can decide this request' });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({ error: `This request has already been ${existing.status}` });
    }

    const trimmedRemarks = String(remarks || '').trim();
    if (decision === 'rejected' && !trimmedRemarks) {
      return res.status(400).json({ error: 'Remarks are required when rejecting a request' });
    }

    const now = new Date().toISOString();
    const template = letterTemplates.isValidTemplate(letter_template)
      ? letter_template
      : (letterTemplates.isValidTemplate(existing.letter_template) ? existing.letter_template : null);
    const editedLetter = typeof letter_body === 'string' && letter_body.trim() ? letter_body : null;

    let pdfUrl = null;

    // Generate and upload the PDF BEFORE marking the request approved.
    // If either step fails the request stays pending (no PDF-less approval).
    if (decision === 'approved') {
      try {
        const pdfBuffer = await pdfService.generateLOR({
          ...existing,
          status: 'approved',
          approved_at: now,
          faculty_remarks: trimmedRemarks || null,
          letter_body: editedLetter || existing.letter_body || null,
          letter_template: template,
        });

        pdfUrl = await uploadToStorage(sb, {
          folder: `lors/${existing.id}`,
          buffer: pdfBuffer,
          originalName: `lor_${String(existing.id).slice(0, 8)}.pdf`,
          contentType: 'application/pdf',
        });
      } catch (pdfErr) {
        req.logger.error('PDF generation/upload failed', { err: pdfErr.message });
        return res.status(502).json({
          error: 'Could not generate or upload the LOR PDF. The request is still pending — please try again.',
        });
      }
    }

    const updatePayload = {
      status: decision,
      faculty_remarks: trimmedRemarks || null,
      decision_at: now,
    };
    if (decision === 'approved') {
      updatePayload.approved_at = now;
      updatePayload.pdf_url = pdfUrl;
      updatePayload.letter_body = editedLetter || existing.letter_body || null;
      updatePayload.letter_template = template;
    }

    const { data: saved, error: updateError } = await sb
      .from('lor_requests')
      .update(updatePayload)
      .eq('id', existing.id)
      .eq('status', 'pending')
      .select(LOR_SELECT)
      .single();

    if (updateError || !saved) {
      req.logger.error('Decision update error', { err: updateError?.message });
      return res.status(500).json({ error: 'Failed to save the decision. Please try again.' });
    }

    const student = saved.student || existing.student;

    if (decision === 'approved') {
      await notify(sb, {
        userId: saved.student_id,
        title: 'LOR Approved',
        message: `Your LOR request for ${saved.institution_name || saved.purpose} has been approved. You can download the PDF now.`,
        type: 'lor',
        lorId: saved.id,
      });
      if (student?.email) {
        emailService.sendLORApproved(student.email, student.name, saved, saved.pdf_url);
      }
    } else {
      await notify(sb, {
        userId: saved.student_id,
        title: 'LOR Request Update',
        message: `Your LOR request for ${saved.institution_name || saved.purpose} was not approved.${trimmedRemarks ? ` Remarks: ${trimmedRemarks}` : ''}`,
        type: 'lor',
        lorId: saved.id,
      });
      if (student?.email) {
        emailService.sendLORRejected(student.email, student.name, saved, trimmedRemarks);
      }
    }

    res.json({ message: `LOR ${decision} successfully`, lor: saved });
  } catch (err) {
    req.logger.error('Decision error', { err: err.message });
    res.status(500).json({ error: 'Failed to process decision' });
  }
});

module.exports = router;
