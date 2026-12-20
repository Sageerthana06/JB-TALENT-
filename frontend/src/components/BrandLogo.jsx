import officialLogo from '../assets/jb-talent-logo.jpg';

export default function BrandLogo({
  size = 'md',
  dark = false,
  showText = true,
  showTagline = false,
  showGroup = false,
  className = '',
}) {
  const sizeMap = {
    sm: 'h-10 w-10',
    md: 'h-12 w-12',
    lg: 'h-16 w-16',
    xl: 'h-24 w-24',
    hero: 'h-40 w-40 sm:h-48 sm:w-48',
  };

  const imageSize = sizeMap[size] || sizeMap.md;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className={`${imageSize} shrink-0 overflow-hidden rounded-full bg-white p-0.5 shadow-blue-glow ring-2 ${
          dark ? 'ring-gold-400/85' : 'ring-royal-300'
        }`}
      >
        <img
          src={officialLogo}
          alt="JB TALENT - Recruitment & Talent Solutions Official Logo"
          className="h-full w-full rounded-full object-contain"
        />
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight sm:text-xl">
              <span className={dark ? 'text-sky-400' : 'text-royal-600'}>JB</span>
              <span className={dark ? 'text-white' : 'text-navy-900'}>TALENT</span>
            </div>
            {showGroup && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                  dark
                    ? 'border-gold-400/40 bg-navy-950/70 text-gold-300'
                    : 'border-royal-200 bg-ice-100 text-royal-700'
                }`}
              >
                Powered by JB GROUP
              </span>
            )}
          </div>
          <span
            className={`mt-1 text-[10px] font-bold uppercase tracking-[0.16em] ${
              dark ? 'text-ice-200/85' : 'text-ink-muted'
            }`}
          >
            Recruitment &amp; Talent Solutions
          </span>
          {showTagline && (
            <span
              className={`mt-1 text-xs font-semibold italic ${
                dark ? 'text-gold-300' : 'text-royal-600'
              }`}
            >
              Connecting Talent. Building Futures.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
