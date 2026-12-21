import { Briefcase, Download, ExternalLink, FileText, History, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import StatusBadge, { APPLICATION_STATUSES, getApplicationStatusLabel } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { downloadApplicationCv, fetchAdminApplication, updateApplicationStatus } from '../../services/api';

const timestamp = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC',
});

function LinkedInProfile({ value }) {
  // Older submissions predate hostname validation. Never link to an arbitrary applicant-supplied URL.
  let url;
  try {
    url = new URL(value);
  } catch {
    return 'Not provided';
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password
    || !/(^|\.)linkedin\.com$/i.test(url.hostname)) return 'Unavailable';
  return (
    <a href={url.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-royal-700 hover:underline">
      View LinkedIn profile <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function Fields({ title, icon: Icon, items }) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 font-bold text-ink">
        <Icon className="h-4 w-4 text-royal-600" /> {title}
      </h3>
      <dl className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-1 font-medium text-ink">{value || 'Not provided'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Timeline({ events }) {
  return (
    <section aria-label="Application timeline">
      <h3 className="flex items-center gap-2 font-bold text-ink">
        <History className="h-4 w-4 text-royal-600" /> Application timeline
      </h3>
      <ol className="ml-2 mt-4 border-l border-ice-200 pl-5">
        {events.map((event, index) => (
          <li key={index} className="relative mb-4 last:mb-0">
            <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-royal-600 ring-4 ring-ice-100" />
            <p className="font-semibold text-ink">
              {event.type === 'submitted' ? 'Application submitted' :
                `${getApplicationStatusLabel(event.from_status)} → ${getApplicationStatusLabel(event.to_status)}`}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-muted">
              <time dateTime={event.changed_at}>{timestamp.format(new Date(event.changed_at))} UTC</time>
              {event.admin_id && <span title={event.admin_id}>Admin {event.admin_id.slice(0, 8)}</span>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ApplicationDetails({ id, onClose, onSaved }) {
  const dialog = useRef(null);
  const { csrfToken } = useAdminAuth();
  const [app, setApp] = useState(null);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    const controller = new AbortController();
    fetchAdminApplication(id, controller.signal).then(({ application }) => {
      if (controller.signal.aborted) return;
      setApp(application);
      setStatus(application.status);
      setNotes(application.notes);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message || 'Unable to load application.');
    });
    return () => {
      controller.abort();
      element.close();
      document.body.style.overflow = overflow;
    };
  }, [id]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const { application } = await updateApplicationStatus(csrfToken, id, status, notes === app.notes ? undefined : notes);
      setApp(application);
      setStatus(application.status);
      setNotes(application.notes);
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err.message || 'Unable to save the decision.');
    } finally {
      setSaving(false);
    }
  }

  async function download() {
    setDownloading(true);
    setError('');
    try {
      await downloadApplicationCv(app, app.cv_filename);
    } catch (err) {
      setError(err.message || 'Unable to download the CV.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <dialog ref={dialog} aria-label="Application details"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
      onClick={event => { if (event.target === event.currentTarget && !saving) onClose(); }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-full max-w-2xl bg-white p-0 text-sm text-ink shadow-2xl backdrop:bg-navy-950/60">
      <div className="flex h-full flex-col [overflow-wrap:anywhere]">
        <div className="flex items-start justify-between gap-3 bg-navy-900 p-5 text-white sm:px-7">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs text-sky-300">{app?.application_reference}</span>
              {app && <StatusBadge status={app.status} />}
            </div>
            <h2 className="mt-2 text-xl font-bold">{app?.full_name || 'Application details'}</h2>
            <p className="mt-1 text-ice-100">{app?.position}</p>
            {app && <p className="mt-1 text-xs text-ice-100">
              {app.job_id ? `Vacancy ID · ${app.job_id}` : 'No linked vacancy'}
            </p>}
          </div>
          <button type="button" aria-label="Close applicant details" disabled={saving} onClick={onClose}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <p role="alert" className="bg-rose-50 px-5 py-3 text-rose-800">{error}</p>}
        {!app && !error && <p role="status" className="p-6 text-ink-muted">Loading application…</p>}
        {app && (
          <>
            <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:px-7">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ice-100 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-6 w-6 shrink-0 text-royal-600" />
                  <div>
                    <p className="font-semibold">{app.has_cv ? app.cv_filename || 'Candidate CV' : 'No uploaded CV'}</p>
                    {app.has_cv && app.cv_size && <p className="text-xs text-ink-muted">{(app.cv_size / 1024).toFixed(1)} KB</p>}
                  </div>
                </div>
                <button onClick={download} disabled={downloading || !app.has_cv} className="btn-primary px-3 py-2 text-xs">
                  <Download className="h-4 w-4" /> {downloading ? 'Downloading…' : 'Download CV'}
                </button>
              </div>
              <Fields title="Personal & contact information" icon={UserRound} items={[
                ['Email', app.email], ['Phone', app.phone], ['Address', app.address || [app.city, app.country].filter(Boolean).join(', ')],
                ['Country', app.country], ['LinkedIn', <LinkedInProfile value={app.linkedin_url} />],
                ['Privacy consent', app.privacy_consent ? 'Confirmed' : 'Pending'],
              ]} />
              <Fields title="Work experience & salary" icon={Briefcase} items={[
                ['Current job title', app.current_job_title], ['Years of experience', app.experience_years?.toString()],
                ['Current salary', app.current_salary || 'Not disclosed'], ['Expected salary', app.expected_salary],
                ['Preferred job location', app.preferred_location], ['Languages', app.languages],
              ]} />
              {[
                ['Education', [app.education, app.education_history].filter(Boolean).join('\n') || 'Not provided'],
                ['Work history', app.experience], ['Skill proficiency', app.proficiencies],
                ['Cover letter', app.cover_letter || 'No cover letter provided.'],
              ].map(([title, value]) => value && (
                <section key={title}>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-muted">{value}</p>
                </section>
              ))}
              {app.skills.length > 0 && (
                <section>
                  <h3 className="font-bold">Core skills</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {app.skills.map(skill => <span key={skill} className="rounded-lg bg-ice-100 px-3 py-1 text-xs font-semibold text-royal-700">{skill}</span>)}
                  </div>
                </section>
              )}
              <Timeline events={app.timeline} />
              <label className="block font-semibold">
                Internal consultant notes
                <textarea rows={3} value={notes} disabled={saving} maxLength={5000}
                  onChange={event => { setNotes(event.target.value); setSaved(false); }}
                  className="input-field mt-2 font-normal" />
              </label>
            </div>
            <form onSubmit={save} className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-200 bg-softbg p-4 sm:px-7">
              <label className="min-w-[135px] flex-1 text-xs font-semibold text-ink-muted">
                Application status
                <select value={status} disabled={saving} className="input-field mt-1 px-2 py-2.5"
                  onChange={event => { setStatus(event.target.value); setSaved(false); }}>
                  {APPLICATION_STATUSES.map(value => <option key={value} value={value}>{getApplicationStatusLabel(value)}</option>)}
                </select>
              </label>
              {saved && <p role="status" className="self-center text-sm font-semibold text-brandteal-700">Saved</p>}
              <button className="btn-primary px-4 py-2.5" disabled={saving || (status === app.status && notes === app.notes)}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          </>
        )}
      </div>
    </dialog>
  );
}
