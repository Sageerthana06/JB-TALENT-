import { BriefcaseBusiness, ChevronDown, ListFilter, MapPin, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function SearchSelect({ icon: Icon, name, label, options, value, onChange }) {
  return (
    <label className="search-field">
      <Icon />
      <select name={name} defaultValue={value || ''} aria-label={label} onChange={onChange}>
        <option value="">{label}</option>
        {value && !options.includes(value) && <option>{value}</option>}
        {options.map((item) => <option key={item}>{item}</option>)}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}

export default function JobSearch({ categories, types, params, homepage = false }) {
  const navigate = useNavigate();
  const keyword = 'Job title or keyword';
  const location = 'Location';

  const applyFilters = (event) => {
    event.preventDefault();
    const form = event.currentTarget.form || event.currentTarget;
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (value.trim() && value !== 'All') next.set(key, value.trim());
    }
    navigate({ pathname: '/jobs', search: next.toString() });
  };

  return (
    <form key={params?.toString()} className="vacancy-search" role="search" onSubmit={applyFilters}>
      <label className="search-field keyword-field">
        <BriefcaseBusiness />
        <input type="search" name="q" placeholder={keyword} aria-label={keyword} defaultValue={params?.get('q')} />
      </label>
      <label className="search-field">
        <MapPin />
        <input name="location" placeholder={location} aria-label={location} defaultValue={params?.get('location')} />
      </label>
      <SearchSelect icon={ListFilter} name="category" label="All sectors" options={categories}
        value={params?.get('category')} onChange={params ? applyFilters : undefined} />
      {types && (
        <SearchSelect icon={BriefcaseBusiness} name="type" label="All job types" options={types}
          value={params.get('type')} onChange={applyFilters} />
      )}
      <button className="bank-button gold-button" type="submit"><Search aria-hidden="true" />{homepage ? 'Search' : 'Search Jobs'}</button>
    </form>
  );
}
