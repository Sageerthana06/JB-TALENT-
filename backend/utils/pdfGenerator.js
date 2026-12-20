/**
 * Generates a clean, valid single-page PDF 1.4 buffer for sample applicant resumes
 * so the Admin "Download Resume" action delivers a real openable PDF document
 * even for pre-seeded sample candidates.
 */
function escapePdfText(str = '') {
  return String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars = 84) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function generateApplicantResumePdf(applicant) {
  const ops = [];
  const addText = (x, y, size, text, bold = false) => {
    const font = bold ? '/F2' : '/F1';
    ops.push(`BT ${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };

  // Header bar in Navy Blue
  ops.push('0.043 0.125 0.286 rg');
  ops.push('0 725 612 70 re f');
  // Gold accent strip
  ops.push('0.831 0.604 0.102 rg');
  ops.push('0 721 612 4 re f');

  // Header Text
  ops.push('1 1 1 rg');
  addText(48, 764, 20, applicant.fullName || 'Candidate Profile', true);
  addText(48, 742, 10, `JB TALENT - Recruitment & Talent Solutions | Candidate Ref: ${applicant.referenceCode}`, false);

  // Body text dark navy
  ops.push('0.09 0.14 0.24 rg');
  let y = 690;

  const addSection = (title, lines) => {
    if (y < 90) return;
    ops.push('0.784 0.118 0.169 rg');
    addText(48, y, 11, title.toUpperCase(), true);
    y -= 6;
    ops.push('0.85 0.88 0.92 RG 1 w 48 ' + y + ' m 564 ' + y + ' l S');
    y -= 16;
    ops.push('0.12 0.16 0.23 rg');
    for (const line of lines) {
      if (y < 60) break;
      addText(48, y, 10, line, false);
      y -= 14;
    }
    y -= 10;
  };

  addSection('Target Role & Application Status', [
    `Applied Position: ${applicant.jobTitle || 'General Talent Pool'}`,
    `Application Status: ${applicant.status || 'New'}`,
    `Submitted Date: ${new Date(applicant.submittedAt || Date.now()).toUTCString()}`,
  ]);

  addSection('Contact Information', [
    `Email: ${applicant.email || 'N/A'}`,
    `Phone: ${applicant.phone || 'N/A'}`,
    `Location / Address: ${applicant.address || 'N/A'}`,
  ]);

  addSection('Educational Qualifications', wrapText(applicant.education || 'N/A', 84));
  addSection('Work Experience', wrapText(applicant.experience || 'N/A', 84));
  addSection(
    'Core Skills & Competencies',
    wrapText((applicant.skills || []).join('  |  ') || 'N/A', 84)
  );

  const streamContent = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
