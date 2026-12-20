import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe2,
  GraduationCap,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusBadge, { APPLICATION_STATUSES } from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  downloadApplicationCv,
  fetchAdminApplications,
  updateApplicationStatus,
} from '../../services/api';

const STATUS_TABS = ['All', ...APPLICATION_STATUSES];

export default function AdminApplicantsPage() {
  const { token } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'All');
  const [positionFilter, setPositionFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [applications, setApplications] = useState([]);
  const [positions, setPositions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedApplication, setSelectedApplication] = useState(null);
  const [drawerStatus, setDrawerStatus] = useState('New');
  const [drawerNotes, setDrawerNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchAdminApplications(token, {
        search,
        status: statusFilter,
        position: positionFilter,
        page,
        limit,
      });
      const list = res.applications || res.applicants || [];
      setApplications(list);
      setPositions(res.positions || []);
      if (res.pagination) {
        setPagination(res.pagination);
      } else {
        setPagination({ total: list.length, page: 1, limit, totalPages: 1 });
      }
    } catch (err) {
      setApplications([]);
      setPositions([]);
      setPagination({ total: 0, page: 1, limit, totalPages: 1 });
      setLoadError(err.message || 'Unable to load applications from server.');
    } finally {
      setLoading(false);
    }
  }, [token, search, statusFilter, positionFilter, page, limit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus && STATUS_TABS.includes(paramStatus)) {
      setStatusFilter(paramStatus);
      setPage(1);
    }
  }, [searchParams]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3400);
  };

  const openDetailsDrawer = (app) => {
    setSelectedApplication(app);
    setDrawerStatus(app.status);
    setDrawerNotes(app.notes || '');
  };

  const handleStatusChange = async (appId, newStatus, notes) => {
    setSavingStatus(true);
    try {
      const res = await updateApplicationStatus(token, appId, newStatus, notes);
      const updated = res.application || res.applicant;
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (selectedApplication?.id === appId) {
        setSelectedApplication(updated);
        setDrawerStatus(updated.status);
      }
      const displayName = updated.full_name || updated.fullName || 'candidate';
      showToast(`Status updated to "${newStatus}" for ${displayName}`);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Unable to update application status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleDownloadCv = async (app) => {
    setDownloadingId(app.id);
    try {
      await downloadApplicationCv(token, app, app.cv_filename || app.resumeOriginalName);
    } catch (err) {
      showToast(err.message || 'Unable to download candidate CV.');
    } finally {
      setDownloadingId('');
    }
  };

  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.total, pagination.page * pagination.limit);
  const hasFilters = Boolean(search.trim()) || statusFilter !== 'All' || positionFilter !== 'All';

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-navy-900 px-4 py-3 text-xs font-bold text-white shadow-premium ring-1 ring-sky-400/50">
          <CheckCircle2 className="h-4 w-4 text-sky-400" />
          {toastMessage}
        </div>
      )}

      {loadError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-semibold text-amber-800">
          {loadError}
        </div>
      )}

      {/* Search, Status Tabs & Position Filter Controls */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-600 via-sky-400 to-brandteal-500"
        />
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab);
                    setPage(1);
                    if (tab === 'All') {
                      setSearchParams({});
                    } else {
                      setSearchParams({ status: tab });
                    }
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    active
                      ? 'bg-royal-600 text-white shadow-blue-glow'
                      : 'bg-softbg text-ink-muted hover:bg-ice-100 hover:text-navy-900'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-600" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search candidate name, email, country, city, reference ID..."
                className="input-field py-2.5 pl-10 text-xs"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={positionFilter}
                onChange={(e) => {
                  setPositionFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by position"
                className="input-field py-2.5 text-xs font-semibold"
              >
                <option value="All">All Positions</option>
                {positions.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
                className="input-field py-2.5 text-xs font-semibold"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Applications Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-royal-600" />
            <h2 className="text-base font-extrabold text-ink">
              Applications ({pagination.total})
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-ink-muted">Loading applications...</div>
        ) : applications.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-bold text-ink">
              {hasFilters
                ? 'No applications match your current filters.'
                : 'No applications have been submitted yet.'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {hasFilters
                ? 'Try adjusting your status tab, position filter, or search term.'
                : 'Verified applications stored in the database will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-softbg text-xs font-bold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-6 py-3.5">Candidate</th>
                  <th className="px-6 py-3.5">Position &amp; Location</th>
                  <th className="px-6 py-3.5">Role &amp; Salary</th>
                  <th className="px-6 py-3.5">Applied</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => {
                  const fullName = app.full_name || app.fullName;
                  const refCode = app.application_reference || app.referenceCode;
                  const position = app.position || app.jobTitle;
                  const cityCountry =
                    [app.city, app.country].filter(Boolean).join(', ') || app.address || '';
                  const createdAt = app.created_at || app.submittedAt;

                  return (
                    <tr
                      key={app.id}
                      onClick={() => openDetailsDrawer(app)}
                      className="cursor-pointer transition-colors hover:bg-softbg"
                    >
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetailsDrawer(app);
                          }}
                          className="text-left font-bold text-ink transition-colors hover:text-electric-600 focus:outline-none"
                        >
                          {fullName}
                        </button>
                        <p className="text-xs text-ink-muted">{app.email}</p>
                        {app.phone && <p className="text-xs text-ink-subtle">{app.phone}</p>}
                        <span className="mt-1 inline-block font-mono text-[11px] font-semibold text-royal-600">
                          {refCode}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <p className="max-w-[230px] truncate font-semibold text-navy-900">
                          {position}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {cityCountry}
                          {app.preferred_location ? ` • Pref: ${app.preferred_location}` : ''}
                        </p>
                      </td>

                      <td className="px-6 py-4 text-xs">
                        <p className="font-semibold text-ink">
                          {app.current_job_title || 'Candidate Profile'}
                        </p>
                        <p className="text-ink-muted">
                          {app.experience_years !== undefined ? `${app.experience_years} yrs` : ''}
                          {app.expected_salary ? ` • Exp: ${app.expected_salary}` : ''}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-xs text-ink-muted">
                        {new Date(createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td
                        className="px-6 py-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-2">
                          <StatusBadge status={app.status} />
                          <select
                            value={app.status}
                            aria-label={`Change status for ${fullName}`}
                            onChange={(e) => handleStatusChange(app.id, e.target.value, app.notes)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-ink focus:border-electric-600 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
                          >
                            {APPLICATION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td
                        className="px-6 py-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openDetailsDrawer(app)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-royal-600"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCv(app)}
                            disabled={downloadingId === app.id}
                            title="Download Candidate CV"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-royal-700 hover:border-electric-600 hover:bg-ice-100"
                          >
                            <Download className="h-3.5 w-3.5 text-royal-600" />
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

        {/* Pagination Controls */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 bg-softbg px-6 py-3.5 text-xs sm:flex-row">
          <p className="font-semibold text-ink-muted">
            Showing <strong className="text-ink">{startItem}</strong>&ndash;
            <strong className="text-ink">{endItem}</strong> of{' '}
            <strong className="text-ink">{pagination.total}</strong> applications
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-ink disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>

            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setPage(pg)}
                className={`h-8 w-8 rounded-lg text-xs font-bold transition-colors ${
                  pagination.page === pg
                    ? 'bg-royal-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-ink-muted hover:bg-ice-100'
                }`}
              >
                {pg}
              </button>
            ))}

            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-ink disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Complete 16-Field Applicant Details Slide-over Drawer */}
      {selectedApplication && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm"
            onClick={() => setSelectedApplication(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-royal-700/40 bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 px-6 py-5 text-white">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-sky-300">
                    {selectedApplication.application_reference || selectedApplication.referenceCode}
                  </span>
                  <StatusBadge status={selectedApplication.status} />
                </div>
                <h3 className="mt-2 text-xl font-extrabold">
                  {selectedApplication.full_name || selectedApplication.fullName}
                </h3>
                <p className="mt-0.5 text-xs text-ice-100">
                  Applying For:{' '}
                  <strong className="text-white">
                    {selectedApplication.position || selectedApplication.jobTitle}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplication(null)}
                aria-label="Close applicant details"
                className="rounded-xl bg-white/10 p-2 text-ice-100 hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Contact & Location Fields */}
              <div className="grid gap-3 rounded-2xl border border-ice-200 bg-softbg p-4 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2.5 text-ink">
                  <Mail className="h-4 w-4 shrink-0 text-royal-600" />
                  <span className="truncate font-semibold">{selectedApplication.email}</span>
                </div>
                <div className="flex items-center gap-2.5 text-ink">
                  <Phone className="h-4 w-4 shrink-0 text-royal-600" />
                  <span className="font-semibold">{selectedApplication.phone}</span>
                </div>
                <div className="flex items-center gap-2.5 text-ink">
                  <Globe2 className="h-4 w-4 shrink-0 text-brandteal-600" />
                  <span className="font-semibold">
                    Country: {selectedApplication.country || 'Not specified'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-ink">
                  <MapPin className="h-4 w-4 shrink-0 text-brandteal-600" />
                  <span className="font-semibold">
                    City: {selectedApplication.city || selectedApplication.address || 'Not specified'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-ink sm:col-span-2">
                  <Linkedin className="h-4 w-4 shrink-0 text-electric-600" />
                  {selectedApplication.linkedin_url ? (
                    <a
                      href={selectedApplication.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-electric-600 hover:underline"
                    >
                      {selectedApplication.linkedin_url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-ink-subtle">LinkedIn URL: Not provided</span>
                  )}
                </div>
              </div>

              {/* Role, Experience, Salary & Consent Details */}
              <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-ink-subtle">Position Applying For</p>
                  <p className="mt-0.5 font-bold text-navy-900">
                    {selectedApplication.position || selectedApplication.jobTitle}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Preferred Job Location</p>
                  <p className="mt-0.5 font-bold text-ink">
                    {selectedApplication.preferred_location || 'Not specified'}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Current Job Title</p>
                  <p className="mt-0.5 font-bold text-ink">
                    {selectedApplication.current_job_title || 'Not specified'}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Years of Experience</p>
                  <p className="mt-0.5 font-bold text-ink">
                    {selectedApplication.experience_years !== undefined
                      ? `${selectedApplication.experience_years} years`
                      : 'Not specified'}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-ink-subtle">
                    <DollarSign className="h-3 w-3" />
                    Current Salary
                  </p>
                  <p className="mt-0.5 font-semibold text-ink">
                    {selectedApplication.current_salary || 'Not disclosed'}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-ink-subtle">
                    <DollarSign className="h-3 w-3 text-brandteal-600" />
                    Expected Salary
                  </p>
                  <p className="mt-0.5 font-bold text-brandteal-700">
                    {selectedApplication.expected_salary || 'Not specified'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-brandteal-50 px-2.5 py-1 font-bold text-brandteal-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Privacy Policy Consent:{' '}
                    {selectedApplication.privacy_consent !== false ? 'Confirmed' : 'Pending'}
                  </span>
                </div>
              </div>

              {/* CV Download Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300 bg-ice-100 p-4">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-sky-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {selectedApplication.cv_filename || selectedApplication.resumeOriginalName}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {selectedApplication.cv_size || selectedApplication.resumeSize
                        ? `${((selectedApplication.cv_size || selectedApplication.resumeSize) / 1024).toFixed(1)} KB`
                        : 'Uploaded CV Document'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadCv(selectedApplication)}
                  className="btn-royal shrink-0 px-4 py-2 text-xs"
                >
                  <Download className="h-4 w-4" />
                  Download CV
                </button>
              </div>

              {/* Highest Education */}
              <div>
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-700">
                  <GraduationCap className="h-4 w-4 text-royal-600" />
                  Education
                </h4>
                <p className="mt-2 rounded-xl border border-ice-200 bg-softbg p-4 text-sm leading-relaxed text-ink">
                  {selectedApplication.education_history || selectedApplication.education}
                </p>
              </div>

              {[
                ['Work history', selectedApplication.experience],
                ['Skill proficiency', selectedApplication.proficiencies],
                ['Languages', selectedApplication.languages],
              ].map(([title, details]) => details && (
                <div key={title}>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-royal-700">{title}</h4>
                  <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-softbg p-4 text-sm text-ink">{details}</p>
                </div>
              ))}

              {/* Cover Letter */}
              <div>
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-700">
                  <Briefcase className="h-4 w-4 text-royal-600" />
                  Cover Letter
                </h4>
                <p className="mt-2 whitespace-pre-line rounded-xl border border-ice-200 bg-softbg p-4 text-sm leading-relaxed text-ink">
                  {selectedApplication.cover_letter ||
                    selectedApplication.experience ||
                    'No cover letter provided.'}
                </p>
              </div>

              {/* Skills */}
              {selectedApplication.skills && selectedApplication.skills.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-700">
                    <Sparkles className="h-4 w-4 text-royal-600" />
                    Core Skills
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {selectedApplication.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-ice-200 bg-ice-100 px-3 py-1 text-xs font-bold text-navy-900"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Update Status across all 6 statuses */}
              <div className="rounded-2xl border border-ice-200 bg-softbg p-5">
                <h4 className="flex items-center gap-2 text-sm font-extrabold text-ink">
                  <UserCheck className="h-4 w-4 text-royal-600" />
                  Update Application Status
                </h4>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {APPLICATION_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDrawerStatus(st)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                        drawerStatus === st
                          ? 'border-royal-600 bg-royal-600 text-white shadow-blue-glow'
                          : 'border-slate-200 bg-white text-ink-muted hover:border-royal-400 hover:text-navy-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="mt-4">
                  <label htmlFor="reviewerNotes" className="block text-xs font-bold text-ink">
                    Internal Consultant Notes
                  </label>
                  <textarea
                    id="reviewerNotes"
                    rows={3}
                    value={drawerNotes}
                    onChange={(e) => setDrawerNotes(e.target.value)}
                    placeholder="Record interview impressions, availability, or feedback..."
                    className="input-field mt-1.5 bg-white text-xs"
                  />
                </div>

                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() =>
                    handleStatusChange(selectedApplication.id, drawerStatus, drawerNotes)
                  }
                  className="btn-royal mt-4 w-full justify-center py-2.5 text-xs"
                >
                  {savingStatus ? 'Saving...' : 'Save Application Decision'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
