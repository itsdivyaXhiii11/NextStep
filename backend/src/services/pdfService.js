const PDFDocument = require('pdfkit');

const COLLEGE_NAME = 'GSSS Institute of Engineering & Technology for Women';
// Confirmed address can be overridden through the COLLEGE_ADDRESS env var.
// The old hardcoded pincode (570009) was incorrect.
const COLLEGE_ADDRESS = process.env.COLLEGE_ADDRESS || 'KRS Road, Metagalli, Mysuru, Karnataka 570016';
const MARGIN = 64;

function formatDate(value) {
  try {
    return new Date(value || Date.now()).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  } catch {
    return '';
  }
}

function buildDefaultBody(lorData) {
  const { student, faculty, purpose, institution_name, program_name, additional_info } = lorData;
  const sName = student?.name || 'the student';
  const sFirst = sName.split(' ')[0];
  const fName = faculty?.name || 'Faculty Member';
  const fDesignation = faculty?.designation || 'Faculty Member';
  const fDept = faculty?.department || 'Engineering';

  return `Dear Sir/Madam,

It is with great pleasure and confidence that I, ${fName}, ${fDesignation}, Department of ${fDept}, GSSS Institute of Engineering & Technology for Women, Mysuru, recommend ${sName}${student?.usn ? ` (USN: ${student.usn})` : ''} for ${purpose || 'higher studies / placement opportunities'}.

During my interaction with ${sFirst}, I have had the opportunity to observe their academic capabilities and personal qualities closely. They have consistently demonstrated sincerity, dedication, and an ability to grasp complex concepts with remarkable ease.${additional_info ? `\n\n${additional_info}` : ''}

I am confident that ${sFirst} has the intellectual ability, work ethic, and personal qualities necessary to excel in their chosen field. I recommend them without reservation for ${program_name ? `the ${program_name} program${institution_name ? ` at ${institution_name}` : ''}` : 'the opportunity they have applied for'}.

Please feel free to contact me if you require any further information.`;
}

function generateLOR(lorData) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 56, bottom: 64, left: MARGIN, right: MARGIN },
        bufferPages: true,
      });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const { student, faculty, institution_name, program_name } = lorData;
      const date = formatDate(lorData.approved_at || lorData.decision_at);
      const year = new Date(lorData.approved_at || lorData.decision_at || Date.now()).getFullYear();
      const refNo = `GSSS/NEXTSTEP/LOR/${year}/${String(lorData.id || '').slice(0, 8).toUpperCase() || '00000000'}`;
      const contentWidth = doc.page.width - MARGIN * 2;

      // ── Letterhead ─────────────────────────────────────────────
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#111827')
        .text(COLLEGE_NAME, MARGIN, doc.y, { align: 'center', width: contentWidth });
      doc.font('Helvetica').fontSize(9.5).fillColor('#4b5563')
        .text(COLLEGE_ADDRESS, MARGIN, doc.y + 3, { align: 'center', width: contentWidth });
      doc.moveDown(0.5);
      const ruleY = doc.y + 4;
      doc.moveTo(MARGIN, ruleY).lineTo(MARGIN + contentWidth, ruleY)
        .lineWidth(1.2).strokeColor('#2563EB').stroke();
      doc.y = ruleY + 14;

      // ── Reference number & date ────────────────────────────────
      const metaY = doc.y;
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      doc.text(`Ref: ${refNo}`, MARGIN, metaY, { width: contentWidth / 2 });
      doc.text(`Date: ${date}`, MARGIN + contentWidth / 2, metaY, { width: contentWidth / 2, align: 'right' });
      doc.y = metaY + 22;

      // ── Subject ────────────────────────────────────────────────
      const subjectParts = [`Subject: Letter of Recommendation for ${student?.name || 'the student'}`];
      if (program_name) subjectParts.push(`for ${program_name}`);
      if (institution_name) subjectParts.push(`at ${institution_name}`);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827')
        .text(subjectParts.join(' '), MARGIN, doc.y, { width: contentWidth });
      doc.moveDown(0.9);

      // ── Letter body (edited text wins over generated default) ──
      const bodyText = (typeof lorData.letter_body === 'string' && lorData.letter_body.trim())
        ? lorData.letter_body.trim()
        : buildDefaultBody(lorData);

      doc.font('Helvetica').fontSize(11).fillColor('#111827')
        .text(bodyText, MARGIN, doc.y, {
          width: contentWidth,
          align: 'justify',
          lineGap: 4,
          paragraphGap: 6,
        });

      // ── Signature block ────────────────────────────────────────
      doc.moveDown(1.6);
      if (doc.y > doc.page.height - doc.page.margins.bottom - 140) doc.addPage();
      doc.font('Helvetica').fontSize(11).fillColor('#111827')
        .text('Yours sincerely,', MARGIN, doc.y, { width: contentWidth });
      doc.moveDown(2);
      doc.font('Helvetica-Bold').fontSize(11).text(faculty?.name || 'Faculty Member', MARGIN, doc.y, { width: contentWidth });
      doc.font('Helvetica').fontSize(10.5).fillColor('#374151');
      if (faculty?.designation) doc.text(faculty.designation, MARGIN, doc.y, { width: contentWidth });
      if (faculty?.department) doc.text(`Department of ${faculty.department}`, MARGIN, doc.y, { width: contentWidth });
      doc.text(COLLEGE_NAME, MARGIN, doc.y, { width: contentWidth });
      doc.text(COLLEGE_ADDRESS, MARGIN, doc.y, { width: contentWidth });

      // ── Footer on EVERY page (including multi-page letters) ────
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const oldBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        const footerY = doc.page.height - 38;
        doc.moveTo(MARGIN, footerY - 8).lineTo(doc.page.width - MARGIN, footerY - 8)
          .lineWidth(0.5).strokeColor('#d1d5db').stroke();
        doc.font('Helvetica').fontSize(8).fillColor('#6b7280')
          .text(
            `Generated by GSSS NextStep  |  Ref: ${refNo}  |  Page ${i - range.start + 1} of ${range.count}`,
            MARGIN, footerY, { width: contentWidth, align: 'center' }
          );
        doc.page.margins.bottom = oldBottom;
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateLOR, buildDefaultBody, COLLEGE_NAME, COLLEGE_ADDRESS };
