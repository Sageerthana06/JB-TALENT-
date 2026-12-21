const STATUS_STYLES = {
  New: {
    bg: 'bg-sky-50 border-sky-300',
    text: 'text-electric-700',
    dot: 'bg-sky-400',
  },
  Reviewing: {
    bg: 'bg-ice-100 border-royal-300',
    text: 'text-royal-700',
    dot: 'bg-royal-600',
  },
  Shortlisted: {
    bg: 'bg-brandpurple-50 border-brandpurple-200',
    text: 'text-brandpurple-700',
    dot: 'bg-brandpurple-600',
  },
  Interviewed: {
    bg: 'bg-gold-50 border-gold-300',
    text: 'text-gold-700',
    dot: 'bg-gold-500',
  },
  Rejected: {
    bg: 'bg-slate-100 border-slate-300',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  },
  Hired: {
    bg: 'bg-brandteal-50 border-brandteal-200',
    text: 'text-brandteal-700',
    dot: 'bg-brandteal-600',
  },
  // Job vacancy statuses preserved for AdminJobsPage
  Active: {
    bg: 'bg-brandteal-50 border-brandteal-200',
    text: 'text-brandteal-700',
    dot: 'bg-brandteal-600',
  },
  Closed: {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  },
  Draft: {
    bg: 'bg-gold-50 border-gold-300',
    text: 'text-gold-700',
    dot: 'bg-gold-500',
  },
};

export const APPLICATION_STATUSES = [
  'New',
  'Reviewing',
  'Shortlisted',
  'Interviewed',
  'Rejected',
  'Hired',
];

export const APPLICATION_STATUS_LABELS = {
  New: 'New',
  Reviewing: 'Under Review',
  Shortlisted: 'Shortlisted',
  Interviewed: 'Interview',
  Rejected: 'Rejected',
  Hired: 'Hired',
};

export function getApplicationStatusLabel(status) {
  return APPLICATION_STATUS_LABELS[status] || status;
}

export default function StatusBadge({ status }) {
  const canonicalStatus = status === 'Under Review'
    ? 'Reviewing'
    : status === 'Interview'
      ? 'Interviewed'
      : status;
  const style = STATUS_STYLES[canonicalStatus] || STATUS_STYLES.New;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {getApplicationStatusLabel(canonicalStatus)}
    </span>
  );
}
