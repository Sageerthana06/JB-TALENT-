import { ChevronDown, ChevronLeft, ChevronRight, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusBadge, {
  APPLICATION_STATUSES, getApplicationStatusLabel,
} from '../../components/StatusBadge';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  downloadApplicationCv, fetchAdminApplications, updateApplicationStatus,
} from '../../services/api';
import ApplicationDetails from './ApplicationDetails';

const STATUS_TABS = ['All', ...APPLICATION_STATUSES];
const DEFAULT_FILTERS = { search: '', position: '', from: '', to: '', sort: 'date-desc', page: 1, limit: 10 };
const SORT_OPTIONS = [
  ['date-desc', 'Newest first'], ['date-asc', 'Oldest first'],
  ['name-asc', 'Name A–Z'], ['name-desc', 'Name Z–A'],
  ['experience-desc', 'Most experience'], ['experience-asc', 'Least experience'],
  ['position-asc', 'Position A–Z'], ['country-asc', 'Country A–Z'],
  ['reference-asc', 'Reference ID'], ['status-asc', 'Status A–Z'],
];
const input = 'input-field mt-1 min-w-0 rounded-lg px-3 py-2.5 text-sm font-normal';
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export default function AdminApplicantsPage() {
  const { csrfToken } = useAdminAuth();
  const [params, setParams] = useSearchParams();
  const status = STATUS_TABS.includes(params.get('status')) ? params.get('status') : 'All';
  const selectedId = params.get('id');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [revision, setRevision] = useState(0);
  const invalidDates = filters.from && filters.to && filters.to < filters.from;
  const pagination = result?.pagination;
  const positions = result?.positions || [];
  const change = patch => setFilters(previous => ({ ...previous, page: 1, ...patch }));
  const refresh = () => setRevision(value => value + 1);

  function navigateList(nextStatus, id) {
    const next = {};
    if (nextStatus !== 'All') next.status = nextStatus;
    if (id) next.id = id;
    setParams(next, { replace: true });
  }

  useEffect(() => {
    if (invalidDates) return;
    const controller = new AbortController();
    const { signal } = controller;
    const [sort, order] = filters.sort.split('-');
    setLoading(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const response = await fetchAdminApplications({ ...filters, status, sort, order }, signal);
        if (!signal.aborted) setResult(response);
      } catch (err) {
        if (!signal.aborted) setError(err.message || 'Unable to load applications.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, filters.search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, status, revision, invalidDates]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function runAction(app, nextStatus) {
    setBusy(app.id);
    setNotice('');
    try {
      if (nextStatus) {
        await updateApplicationStatus(csrfToken, app.id, nextStatus);
        setNotice(`Saved ${getApplicationStatusLabel(nextStatus)} for ${app.application_reference}.`);
        refresh();
      } else {
        await downloadApplicationCv(app);
      }
    } catch (err) {
      setNotice(err.message || 'The action failed. Try again.');
    } finally {
      setBusy('');
    }
  }

  function reset() {
    setFilters(DEFAULT_FILTERS);
    navigateList('All');
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section aria-label="Filter applications" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-4">
          {STATUS_TABS.map(tab => (
            <button
              key={tab}
              type="button"
              aria-pressed={status === tab}
              onClick={() => { change({}); navigateList(tab); }}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${status === tab
                ? 'bg-royal-600 text-white' : 'text-ink-muted hover:bg-ice-100'}`}
            >
              {getApplicationStatusLabel(tab)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs font-semibold text-ink-muted md:grid-cols-4 xl:grid-cols-12">
          <label className="col-span-2 min-w-0 xl:col-span-4">
            Search applications
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input type="search" value={filters.search} maxLength={250} autoComplete="off"
                placeholder="Name, email or reference ID"
                onChange={e => change({ search: e.target.value })} className={input + ' pl-9'} />
            </span>
          </label>
          <label className="col-span-2 min-w-0 xl:col-span-3">
            Job position
            <select value={filters.position} aria-label="Filter by position" className={input}
              onChange={e => change({ position: e.target.value })}>
              <option value="">All positions</option>
              {positions.map(position => <option key={position}>{position}</option>)}
            </select>
          </label>
          <label className="min-w-0 xl:col-span-2">
            From (UTC)
            <input type="date" value={filters.from} max={filters.to || '9999-12-31'}
              className={input} onChange={e => change({ from: e.target.value })} />
          </label>
          <label className="min-w-0 xl:col-span-2">
            Through (UTC)
            <input type="date" value={filters.to} min={filters.from || '1000-01-01'}
              className={input} onChange={e => change({ to: e.target.value })} />
          </label>
          <button type="button" onClick={reset}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 self-end rounded-lg py-3 text-royal-700 hover:bg-ice-100 xl:col-span-1">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </section>

      {notice && <p role="status" className="rounded-xl bg-navy-900 px-4 py-3 text-sm text-white">{notice}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-5">
          <h2 className="text-lg font-bold text-ink">
            Applications
            {!loading && !invalidDates && !error && <span className="ml-2 text-sm font-medium text-ink-muted">{pagination?.total}</span>}
          </h2>
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
            Sort by
            <select aria-label="Sort by" value={filters.sort} className="input-field w-auto rounded-lg px-2 py-2 text-sm"
              onChange={e => change({ sort: e.target.value })}>
              {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        {invalidDates ? (
          <p role="alert" className="p-6 text-sm text-rose-700">Choose an end date on or after the start date.</p>
        ) : error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">
            {error} <button onClick={refresh} className="font-semibold underline">Retry</button>
          </p>
        ) : loading ? (
          <p role="status" className="p-10 text-center text-sm text-ink-muted">Loading applications…</p>
        ) : !result?.applications.length ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            <p className="font-semibold text-ink">No applications found</p>
            <button className="mt-2 font-semibold text-royal-700 hover:underline" onClick={reset}>Clear filters</button>
          </div>
        ) : (
          <table className="block w-full text-left text-sm xl:table xl:table-fixed">
            <thead className="hidden bg-softbg text-xs font-semibold text-ink-muted xl:table-header-group">
              <tr>
                <th className="w-[26%] px-5 py-3">Applicant</th>
                <th className="w-[23%] p-3">Position &amp; location</th>
                <th className="w-[17%] p-3">Applied (UTC)</th>
                <th className="w-[17%] p-3">Status</th>
                <th className="p-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-slate-100 xl:table-row-group">
              {result.applications.map(app => (
                <tr key={app.id} className="grid grid-cols-2 items-center gap-3 p-4 text-xs text-ink-muted transition-colors hover:bg-ice-50 sm:grid-cols-3 xl:table-row">
                  <td className="col-span-2 min-w-0 space-y-1 [overflow-wrap:anywhere] sm:col-span-1 xl:px-5 xl:py-4">
                    <button className="block text-left text-sm font-bold text-ink hover:text-royal-700 hover:underline"
                      onClick={() => navigateList(status, app.id)}>{app.full_name}</button>
                    <p className="font-mono text-[11px] font-semibold text-royal-600">{app.application_reference}</p>
                    <p>{app.email}</p><p>{app.phone}</p>
                  </td>
                  <td className="min-w-0 space-y-1 [overflow-wrap:anywhere] xl:p-3">
                    <p className="text-sm font-semibold text-ink">{app.position}</p>
                    <p>{[app.city, app.country].filter(Boolean).join(', ')}</p>
                    <p>{app.experience_years != null ? `${app.experience_years} ${app.experience_years === 1 ? 'year' : 'years'} of experience` : 'Experience unavailable'}</p>
                  </td>
                  <td className="xl:p-3">
                    <span className="block font-semibold xl:hidden">Applied (UTC)</span>
                    <time dateTime={app.created_at}>{dateFormat.format(new Date(app.created_at))}</time>
                  </td>
                  <td className="xl:p-3">
                    <label className="relative inline-flex items-center gap-1 rounded-full focus-within:ring-2 focus-within:ring-royal-400">
                      <StatusBadge status={app.status} />
                      <ChevronDown className="h-3 w-3" />
                      <select value={app.status} disabled={Boolean(busy)} aria-label={`Change status for ${app.full_name}`}
                        onChange={e => runAction(app, e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                        {APPLICATION_STATUSES.map(value => (
                          <option key={value} value={value}>{getApplicationStatusLabel(value)}</option>
                        ))}
                      </select>
                    </label>
                  </td>
                  <td className="sm:col-span-2 xl:p-3 xl:pr-5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => navigateList(status, app.id)} disabled={busy === app.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-2.5 py-2 font-semibold text-white hover:bg-royal-600">
                        <Eye className="h-4 w-4" /> Details
                      </button>
                      <button type="button" onClick={() => runAction(app)} disabled={!app.has_cv || Boolean(busy)}
                        title={app.has_cv ? 'Download CV' : 'CV unavailable'} aria-label={`Download CV for ${app.full_name}`}
                        className="rounded-lg border border-slate-200 bg-white p-2 text-royal-700 hover:bg-ice-100 disabled:opacity-40">
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {pagination && !invalidDates && !error && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs font-medium text-ink-muted">
            <select aria-label="Rows per page" value={filters.limit} className="rounded-lg border border-slate-200 bg-white px-2 py-2"
              onChange={e => change({ limit: Number(e.target.value) })}>
              {[5, 10, 20, 50].map(size => <option key={size} value={size}>{size} / page</option>)}
            </select>
            <div className="flex items-center gap-3">
              <button type="button" disabled={loading || pagination.page <= 1}
                onClick={() => change({ page: pagination.page - 1 })}
                className="inline-flex items-center gap-1 py-2 font-semibold text-royal-700 disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button type="button" disabled={loading || pagination.page >= pagination.totalPages}
                onClick={() => change({ page: pagination.page + 1 })}
                className="inline-flex items-center gap-1 py-2 font-semibold text-royal-700 disabled:opacity-40">
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
      {selectedId && (
        <ApplicationDetails key={selectedId} id={selectedId} onClose={() => navigateList(status)} onSaved={refresh} />
      )}
    </div>
  );
}
