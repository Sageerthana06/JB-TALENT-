import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Banknote,
  Globe2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import JobCard from '../../components/JobCard';
import { sampleMode } from '../../data/jobs';
import { fetchJobById } from '../../services/api';
import { isActiveJob } from '../../services/useVacancies';
import { splitSalaryDetails } from '../../utils/salaryDisplay';

export default function JobDetailsPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [relatedJobs, setRelatedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadDetail() {
      setLoading(true);
      setError(false);
      setJob(null);
      try {
        const res = await fetchJobById(id);
        if (!active) return;
        if (!res?.job) throw new Error('Invalid vacancy response');
        if (isActiveJob(res.job)) setJob(res.job);
        setRelatedJobs(Array.isArray(res.relatedJobs) ? res.relatedJobs.filter(isActiveJob) : []);
      } catch (err) {
        if (active) setError(err.status !== 404);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetail();
    return () => {
      active = false;
    };
  }, [id, attempt]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-48 animate-pulse rounded-3xl bg-white" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-white lg:col-span-8" />
          <div className="h-72 animate-pulse rounded-2xl bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-10 shadow-card sm:p-14">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-royal-600 text-sky-300 shadow-blue-glow">
            <Briefcase className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-ink sm:text-3xl">
            {error ? 'Unable to Load Vacancy' : 'Vacancy Not Available'}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-muted sm:text-base">
            {error ? 'Check your connection and try again.' : 'This job opening may have been filled or closed.'}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {error && (
              <button type="button" className="btn-gold" onClick={() => setAttempt((n) => n + 1)}>Try Again</button>
            )}
            <Link to="/jobs" className="btn-royal">
              Browse Open Roles
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/apply" className="btn-outline">
              Submit General Application
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-softbg pb-20">
      {/* Executive Header Banner & Breadcrumbs */}
      <section className="bank-banner">
        <div className="relative bank-width">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ice-200/80"
          >
            <Link to="/" className="transition-colors hover:text-white">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-sky-400" />
            <Link to="/jobs" className="transition-colors hover:text-white">
              Available Vacancies
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-bold text-sky-300">{job.title}</span>
          </nav>

          <Link
            to="/jobs"
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to All Job Vacancies
          </Link>

          {sampleMode && <p className="mt-3 text-sm text-gold-300">Sample vacancy</p>}
          <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                {job.category && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-navy-950/60 px-3 py-1 text-xs font-semibold text-sky-300">
                    <Briefcase className="h-3.5 w-3.5" />
                    {job.category}
                  </span>
                )}
                {job.type && (
                  <span className="rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                    {job.type}
                  </span>
                )}
                {job.workMode && (
                  <span className="rounded-lg bg-brandteal-600/30 px-3 py-1 text-xs font-semibold text-brandteal-200 ring-1 ring-brandteal-500/40">
                    {job.workMode}
                  </span>
                )}
                {Boolean(job.featured) && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-gold-400 px-2.5 py-1 text-xs font-bold text-navy-950">
                    <Sparkles className="h-3 w-3" />
                    Featured
                  </span>
                )}
                {Boolean(job.urgent) && (
                  <span className="rounded-lg bg-brandpurple-600 px-2.5 py-1 text-xs font-bold text-white">
                    Urgent
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {job.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ice-100">
                {job.company && (
                  <span className="inline-flex items-center gap-2 font-semibold text-white">
                    <Building2 className="h-4 w-4 text-sky-400" />
                    {job.company}
                  </span>
                )}
                {job.location && (
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-brandteal-500" />
                    {job.location}
                  </span>
                )}
                {job.salary && (
                  <span className="inline-flex items-center gap-2 font-bold text-gold-300">
                    <Banknote className="h-4 w-4 text-gold-400" />
                    {job.salary}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <Link to={`/apply/${job.id}`} className="btn-gold px-7 py-3.5 text-sm font-bold">
                Apply Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Sidebar */}
      <section className="bank-width pt-10">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-8 lg:col-span-8">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
              <h2 className="text-xl font-extrabold text-ink">Role Overview &amp; Description</h2>
              <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-muted">
                {job.description}
              </p>
            </div>

            {job.responsibilities && job.responsibilities.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
                <h2 className="text-xl font-extrabold text-ink">Key Responsibilities</h2>
                <ul className="mt-5 space-y-3.5">
                  {job.responsibilities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-ink-muted">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brandteal-600" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {job.requirements && job.requirements.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
                <h2 className="text-xl font-extrabold text-ink">
                  Requirements &amp; Qualifications
                </h2>
                <ul className="mt-5 space-y-3.5">
                  {job.requirements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-ink-muted">
                      <Award className="mt-0.5 h-5 w-5 shrink-0 text-brandpurple-600" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>

                {job.skills && job.skills.length > 0 && (
                  <div className="mt-7 border-t border-slate-100 pt-6">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                      Core Competencies &amp; Skills
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {job.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-ice-200 bg-ice-100 px-3 py-1.5 text-xs font-bold text-navy-900"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Employer information */}
            {(job.company || job.companyDescription) && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-electric-600 text-sky-300 shadow-sm">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-ink">
                      {job.company || 'Employer Information'}
                    </h2>
                  </div>
                </div>
                {job.companyDescription && (
                  <p className="mt-4 leading-relaxed text-ink-muted">{job.companyDescription}</p>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-[calc(var(--bar)+1rem)] space-y-6">
              {(job.imageUrl || job.image_url) && (
                <div className="overflow-hidden rounded-2xl border border-gold-400/50 bg-navy-950 shadow-premium">
                  <img
                    src={job.imageUrl || job.image_url}
                    alt={`${job.title} recruitment banner at ${job.company || 'JB TALENT HUB'}`}
                    loading="lazy"
                    decoding="async"
                    width={900}
                    height={900}
                    className="aspect-square w-full object-cover"
                  />
                </div>
              )}
              <div className="position-snapshot rounded-2xl border border-royal-200 bg-white p-6 shadow-premium">
                <h3 className="text-base font-extrabold text-ink">Position Snapshot</h3>

                <dl className="mt-5 space-y-4 text-sm">
                  {job.location && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <MapPin className="h-4 w-4 text-brandteal-600" />
                        Location
                      </dt>
                      <dd className="font-bold text-ink">{job.location}</dd>
                    </div>
                  )}

                  {job.type && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <Briefcase className="h-4 w-4 text-royal-600" />
                        Employment Type
                      </dt>
                      <dd className="font-bold text-ink">{job.type}</dd>
                    </div>
                  )}

                  {job.workMode && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <Globe2 className="h-4 w-4 text-electric-600" />
                        Work Mode
                      </dt>
                      <dd className="font-bold text-ink">{job.workMode}</dd>
                    </div>
                  )}

                  {job.experienceLevel && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <Award className="h-4 w-4 text-brandpurple-600" />
                        Experience
                      </dt>
                      <dd className="font-bold text-ink">{job.experienceLevel}</dd>
                    </div>
                  )}

                  {job.salary && (() => {
                    const salaryInfo = splitSalaryDetails(job.salary);
                    return (
                      <>
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <dt className="flex items-center gap-2 text-ink-muted">
                            <Banknote className="h-4 w-4 text-gold-600" />
                            Monthly Basic
                          </dt>
                          <dd className="text-right font-bold text-ink">{salaryInfo.base}</dd>
                        </div>
                        {salaryInfo.benefit && (
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <dt className="flex items-center gap-2 text-ink-muted">
                              <Sparkles className="h-4 w-4 text-gold-600" />
                              Additional Benefit
                            </dt>
                            <dd className="text-right font-bold text-royal-700">{salaryInfo.benefit}</dd>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {job.postedAt && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <Clock className="h-4 w-4 text-royal-600" />
                        Posted
                      </dt>
                      <dd className="font-semibold text-ink-muted">
                        {new Date(job.postedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </dd>
                    </div>
                  )}

                  {job.deadline && (
                    <div className="flex items-center justify-between">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <Calendar className="h-4 w-4 text-royal-600" />
                        Closing Date
                      </dt>
                      <dd className="font-bold text-royal-700">{job.deadline}</dd>
                    </div>
                  )}
                </dl>

                <Link
                  to={`/apply/${job.id}`}
                  className="btn-royal mt-6 w-full justify-center py-3.5 text-sm font-bold"
                >
                  Apply Now for This Role
                  <ArrowRight className="h-4 w-4" />
                </Link>

                {!sampleMode && <p className="mt-3 text-center text-xs text-ink-muted">
                  Direct confidential review by JB TALENT recruitment advisors.
                </p>}
              </div>
            </div>
          </aside>
        </div>

        {/* Related Roles */}
        {relatedJobs.length > 0 && (
          <div className="mt-16">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-extrabold text-ink">
                Similar Opportunities in {job.category}
              </h2>
              <Link
                to={`/jobs?category=${encodeURIComponent(job.category)}`}
                className="text-sm font-bold text-electric-600 hover:underline"
              >
                View all in sector
              </Link>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {relatedJobs.map((rel) => (
                <JobCard key={rel.id} job={rel} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
