import { ArrowRight, BriefcaseBusiness, CheckCircle2, FileText, MapPin, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { splitSalaryDetails } from '../utils/salaryDisplay';
import { DEFAULT_VACANCY_PLACEHOLDER, resolveVacancyCardImage } from '../utils/vacancyMedia';

export default function JobCard({ job, index = 0 }) {
  const [fallbackActive, setFallbackActive] = useState(false);
  const imageSrc = fallbackActive ? DEFAULT_VACANCY_PLACEHOLDER : resolveVacancyCardImage(job);
  const salaryInfo = splitSalaryDetails(job.salary);
  const companyName = job.company || 'JB TALENT HUB';

  return (
    <article
      className="vacancy-card vacancy-reveal"
      style={{ transitionDelay: `${(index % 3) * 100}ms` }}
    >
      <div className="vacancy-media">
        <img
          src={imageSrc}
          alt={`${job.title} recruitment banner at ${companyName}`}
          loading="lazy"
          decoding="async"
          width={900}
          height={900}
          onError={() => {
            if (!fallbackActive) setFallbackActive(true);
          }}
        />
      </div>

      <div className="vacancy-card-body">
        {(job.category || job.featured || job.urgent) && (
          <div className="vacancy-labels">
            {job.category && <span className="vacancy-sector-tag">{job.category}</span>}
            {job.featured && <span className="is-featured"><Sparkles size={12} /> Featured</span>}
            {job.urgent && <span className="is-urgent">Urgent</span>}
          </div>
        )}

        <h3>
          <Link to={`/jobs/${job.id}`}>{job.title}</Link>
        </h3>
        <p className="vacancy-company">{companyName}</p>

        {salaryInfo.base && (
          <div className="vacancy-salary-box">
            <strong>{salaryInfo.base}</strong>
            <span>Monthly basic salary</span>
            {salaryInfo.benefit && (
              <span className="vacancy-benefit-note">Additional benefit: {salaryInfo.benefit}</span>
            )}
          </div>
        )}

        {job.summary && (
          <p className="vacancy-summary">{job.summary}</p>
        )}

        <div className="vacancy-meta-list">
          {job.location && (
            <p><MapPin size={15} aria-hidden="true" /> <span>{job.location}</span></p>
          )}
          {(job.type || job.workMode) && (
            <p><BriefcaseBusiness size={15} aria-hidden="true" /> <span>{[job.type, job.workMode].filter(Boolean).join(' · ')}</span></p>
          )}
        </div>

        {Array.isArray(job.responsibilities) && job.responsibilities.length > 0 && (
          <ul className="vacancy-highlights">
            {job.responsibilities.map((item) => (
              <li key={item}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="vacancy-links">
          <Link
            className="vacancy-btn-details"
            to={`/jobs/${job.id}`}
            aria-label={`View job details for ${job.title}`}
          >
            <FileText size={15} aria-hidden="true" />
            <span>View Job Details</span>
          </Link>
          <Link
            className="bank-button gold-button vacancy-btn-apply"
            to={`/apply/${job.id}`}
            aria-label={`Apply now for ${job.title}`}
          >
            <span>Apply Now</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
