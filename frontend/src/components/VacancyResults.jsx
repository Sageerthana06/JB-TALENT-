import { ArrowRight, RefreshCw, SearchX, WifiOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import JobCard from './JobCard';
import jobSearchArt from '../assets/job-search.svg';

export default function VacancyResults({ jobs, loading, error, retry, resetFilters }) {
  const gridRef = useRef(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const cards = [...grid.querySelectorAll('.vacancy-reveal')];
    if (!cards.length) return undefined;

    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px 40px 0px' });

    cards.forEach((card) => observer.observe(card));
    const raf = requestAnimationFrame(() => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        if (rect.top < vh * 1.05 && rect.bottom >= 0) {
          card.classList.add('is-visible');
          observer.unobserve(card);
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [jobs]);

  if (loading) {
    return (
      <div className="vacancy-grid" role="status" aria-busy="true" aria-label="Loading vacancies">
        {[1, 2, 3].map((number) => (
          <div className="vacancy-skeleton" aria-hidden="true" key={number}>
            <span /><span /><span /><span /><span />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="vacancy-message" role="alert">
        <WifiOff size={36} />
        <div>
          <h3>Unable to load vacancies. Please try again.</h3>
        </div>
        <button type="button" onClick={retry} className="bank-button navy-button">
          <RefreshCw /> Try Again
        </button>
      </div>
    );
  }

  if (!jobs.length) {
    return (
      <div className="vacancy-message" role="status">
        {resetFilters ? <SearchX size={42} /> : <img src={jobSearchArt} alt="" loading="lazy" width="150" height="116" />}
        <div>
          <h3>{resetFilters ? 'No jobs match your search' : 'No vacancies available right now'}</h3>
          <p>{resetFilters
            ? ''
            : 'New opportunities are published regularly. Submit your CV to our General Talent Pool and we will contact you when a suitable role opens.'}</p>
        </div>
        {resetFilters ? (
          <button type="button" onClick={resetFilters} className="bank-button navy-button">
            <RefreshCw /> Clear filters
          </button>
        ) : (
          <Link to="/apply" className="bank-button navy-button">Submit Your CV <ArrowRight /></Link>
        )}
      </div>
    );
  }

  return (
    <div ref={gridRef} className="vacancy-grid">
      {jobs.map((job, idx) => <JobCard key={job.id} job={job} index={idx} />)}
    </div>
  );
}
