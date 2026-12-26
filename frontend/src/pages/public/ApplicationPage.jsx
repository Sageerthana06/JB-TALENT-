import { useLayoutEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { submitApplication } from '../../services/api';
import { useVacancies } from '../../services/useVacancies';

// Map the wizard to the existing API. Keep the first qualification and most
// recent job available to the existing admin filters and analytics.
async function sendDossier({ jobId, values, skills, languages, fresher, cv }) {
  const locationParts = String(values.location || '').split(',').map((part) => part.trim()).filter(Boolean);
  const city = locationParts[0] || values.location || '';
  const country = locationParts.slice(1).join(', ') || locationParts[0] || '';
  const experienceMap = { Fresher: 0, '1-2': 1.5, '3-5': 4, '6-10': 8, '10+': 11 };
  const fields = {
    jobId,
    position: String(values.position || '').trim(),
    fullName: values.fullName,
    email: values.email,
    phone: values.phone,
    country,
    city,
    address: values.location,
    preferredLocation: values.location,
    currentJobTitle: fresher ? 'Fresher' : values.jobTitle,
    experienceYears: experienceMap[values.experienceYears] ?? 0,
    experience: fresher ? 'Fresher' : `${values.jobTitle} (${values.experienceYears} years)`,
    education: values.qualification,
    educationHistory: [values.qualification, values.fieldOfStudy, values.institution].filter(Boolean).join(' · '),
    languages: languages.join(', '),
    proficiencies: values.availability ? `Availability: ${values.availability}` : '',
    skills: JSON.stringify(skills),
    expectedSalary: 'Not specified',
    coverLetter: 'Application submitted through the JB TALENT application form.',
    privacyConsent: 'true',
    resume: cv,
  };
  const payload = new FormData();
  for (const [name, value] of Object.entries(fields)) payload.append(name, value);
  const { application } = await submitApplication(payload);
  return application.application_reference || application.referenceCode;
}

export function ApplicationSection({ jobs, loading, error, retry, jobId }) {
  const ref = useRef(null);
  const unavailable = jobId && jobId !== 'general' && !jobs.some((job) => job.id === jobId);

  useLayoutEffect(() => {
    if (loading || error || unavailable) return;
    const node = ref.current;
    window.JBApplication.mount(node, { jobs, jobId, submit: sendDossier });
    return () => node.replaceChildren();
  }, [jobs, jobId, loading, error, unavailable]);

  return (
    <section id="apply" tabIndex={-1} aria-label="Application" className="jb-application">
      {loading ? <p className="jb-width" role="status">Loading application…</p> :
        error ? <p className="jb-width" role="alert">Couldn’t load the jobs. <button onClick={retry}>Try again</button></p> :
        unavailable ? <p className="jb-width" role="alert">This vacancy is unavailable. <a href="/portal/jobs">Browse open roles</a></p> :
        <div ref={ref} className="application-root" tabIndex={-1} />}
    </section>
  );
}

export default function ApplicationPage() {
  const { jobId } = useParams();
  const vacancies = useVacancies();
  return (
    <>
      <h1 className="sr-only">Apply to JB TALENT</h1>
      <ApplicationSection {...vacancies} jobId={jobId} />
    </>
  );
}
