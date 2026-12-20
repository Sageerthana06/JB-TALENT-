import { ArrowRight, RefreshCw, SearchX, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import JobCard from './JobCard';
import jobSearchArt from '../assets/job-search.svg';

export default function VacancyResults({ jobs, loading, error, retry, resetFilters }) {
  if (loading) {
    return (
      <div className="vacancy-grid" role="status" aria-busy="true" aria-label="Loading vacancies">
        {[1, 2, 3, 4].map((number) => (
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
    <div className="vacancy-grid">
      {jobs.map((job) => <JobCard key={job.id} job={job} />)}
    </div>
  );
}
