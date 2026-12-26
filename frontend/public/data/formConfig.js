// Field definitions used by the application wizard. Keep labels/options here
// so the form can be adjusted without changing the wizard component.
window.JBFormConfig = {
  general: 'General Talent Pool (Any Suitable Role)',
  maxFileBytes: 5 * 1024 * 1024,
  fileTypes: {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  steps: [
    { id: 'personal', label: 'Personal Info', icon: 'user', title: 'Personal Information', intro: 'Tell us which opportunity you are applying for and how to reach you.' },
    { id: 'education', label: 'Education', icon: 'cap', title: 'Education & Qualifications', intro: 'Add your highest completed or most recent qualification.' },
    { id: 'experience', label: 'Experience', icon: 'briefcase', title: 'Work Experience', intro: 'Share your previous role details or select no previous work experience.' },
    { id: 'skills', label: 'Skills & Availability', icon: 'award', title: 'Skills & Availability', intro: 'Add your core skills, optional languages, and starting availability.' },
    { id: 'review', label: 'CV & Submit', icon: 'upload', title: 'CV Upload & Submit', intro: 'Review your summary, attach your CV, confirm consent, and submit.' },
  ],
  qualifications: ['O/L', 'A/L', 'Diploma', "Bachelor's Degree", "Master's Degree", 'PhD', 'Other'],
  experienceYears: ['Fresher', '1-2', '3-5', '6-10', '10+'],
  availabilityOptions: ['Immediate', 'Within 2 Weeks', 'Within 1 Month', 'Notice Period Required'],
  languages: ['English', 'Sinhala', 'Tamil', 'Arabic', 'Other'],
};
