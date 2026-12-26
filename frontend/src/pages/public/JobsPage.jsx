import { ArrowRight, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import JobSearch from '../../components/JobSearch';
import VacancyResults from '../../components/VacancyResults';
import { useVacancies } from '../../services/useVacancies';

export default function JobsPage() {
  const [params, setParams] = useSearchParams();
  const [sortBy, setSortBy] = useState('newest');
  const result = useVacancies(params);
  const filtered = ['q', 'location', 'type', 'category'].some((key) => params.get(key) && params.get(key) !== 'All');
  const resetFilters = () => {
    setSortBy('newest');
    setParams({});
  };
  const jobs = sortBy === 'featured'
    ? [...result.jobs].sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
    : result.jobs;

  return (
    <div className="directory">
      <section className="bank-banner">
        <div className="bank-width">
          <div className="bank-heading">
            <div>
              <p className="bank-kicker">JB TALENT Job Bank</p>
              <h1>Explore <span>Job Vacancies</span></h1>
              <p>Search by skill, location, sector or job type.</p>
            </div>
            <Link className="bank-button glass-button" to="/apply">Submit Your CV <ArrowRight /></Link>
          </div>
          <JobSearch categories={result.categories} types={result.types} params={params} />
        </div>
      </section>
      <section className="bank-width vacancy-list" aria-label="Search results">
        {result.categories.length > 0 && (
          <div className="vacancy-filter-pills" role="group" aria-label="Filter by category">
            <button
              type="button"
              className="vacancy-filter-pill"
              aria-pressed={!params.get('category')}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('category');
                setParams(next);
              }}
            >
              All Roles
            </button>
            {result.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="vacancy-filter-pill"
                aria-pressed={params.get('category') === cat}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.set('category', cat);
                  setParams(next);
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
        {!result.loading && !result.error && jobs.length > 0 && (
          <div className="sort-bar">
            <h2>{jobs.length} {jobs.length === 1 ? 'vacancy' : 'vacancies'}</h2>
            {filtered && (
              <button onClick={resetFilters} type="button"><RotateCcw size={15} /> Reset Filters</button>
            )}
            <label>
              Sort by
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Most Recent</option>
                <option value="featured">Featured First</option>
              </select>
            </label>
          </div>
        )}
        <VacancyResults {...result} jobs={jobs} resetFilters={filtered ? resetFilters : undefined} />
      </section>
    </div>
  );
}
