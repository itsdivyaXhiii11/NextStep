const path = require('path');
const PDFDocument = require('pdfkit');

const COLLEGE_NAME = 'GSSS Institute of Engineering & Technology for Women';
const COLLEGE_ADDRESS = process.env.COLLEGE_ADDRESS || 'KRS Road, Metagalli, Mysuru, Karnataka 570016';

// Official college letterhead (with "To Whom It May Concern" title), cropped
// from the supplied LOR sample and rendered at print resolution.
const LETTERHEAD_PATH = path.join(__dirname, '..', 'assets', 'gsss-letterhead.jpg');

const PAGE_MARGIN_X = 54;
const PAGE_MARGIN_BOTTOM = 58;
const HEADER_X = 20;
const HEADER_Y = 20;
const HEADER_WIDTH = 555;
const BODY_TOP = 195;

function formatDate(value) {
  try {
    return new Date(value || Date.now()).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  } catch {
    return '';
  }
}

function cleanAdditionalInfo(value) {
  return String(value || '')
    .replace(/\n\n\[Change requested\][\s\S]*$/i, '')
    .trim();
}

function removeSalutation(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(
      /^\s*(?:dear\s+(?:sir|madam|sir\s*\/\s*madam|sir\s+or\s+madam)[^,\n]*,?\s*|to\s+whom\s+it\s+may\s+concern[^\n]*(?:\n|$))/i,
      ''
    )
    .trim();
}

function buildDefaultBody(lorData) {
  const { student, faculty, purpose, institution_name, program_name, additional_info } = lorData;
  const sName = student?.name || 'the student';
  const sFirst = sName.split(' ')[0];
  const fName = faculty?.name || 'Faculty Member';
  const fDesignation = faculty?.designation || 'Faculty Member';
  const fDept = faculty?.department || 'Engineering';
  const additional = cleanAdditionalInfo(additional_info);

  return `It is with great pleasure and confidence that I, ${fName}, ${fDesignation}, Department of ${fDept}, GSSS Institute of Engineering & Technology for Women, Mysuru, recommend ${sName}${student?.usn ? ` (USN: ${student.usn})` : ''} for ${purpose || 'higher studies / placement opportunities'}.

During my interaction with ${sFirst}, I have had the opportunity to observe their academic capabilities and personal qualities closely. They have consistently demonstrated sincerity, dedication, and an ability to grasp complex concepts with remarkable ease.${additional ? `\n\n${additional}` : ''}

I am confident that ${sFirst} has the intellectual ability, work ethic, and personal qualities necessary to excel in their chosen field. I recommend them without reservation for ${program_name ? `the ${program_name} program${institution_name ? ` at ${institution_name}` : ''}` : 'the opportunity they have applied for'}.

Please feel free to contact me if you require any further information.`;
}

function generateLOR(lorData) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: {
          top: BODY_TOP,
          bottom: PAGE_MARGIN_BOTTOM,
          left: PAGE_MARGIN_X,
          right: PAGE_MARGIN_X,
        },
        bufferPages: true,
      });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const { student, faculty } = lorData;
      const contentWidth = doc.page.width - PAGE_MARGIN_X * 2;

      // The letterhead image already contains "To Whom It May Concern",
      // so any old salutation in saved drafts is removed before printing.
      const rawBody = (typeof lorData.letter_body === 'string' && lorData.letter_body.trim())
        ? lorData.letter_body
        : buildDefaultBody(lorData);
      const bodyText = (removeSalutation(rawBody) || buildDefaultBody(lorData))
        .replace(/\r\n/g, '\n')
        .replace(/\n{2,}/g, '\n');

      // ── Letter body ────────────────────────────────────────────
      doc.font('Times-Roman').fontSize(11.5).fillColor('#111111')
        .text(bodyText, PAGE_MARGIN_X, BODY_TOP, {
          width: contentWidth,
          align: 'justify',
          lineGap: 4.5,
          paragraphGap: 7,
        });

      // ── Signature block ────────────────────────────────────────
      const contact = [faculty?.phone, faculty?.email].filter(Boolean).join(', ');
      if (doc.y > doc.page.height - doc.page.margins.bottom - 145) {
        doc.addPage();
      }

      doc.moveDown(1.2);
      doc.font('Times-Roman').fontSize(11.5).fillColor('#111111')
        .text('Yours sincerely,', PAGE_MARGIN_X, doc.y, { width: contentWidth });
      doc.moveDown(1.5);
      doc.font('Times-Bold').fontSize(11.5)
        .text(faculty?.name || 'Faculty Member', PAGE_MARGIN_X, doc.y, { width: contentWidth });
      doc.font('Times-Roman').fontSize(11).fillColor('#111111');
      if (faculty?.designation) doc.text(faculty.designation, PAGE_MARGIN_X, doc.y, { width: contentWidth });
      if (faculty?.department) doc.text(`Department of ${faculty.department}`, PAGE_MARGIN_X, doc.y, { width: contentWidth });
      doc.text(COLLEGE_NAME, PAGE_MARGIN_X, doc.y, { width: contentWidth });
      doc.text(COLLEGE_ADDRESS, PAGE_MARGIN_X, doc.y, { width: contentWidth });
      if (contact) doc.text(`Contact: ${contact}`, PAGE_MARGIN_X, doc.y, { width: contentWidth });

      // ── Official letterhead on every page ──────────────────────
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.save();
        doc.image(LETTERHEAD_PATH, HEADER_X, HEADER_Y, { width: HEADER_WIDTH });
        doc.restore();
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateLOR,
  buildDefaultBody,
  cleanAdditionalInfo,
  removeSalutation,
  formatDate,
  COLLEGE_NAME,
  COLLEGE_ADDRESS,
};
