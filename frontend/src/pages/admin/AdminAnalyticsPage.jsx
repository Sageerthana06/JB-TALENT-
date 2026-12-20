import {
  BarChart3,
  Briefcase,
  CheckCircle2,
  Download,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { InteractivePipelineDonut, InteractiveTrendChart } from '../../components/InteractiveCharts';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { downloadApplicantsCsvReport, fetchAdminOverview } from '../../services/api';

const EMPTY_ANALYTICS = {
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
  analytics: {
    categoryBreakdown: [],
    jobPerformance: [],
    monthlyTrends: [],
    conversionRates: { shortlistRate: 0, selectionRate: 0, rejectionRate: 0 },
  },
};

export default function AdminAnalyticsPage() {
  const { token } = useAdminAuth();
  const [overview, setOverview] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadError('');
      try {
        const res = await fetchAdminOverview(token);
        if (active && res) setOverview(res);
      } catch (err) {
        if (active) {
          setOverview(EMPTY_ANALYTICS);
          setLoadError(err.message || 'Unable to load analytics data from server.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await downloadApplicantsCsvReport(token);
    } catch (err) {
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-white shadow-card" />;
  }

  const { kpis, analytics } = overview;
  const categories = analytics.categoryBreakdown || [];
  const jobPerf = analytics.jobPerformance || [];
  const maxCategoryApps = Math.max(1, ...categories.map((c) => c.applicantCount || 0));
  const totalCount = kpis.totalApplications ?? kpis.totalApplicants ?? 0;

  return (
    <div className="space-y-8">
      {loadError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-semibold text-amber-800">
          {loadError}
        </div>
      )}

      {/* Header Banner */}
      <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:flex-row sm:items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-600 via-brandpurple-600 to-brandteal-500"
        />
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-brandpurple-600">
            Executive Intelligence &bull; Powered by JB GROUP
          </span>
          <h2 className="mt-1 text-2xl font-extrabold text-ink">
            Reports &amp; Recruitment Analytics
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Pipeline conversion metrics, sector demand, and monthly placement outcomes from real records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting || totalCount === 0}
          className="btn-royal shrink-0 text-xs"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Preparing CSV...' : 'Export Applicants CSV Report'}
        </button>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-brandpurple-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
            <span>Advancement Rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brandpurple-100 text-brandpurple-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink">
            {analytics.conversionRates?.shortlistRate || 0}%
          </p>
          <p className="mt-1 text-xs text-ink-muted">Shortlisted, Interview &amp; Hired share</p>
        </div>

        <div className="rounded-2xl border border-brandteal-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
            <span>Hired Conversion Rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brandteal-100 text-brandteal-700">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-brandteal-700">
            {analytics.conversionRates?.selectionRate || 0}%
          </p>
          <p className="mt-1 text-xs text-ink-muted">Candidates placed into Hired stage</p>
        </div>

        <div className="rounded-2xl border border-royal-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
            <span>Active Mandates</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ice-100 text-royal-600">
              <Briefcase className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink">{kpis.activeJobs || 0}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Out of {kpis.totalJobs || 0} total job postings
          </p>
        </div>

        <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
            <span>Total Applications</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-100 text-gold-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink">{totalCount}</p>
          <p className="mt-1 text-xs text-ink-muted">Tracked candidate applications</p>
        </div>
      </div>

      {/* Interactive Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <InteractiveTrendChart data={analytics.monthlyTrends || []} />
        </div>
        <div className="lg:col-span-5">
          <InteractivePipelineDonut kpis={kpis} />
        </div>
      </div>

      {/* Category Distribution & Top Performing Vacancies */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-ink">Applications by Sector</h3>
            <BarChart3 className="h-5 w-5 text-electric-600" />
          </div>
          {categories.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">No sector analytics available yet.</p>
          ) : (
            <div className="mt-5 space-y-3.5">
              {categories.map((cat) => {
                const width = Math.round(((cat.applicantCount || 0) / maxCategoryApps) * 100);
                return (
                  <div key={cat.category}>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-ink">{cat.category}</span>
                      <span className="text-ink-muted">
                        {cat.applicantCount} applicants &bull; {cat.jobCount} roles
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-softbg">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-royal-600 via-brandpurple-600 to-brandteal-500"
                        style={{ width: `${cat.applicantCount ? Math.max(4, width) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card lg:col-span-6">
          <h3 className="text-base font-extrabold text-ink">Top Performing Job Mandates</h3>
          {jobPerf.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">No vacancy performance data available yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="py-2.5">Role &amp; Client</th>
                    <th className="py-2.5 text-center">Applicants</th>
                    <th className="py-2.5 text-right">Advanced</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobPerf.map((job) => (
                    <tr key={job.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-ink">{job.title}</p>
                        <p className="text-ink-muted">{job.company}</p>
                      </td>
                      <td className="py-3 text-center font-extrabold text-electric-600">
                        {job.totalApplicants}
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex rounded-full bg-brandteal-50 px-2.5 py-0.5 font-bold text-brandteal-700">
                          {job.shortlistedCount} advanced
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
