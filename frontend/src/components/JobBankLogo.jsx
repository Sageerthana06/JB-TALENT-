import { Star } from 'lucide-react';
import { useId } from 'react';

export default function JobBankLogo() {
  const gold = useId();
  return (
    <span className="bank-logo">
      <svg viewBox="0 0 80 71" aria-hidden="true">
        <defs>
          <linearGradient id={gold} x2="1" y2=".8">
            <stop stopColor="#ffe996" />
            <stop offset=".45" stopColor="#ffba00" />
            <stop offset=".7" stopColor="#ffe071" />
            <stop offset="1" stopColor="#e29605" />
          </linearGradient>
        </defs>
        <g fill={`url(#${gold})`}>
          <circle cx="40" cy="7" r="5.7" />
          <circle cx="22" cy="20" r="5.1" />
          <circle cx="58" cy="20" r="5.1" />
          <path d="M0 18q16 8 33 12L13 68c4-22 7-30-13-50Zm80 0Q64 26 47 30l20 38c-4-22-7-30 13-50Z" />
          <path d="M32 27q2-12 8-12t8 12l16-2Q38 40 19 62l12-28-15-9Z" />
          <path d="m45 37 6-4 10 29-20-21Z" />
        </g>
        <path fill="#b9710e" d="m19 62 12-28 3 9zm42 0L45 37l-4 4Z" opacity=".62" />
      </svg>
      <span>
        <strong>JB TALENT</strong>
        <span className="bank-logo-sub">Job Bank</span>
        <span className="bank-stars" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} fill="currentColor" />)}
        </span>
      </span>
    </span>
  );
}
