// Field definitions used by the application wizard. Keep labels/options here
// so the form can be adjusted without changing the wizard component.
window.JBFormConfig = {
  general: 'General Talent Pool (Any Suitable Executive / Specialist Role)',
  maxFileBytes: 5 * 1024 * 1024,
  fileTypes: {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  steps: [
    { id: 'personal', label: 'Personal Info', icon: 'user', title: 'Personal Information', intro: 'Tell us which opportunity you are interested in and how to reach you.' },
    { id: 'education', label: 'Education', icon: 'cap', title: 'Education', intro: 'Add your highest completed or most recent qualification.' },
    { id: 'experience', label: 'Experience', icon: 'briefcase', title: 'Experience', intro: 'Tell us about your professional experience.' },
    { id: 'skills', label: 'Skills', icon: 'award', title: 'Skills', intro: 'Add your key skills and, optionally, languages you speak.' },
    { id: 'review', label: 'CV & Submit', icon: 'upload', title: 'CV & Submit', intro: 'Attach your CV, review your details and submit.' },
  ],
  qualifications: ['O/L', 'A/L', 'Diploma', "Bachelor's Degree", "Master's Degree", 'PhD', 'Other'],
  experienceYears: ['Fresher', '1-2', '3-5', '6-10', '10+'],
  languages: ['English', 'Sinhala', 'Tamil', 'Arabic', 'Other'],
};
