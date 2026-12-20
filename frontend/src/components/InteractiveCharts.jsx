import { useState } from 'react';

export function InteractiveTrendChart({ data = [] }) {
  const [activeMetric, setActiveMetric] = useState('all');
  const [hoveredIdx, setHoveredIdx] = useState(data.length > 0 ? data.length - 1 : null);

  const hasData = Array.isArray(data) && data.length > 0;
  const maxVal = hasData
    ? Math.max(
        1,
        ...data.map((d) => {
          if (activeMetric === 'shortlisted') return d.shortlisted || 0;
          if (activeMetric === 'interview') return d.interview || 0;
          if (activeMetric === 'hired') return d.hired ?? d.selected ?? 0;
          return d.applications || 0;
        })
      )
    : 1;

  const activeItem =
    hasData && hoveredIdx !== null && data[hoveredIdx]
      ? data[hoveredIdx]
      : hasData
        ? data[data.length - 1]
        : null;

  const seriesTabs = [
    { key: 'all', label: 'All Metrics' },
    { key: 'applications', label: 'Applications' },
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'interview', label: 'Interview' },
    { key: 'hired', label: 'Hired' },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-extrabold text-ink">
            Recruitment Velocity &amp; Outcomes
          </h3>
          <p className="text-xs text-ink-muted">
            Monthly application volume and progression across pipeline stages
          </p>
        </div>

        {hasData && (
          <div className="flex flex-wrap gap-1 rounded-xl bg-softbg p-1">
            {seriesTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveMetric(tab.key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
                  activeMetric === tab.key
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'text-ink-muted hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!hasData ? (
        <div className="mt-8 flex h-56 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-softbg px-6 text-center text-sm font-semibold text-ink-muted">
          No monthly recruitment activity recorded yet. Charts populate automatically from real
          applications.
        </div>
      ) : (
        <>
          {activeItem && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ice-200 bg-softbg px-4 py-3 text-xs">
              <span className="font-extrabold text-navy-900">
                Period: <span className="text-electric-600">{activeItem.month}</span>
              </span>
              <div className="flex flex-wrap items-center gap-4 font-bold">
                <span className="inline-flex items-center gap-1.5 text-electric-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-electric-600" />
                  {activeItem.applications || 0} Applications
                </span>
                <span className="inline-flex items-center gap-1.5 text-brandpurple-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brandpurple-600" />
                  {activeItem.shortlisted || 0} Shortlisted
                </span>
                <span className="inline-flex items-center gap-1.5 text-gold-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-gold-500" />
                  {activeItem.interview || 0} Interview
                </span>
                <span className="inline-flex items-center gap-1.5 text-brandteal-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brandteal-600" />
                  {activeItem.hired ?? activeItem.selected ?? 0} Hired
                </span>
              </div>
            </div>
          )}

          <div className="mt-6 grid h-60 grid-cols-6 items-end gap-2 border-b border-slate-200 pb-3 sm:gap-4">
            {data.map((item, idx) => {
              const isHovered = hoveredIdx === idx;
              const appPct = Math.max(4, Math.round(((item.applications || 0) / maxVal) * 100));
              const shortPct = Math.max(4, Math.round(((item.shortlisted || 0) / maxVal) * 100));
              const intPct = Math.max(4, Math.round(((item.interview || 0) / maxVal) * 100));
              const hiredVal = item.hired ?? item.selected ?? 0;
              const hiredPct = Math.max(4, Math.round((hiredVal / maxVal) * 100));

              return (
                <button
                  key={item.month}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                  className={`group flex h-full flex-col items-center justify-end rounded-xl px-1 pt-2 transition-colors focus:outline-none ${
                    isHovered ? 'bg-ice-100/70' : 'hover:bg-softbg'
                  }`}
                >
                  <div className="flex h-44 w-full items-end justify-center gap-0.5 sm:gap-1">
                    {(activeMetric === 'all' || activeMetric === 'applications') && (
                      <div
                        className={`w-2 rounded-t-md bg-gradient-to-t from-royal-700 to-electric-500 transition-all duration-300 sm:w-2.5 ${
                          isHovered ? 'scale-y-105 brightness-110' : 'opacity-90'
                        }`}
                        style={{ height: `${item.applications ? appPct : 0}%` }}
                      />
                    )}
                    {(activeMetric === 'all' || activeMetric === 'shortlisted') && (
                      <div
                        className={`w-2 rounded-t-md bg-gradient-to-t from-brandpurple-700 to-brandpurple-500 transition-all duration-300 sm:w-2.5 ${
                          isHovered ? 'scale-y-105 brightness-110' : 'opacity-90'
                        }`}
                        style={{ height: `${item.shortlisted ? shortPct : 0}%` }}
                      />
                    )}
                    {(activeMetric === 'all' || activeMetric === 'interview') && (
                      <div
                        className={`w-2 rounded-t-md bg-gradient-to-t from-gold-600 to-gold-400 transition-all duration-300 sm:w-2.5 ${
                          isHovered ? 'scale-y-105 brightness-110' : 'opacity-90'
                        }`}
                        style={{ height: `${item.interview ? intPct : 0}%` }}
                      />
                    )}
                    {(activeMetric === 'all' || activeMetric === 'hired') && (
                      <div
                        className={`w-2 rounded-t-md bg-gradient-to-t from-brandteal-700 to-brandteal-500 transition-all duration-300 sm:w-2.5 ${
                          isHovered ? 'scale-y-105 brightness-110' : 'opacity-90'
                        }`}
                        style={{ height: `${hiredVal ? hiredPct : 0}%` }}
                      />
                    )}
                  </div>
                  <span
                    className={`mt-2 text-xs font-bold ${
                      isHovered ? 'text-electric-600' : 'text-ink-muted'
                    }`}
                  >
                    {item.month}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function InteractivePipelineDonut({ kpis }) {
  const [hoveredKey, setHoveredKey] = useState(null);

  const segments = [
    {
      key: 'New',
      label: 'New',
      value: kpis?.newApplications || 0,
      color: '#38BDF8',
      badge: 'bg-sky-400',
    },
    {
      key: 'Under Review',
      label: 'Under Review',
      value: kpis?.underReview || 0,
      color: '#1455B8',
      badge: 'bg-royal-600',
    },
    {
      key: 'Shortlisted',
      label: 'Shortlisted',
      value: kpis?.shortlisted || 0,
      color: '#7C3AED',
      badge: 'bg-brandpurple-600',
    },
    {
      key: 'Interview',
      label: 'Interview',
      value: kpis?.interview || 0,
      color: '#E5B84B',
      badge: 'bg-gold-400',
    },
    {
      key: 'Hired',
      label: 'Hired',
      value: kpis?.hired ?? kpis?.selected ?? 0,
      color: '#0D9488',
      badge: 'bg-brandteal-600',
    },
    {
      key: 'Rejected',
      label: 'Rejected',
      value: kpis?.rejected || 0,
      color: '#94A3B8',
      badge: 'bg-slate-400',
    },
  ];

  const totalApplications =
    kpis?.totalApplications ??
    kpis?.totalApplicants ??
    segments.reduce((sum, seg) => sum + seg.value, 0);
  const denominator = Math.max(1, totalApplications);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const activeSegment = segments.find((s) => s.key === hoveredKey) || null;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
      <h3 className="text-base font-extrabold text-ink">6-Stage Pipeline Distribution</h3>
      <p className="text-xs text-ink-muted">Hover a ring segment or legend item for stage share</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#F1F5F9"
              strokeWidth="16"
            />
            {totalApplications > 0 &&
              segments.map((seg) => {
                const segLen = (seg.value / denominator) * circumference;
                const dashArray = `${segLen} ${circumference - segLen}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segLen;
                const isHighlighted = hoveredKey === seg.key;

                return (
                  <circle
                    key={seg.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={isHighlighted ? 20 : 16}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    className="cursor-pointer transition-all duration-300"
                    onMouseEnter={() => setHoveredKey(seg.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  />
                );
              })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-extrabold text-ink">
              {activeSegment ? activeSegment.value : totalApplications}
            </span>
            <span className="max-w-[88px] truncate text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              {activeSegment ? activeSegment.label : 'Total'}
            </span>
          </div>
        </div>

        <div className="grid min-w-0 flex-[1_1_180px] grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {segments.map((seg) => {
            const pct = totalApplications > 0 ? Math.round((seg.value / totalApplications) * 100) : 0;
            const isHovered = hoveredKey === seg.key;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-1.5 text-xs transition-all ${
                  isHovered
                    ? 'border-royal-300 bg-ice-100/70 shadow-sm'
                    : 'border-slate-100 bg-softbg'
                }`}
              >
                <span className="flex items-center gap-2 font-bold text-ink">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.badge}`} />
                  {seg.label}
                </span>
                <span className="font-extrabold text-navy-900">
                  {seg.value} <span className="font-semibold text-ink-subtle">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
