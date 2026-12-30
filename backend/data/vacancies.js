export const VACANCY_IMAGE_PRESETS = [
  {
    key: 'human-resources-officer',
    label: 'Human Resources Officer Banner',
    url: '/images/vacancies/human-resources-officer.webp',
  },
  {
    key: 'business-development-officer',
    label: 'Business Development Officer Banner',
    url: '/images/vacancies/business-development-officer.webp',
  },
  {
    key: 'business-administrative-officer',
    label: 'Business Administrative Officer Banner',
    url: '/images/vacancies/business-administrative-officer.webp',
  },
  {
    key: 'office-assistant',
    label: 'Office Assistant Banner',
    url: '/images/vacancies/office-assistant.webp',
  },
  {
    key: 'tailors-bella-design',
    label: 'Tailors – Bella Design Banner',
    url: '/images/vacancies/tailors-bella-design.webp',
  },
  {
    key: 'digital-services-graphic-design-officer',
    label: 'Digital Services & Graphic Design Officer Banner',
    url: '/images/vacancies/digital-services-graphic-design-officer.webp',
  },
  {
    key: 'tailoring-teacher',
    label: 'Tailoring Teacher Banner',
    url: '/images/vacancies/tailoring-teacher.webp',
  },
];

const PRESET_URL_BY_KEY = new Map(VACANCY_IMAGE_PRESETS.map((item) => [item.key, item.url]));

export function sanitizeVacancyImageUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length > 500 || /[\0\r\n"'<>\\]/.test(raw)) return '';
  if (raw.startsWith('/images/')) {
    if (raw.includes('..')) return '';
    if (/^\/images\/vacancies\/placeholders\/[a-z0-9-]+\.svg$/i.test(raw)) return raw;
    return /^\/images\/[a-z0-9/_-]+\.(?:webp|jpe?g|png)$/i.test(raw) ? raw : '';
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function resolveDefaultVacancyImage(job = {}) {
  const title = String(job.title || '').toLowerCase();
  if (/human\s+resources|\bhr\b/.test(title)) return PRESET_URL_BY_KEY.get('human-resources-officer');
  if (/business\s+development/.test(title)) return PRESET_URL_BY_KEY.get('business-development-officer');
  if (/business\s+admin/.test(title)) return PRESET_URL_BY_KEY.get('business-administrative-officer');
  if (/office\s+assistant/.test(title)) return PRESET_URL_BY_KEY.get('office-assistant');
  if (/tailoring\s+teacher/.test(title)) return PRESET_URL_BY_KEY.get('tailoring-teacher');
  if (/tailor|bella\s+design/.test(title)) return PRESET_URL_BY_KEY.get('tailors-bella-design');
  if (/digital\s+services|graphic\s+design/.test(title)) return PRESET_URL_BY_KEY.get('digital-services-graphic-design-officer');
  return '';
}

export const JB_TALENT_VACANCIES = [
  {
    id: 'job-hr-officer',
    title: 'Human Resources Officer',
    company: 'JB TALENT HUB',
    companyDescription: 'JB TALENT HUB — A Division of JB GROUP (PVT) LTD, Trincomalee, Sri Lanka.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Human Resources',
    type: 'Full-time',
    experienceLevel: '1–3 Years',
    salary: 'Rs. 40,000–75,000',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/human-resources-officer.webp',
    summary: 'Monthly basic salary: Rs. 40,000–75,000. Lead talent acquisition, staff development, HR compliance, and employee relations.',
    description:
      'JB TALENT HUB (A Division of JB GROUP (PVT) LTD) is seeking an organized, people-focused Human Resources Officer to drive talent acquisition, staff development, HR compliance, and employee relations.\n\nCompensation: Monthly basic salary of Rs. 40,000–75,000 based on qualifications and experience.',
    responsibilities: [
      'Talent acquisition & recruitment',
      'Staff development & engagement',
      'HR policies & compliance',
      'Employee relations & performance support',
    ],
    requirements: [
      'Degree or professional qualification in Human Resource Management or related discipline',
      'Strong interpersonal, interviewing, and communication skills',
      'Working knowledge of Sri Lankan labor regulations and HR documentation',
      'Proficiency in office productivity tools and personnel record systems',
    ],
    skills: ['Talent Acquisition', 'Recruitment', 'HR Compliance', 'Employee Relations'],
    postedAt: '2026-12-26T09:50:00.000Z',
  },
  {
    id: 'job-bdo-officer',
    title: 'Business Development Officer',
    company: 'JB TALENT HUB',
    companyDescription: 'JB TALENT HUB — A Division of JB GROUP (PVT) LTD, connecting clients and career talent.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Business Development',
    type: 'Full-time',
    experienceLevel: '1–3 Years',
    salary: 'Rs. 40,000–75,000 + sales commission',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/business-development-officer.webp',
    summary: 'Monthly basic salary: Rs. 40,000–75,000 + sales commission. Identify business opportunities, manage clients, and drive revenue growth.',
    description:
      'JB TALENT HUB is looking for a proactive Business Development Officer to expand commercial partnerships, build lasting client relationships, prepare proposals, and drive revenue growth.\n\nCompensation: Monthly basic salary of Rs. 40,000–75,000 plus sales commission.',
    responsibilities: [
      'Identify new business opportunities',
      'Build & manage client relationships',
      'Prepare proposals & follow up',
      'Drive revenue growth',
    ],
    requirements: [
      'Qualification in Business Management, Marketing, Sales, or related field',
      'Experience in client acquisition, B2B outreach, or commercial sales',
      'Strong negotiation, presentation, and proposal-writing skills',
      'Target-oriented mindset with consistent follow-up discipline',
    ],
    skills: ['Business Development', 'Client Relations', 'Sales Proposals', 'Revenue Growth'],
    postedAt: '2026-12-26T09:40:00.000Z',
  },
  {
    id: 'job-bao-officer',
    title: 'Business Administrative Officer',
    company: 'JB TALENT HUB',
    companyDescription: 'JB TALENT HUB — A Division of JB GROUP (PVT) LTD, operational and executive support.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Business Administration',
    type: 'Full-time',
    experienceLevel: '1–3 Years',
    salary: 'Rs. 35,000–60,000 + performance incentives',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/business-administrative-officer.webp',
    summary: 'Monthly basic salary: Rs. 35,000–60,000 + performance incentives. Coordinate administration, reporting, documentation, and cross-team workflows.',
    description:
      'JB TALENT HUB requires a detail-oriented Business Administrative Officer to oversee administrative and operational support, management reporting, process documentation, and cross-team coordination.\n\nCompensation: Monthly basic salary of Rs. 35,000–60,000 plus performance incentives.',
    responsibilities: [
      'Administrative & operational support',
      'Coordination & reporting',
      'Process & documentation management',
      'Cross-team coordination',
    ],
    requirements: [
      'Diploma or Degree in Business Administration, Management, or equivalent',
      'Proven organizational, scheduling, and management reporting capability',
      'Proficiency with spreadsheets, office systems, and workflow documentation',
      'Ability to coordinate cleanly across multiple teams under deadlines',
    ],
    skills: ['Operations Support', 'Reporting', 'Process Management', 'Cross-Team Coordination'],
    postedAt: '2026-12-26T09:30:00.000Z',
  },
  {
    id: 'job-office-assistant',
    title: 'Office Assistant',
    company: 'JB TALENT HUB',
    companyDescription: 'JB TALENT HUB — A Division of JB GROUP (PVT) LTD, Trincomalee, Sri Lanka.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Office Support',
    type: 'Full-time',
    experienceLevel: '0–2 Years',
    salary: 'Rs. 30,000–45,000',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/office-assistant.webp',
    summary: 'Monthly basic salary: Rs. 30,000–45,000. Support daily office operations, document handling, filing, and accurate data entry.',
    description:
      'JB TALENT HUB invites applications for an Office Assistant to manage daily office and administrative support, accurate document filing, data entry, records maintenance, and general office operations.\n\nCompensation: Monthly basic salary of Rs. 30,000–45,000.',
    responsibilities: [
      'Office & administrative support',
      'Document handling & filing',
      'Data entry & records maintenance',
      'General office operations',
    ],
    requirements: [
      'G.C.E. A/L qualification or relevant clerical/office administration training',
      'Accurate computer data entry and digital/physical filing skills',
      'Punctual, dependable, and polite workplace communication',
      'Working knowledge of English, Tamil, or Sinhala',
    ],
    skills: ['Office Support', 'Document Filing', 'Data Entry', 'Records Maintenance'],
    postedAt: '2026-12-26T09:20:00.000Z',
  },
  {
    id: 'job-tailors-bella',
    title: 'Tailors – Bella Design',
    company: 'Bella Design (JB GROUP)',
    companyDescription: 'Bella Design — Custom saree blouse, uniform, and bespoke apparel workshop under JB GROUP (PVT) LTD.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Fashion & Tailoring',
    type: 'Full-time',
    experienceLevel: '1+ Years',
    salary: 'Rs. 25,000–35,000 + proposed 25% commission per blouse',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/tailors-bella-design.webp',
    summary: 'Monthly basic salary: Rs. 25,000–35,000 + proposed 25% commission per blouse. Stitch saree blouses, uniforms, and custom wear with quality finishing.',
    description:
      'Bella Design (a division of JB GROUP (PVT) LTD) is seeking skilled Tailors experienced in saree blouses, uniforms, and custom wear with neat stitching and dependable delivery.\n\nCompensation: Monthly basic salary of Rs. 25,000–35,000 plus a proposed 25% commission per blouse.',
    responsibilities: [
      'Saree blouse, uniforms & custom wear',
      'Quality stitching & finishing',
      'Meet production & delivery targets',
    ],
    requirements: [
      'Practical tailoring experience with saree blouses, uniforms, and custom garments',
      'Precision in cutting, measurements, stitching, and neat finishing',
      'Ability to meet daily workshop production and customer delivery timelines',
    ],
    skills: ['Saree Blouse Tailoring', 'Uniform Stitching', 'Custom Wear', 'Quality Finishing'],
    postedAt: '2026-12-26T09:10:00.000Z',
  },
  {
    id: 'job-digital-graphic-design',
    title: 'Digital Services & Graphic Design Officer',
    company: 'JB TALENT HUB',
    companyDescription: 'JB TALENT HUB — A Division of JB GROUP (PVT) LTD, First Floor, No. 71, Thirugnanasampanthar Street, Trincomalee.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Marketing & Sales',
    type: 'Full-time',
    experienceLevel: 'Junior to Senior',
    salary: 'LKR 40,000–150,000 + performance incentives',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/digital-services-graphic-design-officer.webp',
    summary: 'Monthly salary scale (LKR): Junior Designer 40,000–50,000, Experienced Designer 60,000–90,000, Senior Designer 100,000–150,000. Create marketing designs, edit photos, and build digital content for JB GROUP brands.',
    description:
      'JB TALENT HUB (A Division of JB GROUP (PVT) LTD) is hiring a Digital Services & Graphic Design Officer at JB GROUP Headquarters (First Floor, No. 71, Thirugnanasampanthar Street, Trincomalee).\n\nMonthly Salary Scale (LKR):\n- Junior Designer: LKR 40,000 – 50,000\n- Experienced Designer: LKR 60,000 – 90,000\n- Senior Designer: LKR 100,000 – 150,000\n\nCareer Growth Path at JB GROUP: Graphic Design Officer -> Senior Designer (6–12 Months) -> Creative Lead (1–2 Years) -> Design & Marketing Manager (2–4 Years) -> Associate Director (4+ Years).\n\nWhy Join JB GROUP: Learning & skill development, real career growth, work with an experienced leadership team, performance incentives & recognition, and a modern digital work environment.',
    responsibilities: [
      'Create stunning graphics, marketing and social media designs',
      'Edit and enhance photos',
      'Design albums, catalogues and promotional materials',
      'Develop digital content for JB GROUP brands',
      'Work with our marketing and operations teams',
    ],
    requirements: [
      'Creative and design-oriented mindset',
      'Proficiency in Photoshop (essential)',
      'Graphic design and visual communication skills',
      'Album design and photo editing ability',
      'Attention to detail and ability to meet deadlines',
      'A passion to learn, grow and take on new challenges',
    ],
    skills: ['Adobe Photoshop', 'Graphic Design', 'Photo Editing', 'Social Media Design', 'Album & Catalogue Design'],
    postedAt: '2026-12-30T05:00:00.000Z',
  },
  {
    id: 'job-tailoring-teacher',
    title: 'Tailoring Teacher',
    company: 'JB GREEN INSTITUTE (JB GROUP)',
    companyDescription: 'JB GREEN INSTITUTE — LEARN • GROW • INSPIRE. A Division of JB GROUP (PVT) LTD, Trincomalee, Sri Lanka.',
    location: 'Trincomalee, Sri Lanka',
    workMode: 'On-site',
    category: 'Fashion & Tailoring',
    type: 'Full-time',
    experienceLevel: 'NVQ Level 4 or above preferred',
    salary: 'LKR 30,000–120,000+',
    featured: true,
    urgent: false,
    status: 'Active',
    imageUrl: '/images/vacancies/tailoring-teacher.webp',
    summary: 'Monthly salary scale (LKR): Trainee Instructor 30,000–40,000, Tailoring Instructor 40,000–60,000, Senior Instructor 60,000–85,000, Head of Tailoring Training 85,000–120,000+. Practical tailoring & garment training (Blouse, Uniforms, Lehenga & Custom Wear).',
    description:
      'JB GREEN INSTITUTE (A Division of JB GROUP (PVT) LTD) is seeking an inspiring, experienced Tailoring Teacher to train, guide, and mentor students in practical tailoring and garment making (Blouse, Uniforms, Lehenga & Custom Wear).\n\nSalary Scale (Monthly – LKR):\n- Trainee Instructor: 30,000 – 40,000\n- Tailoring Instructor: 40,000 – 60,000\n- Senior Instructor: 60,000 – 85,000\n- Head of Tailoring Training: 85,000 – 120,000+\n\nCareer Pathways: Trainee Instructor -> Tailoring Instructor -> Senior Instructor -> Training Manager -> Head of Training (JB Green Institute).\n\nWhy Join JB Green Institute: Be a professional trainer, inspire the next generation, continuous learning & development, work with a growing team, and long-term career growth.',
    responsibilities: [
      'Conduct practical tailoring and garment training',
      "Guide and develop students' skills",
      'Prepare lessons & training materials',
      'Assess and mentor student progress',
    ],
    requirements: [
      'Skilled and experienced tailors (with a passion for teaching)',
      'Knowledge in cutting, stitching and custom garment making',
      'NVQ Level 4 or above – Preferred',
      'Positive, patient and motivating personality',
    ],
    skills: ['Tailoring Instruction', 'Cutting & Stitching', 'Blouse & Uniforms', 'Lehenga & Custom Wear', 'Student Mentoring'],
    postedAt: '2026-12-30T04:55:00.000Z',
  },
];
