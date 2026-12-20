import { ArrowRight, BriefcaseBusiness, Building2, Clock, MapPin, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

function formatPosted(iso) {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
  if (days === 0) return 'Posted today';
  if (days === 1) return 'Posted yesterday';
  if (days < 7) return `Posted ${days} days ago`;
  return 'Posted ' + new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function JobCard({ job }) {
  const posted = formatPosted(job.postedAt);
  return (
    <article className="vacancy-card">
      <div className="vacancy-brand">
        <span><Building2 size={21} /></span>
        <strong>{job.company}</strong>
      </div>
      {(job.category || job.featured || job.urgent) && (
        <div className="vacancy-labels">
          {job.featured && <span className="is-featured"><Sparkles size={13} /> Featured</span>}
          {job.urgent && <span className="is-urgent">Urgent</span>}
          {job.category && <span>{job.category}</span>}
        </div>
      )}
      <h3><Link to={`/jobs/${job.id}`}>{job.title}</Link></h3>
      {job.location && <p><MapPin /> {job.location}</p>}
      {(job.type || job.workMode) && <p><BriefcaseBusiness /> {[job.type, job.workMode].filter(Boolean).join(' · ')}</p>}
      {posted && <p><Clock /> <time dateTime={job.postedAt}>{posted}</time></p>}
      {job.summary && <div className="mt-3 text-sm text-ink-muted">{job.summary}</div>}
      {job.skills?.length > 0 && (
        <div className="vacancy-labels">
          {job.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}
        </div>
      )}
      {job.salary && <strong className="mt-3">{job.salary}</strong>}
      <div className="vacancy-links">
        <Link to={`/jobs/${job.id}`} aria-label={`View details for ${job.title}`}>View Details</Link>
        <Link className="bank-button gold-button" to={`/apply/${job.id}`} aria-label={`Apply for ${job.title}`}>Apply <ArrowRight /></Link>
      </div>
    </article>
  );
}
