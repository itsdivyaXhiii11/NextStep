// Letter templates used by the faculty letter editor and PDF generator (Member 3).

const TEMPLATES = [
  {
    id: 'higher_studies',
    name: 'Higher Studies',
    description: 'For university admissions, masters, research and scholarship applications.',
  },
  {
    id: 'job_internship',
    name: 'Job / Internship',
    description: 'For placement, full-time job and internship applications.',
  },
  {
    id: 'general',
    name: 'General Purpose',
    description: 'A balanced recommendation for any other opportunity.',
  },
];

const VALID_IDS = TEMPLATES.map(t => t.id);

function firstWord(name) {
  return String(name || 'the student').trim().split(/\s+/)[0] || 'the student';
}

function safe(value, fallback = '') {
  const v = value === null || value === undefined ? '' : String(value).trim();
  return v || fallback;
}

function listTemplates() {
  return TEMPLATES.map(t => ({ ...t }));
}

function isValidTemplate(id) {
  return VALID_IDS.includes(id);
}

function pickTemplateForPurpose(purpose) {
  const p = String(purpose || '').toLowerCase();
  if (p.includes('higher studies') || p.includes('research') || p.includes('scholarship')) return 'higher_studies';
  if (p.includes('job') || p.includes('placement') || p.includes('internship')) return 'job_internship';
  return 'general';
}

function renderTemplate(templateId, { student, faculty, lor }) {
  const id = isValidTemplate(templateId) ? templateId : 'general';
  const sName = safe(student?.name, 'the student');
  const sFirst = firstWord(student?.name);
  const usn = safe(student?.usn);
  const branch = safe(student?.branch);
  const batch = safe(student?.batch);
  const fName = safe(faculty?.name, 'Faculty Member');
  const designation = safe(faculty?.designation, 'Faculty Member');
  const department = safe(faculty?.department);
  const institution = safe(lor?.institution_name);
  const program = safe(lor?.program_name);
  const purpose = safe(lor?.purpose, 'the opportunity');
  const additional = safe(String(lor?.additional_info || '').replace(/\n\n\[Change requested\][\s\S]*$/i, ''));
  const studentDetails = `${sName}${usn ? ` (USN: ${usn})` : ''}${branch ? `, ${branch} department` : ''}${batch ? `, ${batch} batch` : ''}`;

  const extraParagraph = additional ? `\n\nAdditional context shared by the student: ${additional}` : '';

  if (id === 'job_internship') {
    return `I am pleased to recommend ${studentDetails} for ${purpose}${institution ? ` at ${institution}` : ''}${program ? ` for the role of ${program}` : ''}.

I have had the opportunity to interact closely with ${sFirst} in the classroom and during academic activities. ${sFirst} has consistently displayed a strong technical foundation, a willingness to learn, and the discipline required to see projects through from concept to completion. Their problem-solving approach and ability to work effectively in a team make them well prepared for a professional environment.

${sFirst} has shown initiative and dependability in both individual and group work, and I am confident that they will bring the same commitment and professionalism to your organisation.${extraParagraph}

I recommend ${sFirst} for ${purpose} without reservation. Please feel free to contact me if you need any further information.`;
  }

  if (id === 'higher_studies') {
    return `I am pleased to write this letter of recommendation for ${studentDetails} in support of their application${institution ? ` to ${institution}` : ''}${program ? ` for the ${program} programme` : ''}.

I have known ${sFirst} through my courses and academic interactions at GSSS Institute of Engineering & Technology for Women. They have consistently demonstrated sincere dedication to their studies, a strong grasp of core concepts, and a genuine curiosity for learning beyond the syllabus. Their academic performance, attentiveness, and ability to think analytically have been evident throughout our interactions.

${sFirst} approaches challenging problems with patience and perseverance and has shown the maturity and self-motivation needed to succeed in a demanding academic environment.${extraParagraph}

I believe ${sFirst} has the intellectual ability, work ethic, and personal qualities necessary to excel in higher studies and make a meaningful contribution to your programme. I recommend them without reservation.`;
  }

  // general
  return `I am pleased to recommend ${studentDetails} for ${purpose}${institution ? ` at ${institution}` : ''}${program ? ` (${program})` : ''}.

During the time I have known ${sFirst} at GSSS Institute of Engineering & Technology for Women, I have observed their dedication, discipline, and consistent eagerness to learn. ${sFirst} interacts thoughtfully with peers and faculty, takes responsibility for their work, and demonstrates the maturity required to succeed in new challenges.${extraParagraph}

I am confident that ${sFirst} will make a positive contribution to your institution or organisation. I recommend them for this opportunity without reservation and would be happy to provide any further information.`;
}

module.exports = {
  TEMPLATES,
  listTemplates,
  isValidTemplate,
  pickTemplateForPurpose,
  renderTemplate,
};
