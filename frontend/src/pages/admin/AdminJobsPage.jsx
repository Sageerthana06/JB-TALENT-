import {
  Briefcase,
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  createAdminJob,
  deleteAdminJob,
  fetchAdminJobs,
  updateAdminJob,
} from '../../services/api';

const EMPTY_JOB_FORM = {
  title: '',
  company: '',
  companyDescription: '',
  location: '',
  workMode: 'Hybrid',
  category: '',
  type: 'Full-time',
  experienceLevel: '',
  salary: '',
  deadline: '',
  status: 'Active',
  featured: false,
  urgent: false,
  imageUrl: '',
  summary: '',
  description: '',
  responsibilitiesText: '',
  requirementsText: '',
  skillsText: '',
};

export default function AdminJobsPage() {
  const { csrfToken } = useAdminAuth();

  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [types, setTypes] = useState([]);
  const [imagePresets, setImagePresets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [form, setForm] = useState(EMPTY_JOB_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminJobs();
      setJobs(res.jobs || []);
      setCategories(res.categories || []);
      setTypes(res.types || []);
      setImagePresets(res.imagePresets || []);
    } catch (err) {
      console.error('Failed to fetch admin jobs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'All' && job.status !== statusFilter) return false;
      if (!term) return true;
      return `${job.title} ${job.company} ${job.location} ${job.category}`
        .toLowerCase()
        .includes(term);
    });
  }, [jobs, search, statusFilter]);

  const openAddModal = () => {
    setEditingJobId(null);
    setForm({
      ...EMPTY_JOB_FORM,
      category: categories[0] || '',
      type: types[0] || 'Full-time',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (job) => {
    setEditingJobId(job.id);
    setForm({
      title: job.title || '',
      company: job.company || '',
      companyDescription: job.companyDescription || '',
      location: job.location || '',
      workMode: job.workMode || 'Hybrid',
      category: job.category || categories[0] || '',
      type: job.type || types[0] || 'Full-time',
      experienceLevel: job.experienceLevel || '',
      salary: job.salary || '',
      deadline: job.deadline || '',
      status: job.status || 'Active',
      featured: Boolean(job.featured),
      urgent: Boolean(job.urgent),
      imageUrl: job.imageUrl || job.image_url || '',
      summary: job.summary || '',
      description: job.description || '',
      responsibilitiesText: (job.responsibilities || []).join('\n'),
      requirementsText: (job.requirements || []).join('\n'),
      skillsText: (job.skills || []).join(', '),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim() || !form.company.trim() || !form.location.trim() || !form.description.trim()) {
      setFormError('Please provide Job Title, Company, Location, and Job Description.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      company: form.company.trim(),
      companyDescription: form.companyDescription.trim(),
      location: form.location.trim(),
      workMode: form.workMode,
      category: form.category,
      type: form.type,
      experienceLevel: form.experienceLevel.trim(),
      salary: form.salary.trim(),
      deadline: form.deadline,
      status: form.status,
      featured: form.featured,
      urgent: form.urgent,
      imageUrl: form.imageUrl.trim(),
      summary: form.summary.trim(),
      description: form.description.trim(),
      responsibilities: form.responsibilitiesText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      requirements: form.requirementsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      skills: form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    setSaving(true);
    try {
      if (editingJobId) {
        await updateAdminJob(csrfToken, editingJobId, payload);
        showToast(`Updated vacancy "${payload.title}"`);
      } else {
        await createAdminJob(csrfToken, payload);
        showToast(`Published new vacancy "${payload.title}"`);
      }
      setModalOpen(false);
      await loadJobs();
    } catch (err) {
      setFormError(err.message || 'Unable to save vacancy.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminJob(csrfToken, deleteTarget.id);
      showToast(`Deleted vacancy "${deleteTarget.title}"`);
      setDeleteTarget(null);
      await loadJobs();
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-navy-900 px-4 py-3 text-xs font-bold text-white shadow-premium ring-1 ring-sky-400/50">
          <CheckCircle2 className="h-4 w-4 text-sky-400" />
          {toast}
        </div>
      )}

      {/* Top Action & Filter Bar */}
      <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-ice-200 bg-white p-5 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-600 via-sky-400 to-gold-400"
        />
        <div className="flex flex-wrap items-center gap-2">
          {['All', 'Active', 'Closed', 'Draft'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                statusFilter === st
                  ? 'bg-royal-600 text-white shadow-blue-glow'
                  : 'bg-ice-50 text-ink-muted hover:bg-ice-100 hover:text-navy-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-600" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, company, city..."
              className="input-field py-2.5 pl-10 text-xs"
            />
          </div>
          <button type="button" onClick={openAddModal} className="btn-royal py-2.5 text-xs">
            <Plus className="h-4 w-4" />
            Add New Job
          </button>
        </div>
      </div>

      {/* Jobs Management Table */}
      <div className="overflow-hidden rounded-2xl border border-ice-200 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-ice-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-royal-600" />
            <h2 className="text-base font-extrabold text-ink">
              Vacancy Mandates ({filteredJobs.length})
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-ink-muted">Loading vacancies...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ice-100 text-royal-600">
              <Briefcase className="h-5 w-5" />
            </div>
            <p className="mt-3 text-base font-bold text-ink">No Vacancies Found</p>
            <p className="mt-1 text-xs text-ink-muted">
              Adjust your search filters or create a new vacancy.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ice-100 bg-ice-50 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-6 py-3.5">Vacancy &amp; Client</th>
                  <th className="px-6 py-3.5">Sector &amp; Type</th>
                  <th className="px-6 py-3.5">Location</th>
                  <th className="px-6 py-3.5">Applicants</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-100">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="transition-colors hover:bg-ice-50/70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {(job.imageUrl || job.image_url) && (
                          <img
                            src={job.imageUrl || job.image_url}
                            alt=""
                            loading="lazy"
                            width={40}
                            height={40}
                            className="h-10 w-10 shrink-0 rounded-lg border border-ice-200 object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-ink">{job.title}</p>
                            {job.featured && (
                              <span
                                title="Featured on Home Page"
                                className="inline-flex items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-royal-700"
                              >
                                <Sparkles className="h-2.5 w-2.5 text-sky-600" />
                                Featured
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-ink-muted">
                            {[job.company, job.salary].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <p className="text-xs font-bold text-royal-700">{job.category}</p>
                      <p className="text-xs text-ink-muted">
                        {[job.type, job.workMode].filter(Boolean).join(' • ')}
                      </p>
                    </td>

                    <td className="px-6 py-4 text-xs font-semibold text-ink">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-sky-500" />
                        {job.location}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <span className="inline-flex items-center rounded-full bg-ice-100 px-2.5 py-1 text-xs font-extrabold text-royal-700">
                        {job.applicantCount || 0}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={job.status} />
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(job)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-ice-200 bg-white px-3 py-1.5 text-xs font-bold text-royal-700 hover:border-royal-500 hover:bg-ice-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Job Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-royal-700/40 bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 px-6 py-4 text-white">
              <div>
                <h3 className="text-lg font-extrabold">
                  {editingJobId ? 'Edit Job Vacancy' : 'Create New Job Vacancy'}
                </h3>
                <p className="text-xs text-ice-100">
                  Changes immediately synchronize with the public career portal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl bg-white/10 p-2 text-ice-100 hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="flex-1 space-y-5 overflow-y-auto p-6">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-ink">Job Title *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Enter job title"
                    className="input-field mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink">Company / Client *</label>
                  <input
                    type="text"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="Enter employer / company name"
                    className="input-field mt-1 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink">Location *</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Enter city, country, or Remote"
                    className="input-field mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink">Salary Range</label>
                  <input
                    type="text"
                    value={form.salary}
                    onChange={(e) => setForm({ ...form, salary: e.target.value })}
                    placeholder="Enter compensation range"
                    className="input-field mt-1 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field mt-1 text-xs"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-ink">Job Type</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="input-field mt-1 text-xs"
                    >
                      {types.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink">Work Mode</label>
                    <select
                      value={form.workMode}
                      onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                      className="input-field mt-1 text-xs"
                    >
                      <option value="On-site">On-site</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-ink">Experience</label>
                    <input
                      type="text"
                      value={form.experienceLevel}
                      onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                      placeholder="Required experience"
                      className="input-field mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="input-field mt-1 text-xs"
                    >
                      <option value="Active">Active</option>
                      <option value="Closed">Closed</option>
                      <option value="Draft">Draft</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink">Closing Date</label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="input-field mt-1 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 rounded-xl border border-ice-200 bg-ice-50 px-4 py-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="h-4 w-4 rounded border-ice-300 text-royal-600 focus:ring-sky-400"
                  />
                  Feature on Home Page
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-royal-700">
                  <input
                    type="checkbox"
                    checked={form.urgent}
                    onChange={(e) => setForm({ ...form, urgent: e.target.checked })}
                    className="h-4 w-4 rounded border-ice-300 text-royal-600 focus:ring-sky-400"
                  />
                  Mark as Urgent
                </label>
              </div>

              <div className="grid gap-4 rounded-xl border border-ice-200 bg-ice-50/70 p-4 sm:grid-cols-[minmax(0,1fr)_5.5rem] sm:items-end">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-ink">
                      Vacancy Card Banner Preset (1:1 Square WebP)
                    </label>
                    <select
                      value={imagePresets.some((p) => p.url === form.imageUrl) ? form.imageUrl : ''}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      className="input-field mt-1 text-xs"
                    >
                      <option value="">Auto-match by title / custom URL</option>
                      {imagePresets.map((preset) => (
                        <option key={preset.key} value={preset.url}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink">
                      Or Custom Image Path / HTTPS URL
                    </label>
                    <input
                      type="text"
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      placeholder="/images/vacancies/human-resources-officer.webp"
                      className="input-field mt-1 text-xs"
                    />
                  </div>
                </div>
                <div className="aspect-square w-20 overflow-hidden rounded-xl border border-ice-300 bg-navy-950 sm:w-22">
                  {form.imageUrl ? (
                    <img
                      src={form.imageUrl}
                      alt="Vacancy card preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center px-1 text-center text-[10px] font-semibold text-ice-200">
                      No preview
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink">Card Summary</label>
                <input
                  type="text"
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Concise 1-2 line overview displayed on job cards..."
                  className="input-field mt-1 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink">Full Job Description *</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Comprehensive role context, scope, and mandate expectations..."
                  className="input-field mt-1 text-xs"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-ink">
                    Responsibilities (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={form.responsibilitiesText}
                    onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })}
                    placeholder="Enter key responsibilities (one per line)"
                    className="input-field mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink">
                    Requirements (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={form.requirementsText}
                    onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
                    placeholder="Enter role requirements (one per line)"
                    className="input-field mt-1 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink">
                  Skills Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                  placeholder="Comma-separated skills"
                  className="input-field mt-1 text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-ice-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-outline py-2.5 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-royal py-2.5 text-xs">
                  {saving ? 'Saving...' : editingJobId ? 'Save Changes' : 'Publish Vacancy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-ice-200 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-ink">Delete Job Vacancy?</h3>
            <p className="mt-2 text-sm text-ink-muted">
              Are you sure you want to permanently remove{' '}
              <strong className="text-ink">{deleteTarget.title}</strong> at{' '}
              <strong>{deleteTarget.company}</strong>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-outline py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
