import {
  ArrowRight,
  CalendarCheck,
  Clock,
  Download,
  Eye,
  FilePlus2,
  FileSearch,
  Sparkles,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { InteractivePipelineDonut, InteractiveTrendChart } from '../../components/InteractiveCharts';
import StatusBadge from '../../components/StatusBadge';
import { downloadApplicationCv, fetchAdminOverview } from '../../services/api';

const EMPTY_OVERVIEW = {
  kpis: {
    totalApplications: 0,
    newApplications: 0,
    underReview: 0,
    shortlisted: 0,
    interview: 0,
    hired: 0,
    rejected: 0,
    activeJobs: 0,
    totalJobs: 0,
  },
  recentApplicants: [],
  analytics: {
    monthlyTrends: [],
    categoryBreakdown: [],
    jobPerformance: [],
    conversionRates: { shortlistRate: 0, selectionRate: 0, rejectionRate: 0 },
  },
};

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [downloadingId, setDownloadingId] = useState('');
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminOverview(controller.signal)
      .then(setOverview)
      .catch(err => {
        if (!controller.signal.aborted) setLoadError(err.message || 'Unable to load the dashboard.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const handleQuickDownload = async (app) => {
    setDownloadingId(app.id);
    setDownloadError('');
    try {
      await downloadApplicationCv(app, app.cv_filename || app.resumeOriginalName);
    } catch (err) {
      setDownloadError(err.message || 'Unable to download the CV.');
    } finally {
      setDownloadingId('');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {[...Array(7)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-white shadow-card" />
      </div>
    );
  }

  const { kpis, recentApplicants = [], analytics = EMPTY_OVERVIEW.analytics } = overview;
  const totalApplications = kpis.totalApplications ?? kpis.totalApplicants ?? 0;

  const statusKpiCards = [
    {
      label: 'Total Applications',
      value: totalApplications,
      icon: Users,
      accent: 'bg-gradient-to-br from-navy-900 to-royal-600 text-white',
      border: 'border-royal-200',
      filterStatus: 'All',
    },
    {
      label: 'New Applications',
      value: kpis.newApplications ?? 0,
      icon: Clock,
      accent: 'bg-gradient-to-br from-electric-600 to-sky-400 text-white',
      border: 'border-sky-200',
      filterStatus: 'New',
    },
    {
      label: 'Under Review',
      value: kpis.underReview ?? 0,
      icon: FileSearch,
      accent: 'bg-gradient-to-br from-royal-600 to-royal-500 text-white',
      border: 'border-royal-200',
      filterStatus: 'Reviewing',
    },
    {
      label: 'Shortlisted',
      value: kpis.shortlisted ?? 0,
      icon: Sparkles,
      accent: 'bg-gradient-to-br from-brandpurple-600 to-brandpurple-500 text-white',
      border: 'border-brandpurple-200',
      filterStatus: 'Shortlisted',
    },
    {
      label: 'Interview Scheduled',
      value: kpis.interview ?? 0,
      icon: CalendarCheck,
      accent: 'bg-gradient-to-br from-gold-500 to-gold-400 text-navy-950',
      border: 'border-gold-200',
      filterStatus: 'Interviewed',
    },
    {
      label: 'Hired',
      value: kpis.hired ?? kpis.selected ?? 0,
      icon: UserCheck,
      accent: 'bg-gradient-to-br from-brandteal-600 to-brandteal-500 text-white',
      border: 'border-brandteal-200',
      filterStatus: 'Hired',
    },
    {
      label: 'Rejected',
      value: kpis.rejected ?? 0,
      icon: UserX,
      accent: 'bg-slate-600 text-white',
      border: 'border-slate-200',
      filterStatus: 'Rejected',
    },
  ];

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {loadError}
        <button className="ml-3 font-semibold underline" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Application pipeline</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {kpis.activeJobs} active {kpis.activeJobs === 1 ? 'vacancy' : 'vacancies'} &middot; All application dates
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/jobs" className="btn-outline px-3 py-2.5 text-xs">
            <FilePlus2 className="h-4 w-4" />
            Manage Vacancies
          </Link>
          <Link to="/admin/applicants" className="btn-primary px-3 py-2.5 text-xs">
            Review Applications <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <section aria-label="Application counts" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {statusKpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={`/admin/applicants${card.filterStatus !== 'All' ? `?status=${encodeURIComponent(card.filterStatus)}` : ''}`}
              className={`group rounded-2xl border ${card.border} bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-premium ${card.filterStatus === 'All' ? 'col-span-2 xl:col-span-1' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent} shadow-sm`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-electric-600" />
              </div>
              <p className="mt-3 text-2xl font-extrabold text-ink">{card.value}</p>
              <p className="mt-0.5 text-xs font-bold text-ink-muted">{card.label}</p>
            </Link>
          );
        })}
      </section>

      {/* Interactive Analytics Charts Row */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <InteractiveTrendChart data={analytics.monthlyTrends || []} />
        </div>
        <div className="min-w-0 xl:col-span-5">
          <InteractivePipelineDonut kpis={kpis} />
        </div>
      </section>

      {/* Recent Applications Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-base font-extrabold text-ink">Recent Applications</h3>
          </div>
          <Link
            to="/admin/applicants"
            className="inline-flex items-center gap-1 text-xs font-bold text-electric-600 hover:underline"
          >
            View All Applications
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {downloadError && <p role="alert" className="px-6 py-3 text-sm text-rose-700">{downloadError}</p>}
        {recentApplicants.length === 0 ? (
            <div className="p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ice-100 text-royal-600">
                <Users className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-ink">No applications have been submitted yet.</p>
              <p className="mt-1 text-xs text-ink-muted">
                Real candidate applications submitted through the career portal will appear here.
              </p>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-softbg text-xs font-bold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-6 py-3">Candidate</th>
                  <th className="px-6 py-3">Position &amp; Location</th>
                  <th className="px-6 py-3">Experience</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApplicants.map((app) => {
                  const name = app.full_name || app.fullName;
                  const ref = app.application_reference || app.referenceCode;
                  const pos = app.position || app.jobTitle;
                  const loc =
                    [app.city, app.country].filter(Boolean).join(', ');
                  const dateStr = app.created_at || app.submittedAt;
                  return (
                    <tr key={app.id} className="transition-colors hover:bg-softbg">
                      <td className="px-6 py-4">
                        <p className="font-bold text-ink">{name}</p>
                        <p className="font-mono text-[11px] font-semibold text-royal-600">{ref}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-navy-900">{pos}</p>
                        <p className="text-xs text-ink-subtle">
                          {loc} &bull;{' '}
                          {new Date(dateStr).toLocaleDateString('en-US', {
                            timeZone: 'UTC',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-ink-muted">
                        {app.experience_years != null ? `${app.experience_years} yrs` : '—'}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/admin/applicants?id=${encodeURIComponent(app.id)}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-royal-600"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleQuickDownload(app)}
                            disabled={!app.has_cv || Boolean(downloadingId)}
                            title={app.has_cv ? 'Download CV' : 'CV unavailable'}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-royal-700 hover:border-electric-600 hover:bg-ice-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingId === app.id ? '...' : 'CV'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
