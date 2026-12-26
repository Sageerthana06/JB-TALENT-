import {
  ArrowRight, ArrowUpRight, Award, BriefcaseBusiness, CodeXml, FilePenLine, FileText, Globe2,
  GraduationCap, HardHat, HeartPulse, Hotel, Landmark, Lightbulb, LockKeyhole, Scissors,
  ShieldCheck, ShoppingBag, Target, TrendingUp, Truck, UsersRound,
  Compass, Sparkles, UserCheck, Search, ClipboardCheck, CheckCircle2,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApplicationSection } from './ApplicationPage';
import VacancyResults from '../../components/VacancyResults';
import HeroArt from '../../components/HeroArt';
import JobSearch from '../../components/JobSearch';
import { highlights, values } from '../../data/jobs';
import { useVacancies } from '../../services/useVacancies';
import { whyChoose } from '../../data/whyChoose';
import { processSteps } from '../../data/process';

const icons = {
  users: UsersRound, briefcase: BriefcaseBusiness, globe: Globe2, growth: TrendingUp,
  shield: ShieldCheck, award: Award, idea: Lightbulb, lock: LockKeyhole,
};

const OFFICIAL_CATEGORIES = [
  'Human Resources',
  'Business Development',
  'Business Administration',
  'Office Support',
  'Fashion & Tailoring',
  'Information Technology',
  'Management & Leadership',
  'Marketing & Sales',
];

const sectorIcons = {
  'Human Resources': UsersRound,
  'Business Development': TrendingUp,
  'Business Administration': BriefcaseBusiness,
  'Office Support': FileText,
  'Fashion & Tailoring': Scissors,
  'Information Technology': CodeXml,
  'Management & Leadership': Compass,
  'Marketing & Sales': ShoppingBag,
  'Administration & Operations': BriefcaseBusiness,
  'Apparel & Tailoring': Award,
  IT: CodeXml, Hospitality: Hotel, Finance: Landmark, Sales: ShoppingBag,
  Healthcare: HeartPulse, Construction: HardHat, Education: GraduationCap, Logistics: Truck,
};

function useRevealObserver(ref, selector) {
  useLayoutEffect(() => {
    const items = [...(ref.current?.querySelectorAll(selector) || [])];
    if (!items.length) return undefined;
    const revealAll = () => items.forEach((item) => item.classList.add('is-visible'));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      revealAll();
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    items.forEach((item) => observer.observe(item));
    const vh = window.innerHeight || document.documentElement.clientHeight;
    items.forEach((item) => {
      const rect = item.getBoundingClientRect();
      if (rect.top < vh * 1.05 && rect.bottom >= 0) {
        item.classList.add('is-visible');
        observer.unobserve(item);
      }
    });
    const timer = setTimeout(revealAll, 1200);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref, selector]);
}

function Hero({ categories, error, retry }) {
  return (
    <section className="home-hero" id="home" tabIndex={-1} aria-labelledby="career-headline">
      <div className="hero-stage">
        <div className="bank-width home-introduction">
          <p className="eyebrow">JB TALENT HUB • Connecting Talent. Building Futures.</p>
          <h1 id="career-headline">
            Discover <em>Opportunities.</em> Build Your <span>Future.</span>
          </h1>
          <p className="home-description">
            Professional Recruitment &amp; Career Development — Connecting talented individuals with meaningful career opportunities, supporting professional development and helping businesses build exceptional teams. Powered by JB GROUP.
          </p>
        </div>
        <HeroArt />
        <div className="bank-width home-actions" id="candidates">
          <Link className="bank-button gold-button" to="/jobs">
            Explore Vacancies <ArrowRight aria-hidden="true" />
          </Link>
          <Link className="bank-button glass-button" to="/#apply">
            <FilePenLine aria-hidden="true" /> Submit Application
          </Link>
        </div>
        <div className="bank-width home-find">
          <JobSearch homepage categories={categories} />
          {error && (
            <p role="alert">
              Sectors couldn’t load. <button type="button" onClick={retry}>Try again</button>
            </p>
          )}
        </div>
      </div>
      <div className="highlight-strip">
        <ul className="bank-width highlight-list" aria-label="Recruitment services">
          {highlights.map(([icon, title, subtitle]) => {
            const Icon = icons[icon];
            return <li key={title}><Icon aria-hidden="true" /><span>{title} <br />{subtitle}</span></li>;
          })}
        </ul>
      </div>
    </section>
  );
}

function Categories({ categories, jobs, loading, error, retry }) {
  const displayCategories = import.meta.env.VITE_USE_SAMPLE_DATA === 'true'
    ? categories
    : [
        ...OFFICIAL_CATEGORIES,
        ...categories.filter((name) => !OFFICIAL_CATEGORIES.includes(name)),
      ];
  return (
    <section id="categories" tabIndex={-1} className="bank-width home-section" aria-labelledby="categories-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Job categories</p>
          <h2 id="categories-title">Browse by sector</h2>
        </div>
        <Link to="/jobs">View all jobs <ArrowRight aria-hidden="true" /></Link>
      </div>
      {loading ? <p role="status">Loading sectors…</p> : error ? (
        <p role="alert">Sectors couldn’t load. <button onClick={retry}>Try again</button></p>
      ) : (
        <div className="category-grid">
          {displayCategories.map((name) => {
            const Icon = sectorIcons[name] || BriefcaseBusiness;
            const count = jobs.filter((job) => job.category === name).length;
            return (
              <Link key={name} to={`/jobs?category=${encodeURIComponent(name)}`}>
                <Icon aria-hidden="true" />
                <span><strong>{name}</strong>{count} {count === 1 ? 'open role' : 'open roles'}</span>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

const whyIcons = { globe: Globe2, shield: ShieldCheck, userCheck: UserCheck, sparkles: Sparkles, compass: Compass, users: UsersRound };

function WhyChoose() {
  const ref = useRef(null);
  useRevealObserver(ref, '.why-card');
  return (
    <section id="why-choose" ref={ref} tabIndex={-1} className="why-choose jb-cards" aria-labelledby="why-choose-title">
      <div className="bank-width">
        <div className="why-heading">
          <p className="why-label">WHY CHOOSE JB TALENT HUB</p>
          <h2 id="why-choose-title">Why Choose JB TALENT HUB</h2>
          <p>Connecting talented professionals with verified career opportunities through ethical, structured and responsive recruitment.</p>
        </div>
        <div className="why-grid">
          {whyChoose.map((card, index) => {
            const Icon = whyIcons[card.icon];
            return (
              <article key={card.title} className="why-card why-fade" style={{ transitionDelay: `${index * 80}ms` }}>
                <div className={`tile-icon ${card.color}`} aria-hidden="true"><Icon aria-hidden="true" /></div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const processIcons = { search: Search, clipboard: ClipboardCheck, users: UsersRound, checkCircle: CheckCircle2 };

function Process() {
  const ref = useRef(null);
  useRevealObserver(ref, '.process-card');
  return (
    <section id="process" ref={ref} tabIndex={-1} className="process-section jb-cards" aria-labelledby="process-title">
      <div className="bank-width">
        <div className="process-heading">
          <h2 id="process-title">Recruitment Process</h2>
          <p>A transparent, structured pathway designed to guide candidates from initial application through final placement.</p>
        </div>
        <ol className="process-list">
          {processSteps.map((step, index) => {
            const Icon = processIcons[step.icon];
            return (
              <li className="process-card process-fade" style={{ transitionDelay: `${index * 100}ms` }} key={step.number}>
                <div className="process-card-top"><span className={`tile-icon ${step.gradient}`} aria-hidden="true"><Icon aria-hidden="true" /></span><span className="step-number" aria-hidden="true">{step.number}</span></div>
                <h3>{step.title}</h3><p>{step.description}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function RecruitmentCards({ id }) {
  if (id === 'why-choose') return <WhyChoose />;
  if (id === 'process') return <Process />;
  const ref = useRef(null);
  useLayoutEffect(() => window.JBSite.renderCards(ref.current), []);
  return <section id={id} ref={ref} tabIndex={-1} className="jb-cards" />;
}

function Purpose() {
  const ref = useRef(null);
  useRevealObserver(ref, '.purpose-card');
  return (
    <section ref={ref} className="bank-width home-section" aria-label="Vision and values">
        <div className="purpose-grid">
          <article className="purpose-card purpose-fade">
            <h3><Target aria-hidden="true" /> Our Vision</h3>
            <p>To connect talented individuals with the right opportunities and build a skilled workforce that drives success for businesses and communities.</p>
          </article>
          <article className="purpose-card purpose-fade">
            <h3>Our Values</h3>
            <ul className="value-list">
              {values.map(([icon, name]) => {
                const Icon = icons[icon];
                return <li key={name}><Icon aria-hidden="true" />{name}</li>;
              })}
            </ul>
          </article>
        </div>
    </section>
  );
}

export default function HomePage() {
  const vacancies = useVacancies();
  const [selectedCategory, setSelectedCategory] = useState('');
  const visibleJobs = selectedCategory
    ? vacancies.jobs.filter((job) => job.category === selectedCategory)
    : vacancies.jobs;
  return (
    <>
      <Hero {...vacancies} />
      <Purpose />
      <section id="jobs" className="bank-width vacancy-list" tabIndex={-1} aria-label="Jobs">
        <div className="sort-bar">
          <h2>Explore Roles</h2>
          <Link to="/jobs">View all jobs</Link>
        </div>
        {vacancies.categories.length > 0 && (
          <div className="vacancy-filter-pills" role="group" aria-label="Filter vacancies by category">
            <button
              type="button"
              className="vacancy-filter-pill"
              aria-pressed={selectedCategory === ''}
              onClick={() => setSelectedCategory('')}
            >
              All Roles
            </button>
            {vacancies.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="vacancy-filter-pill"
                aria-pressed={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
        <VacancyResults
          {...vacancies}
          jobs={visibleJobs.slice(0, 9)}
          resetFilters={selectedCategory ? () => setSelectedCategory('') : undefined}
        />
      </section>
      <Categories {...vacancies} />
      <RecruitmentCards id="why-choose" />
      <div className="process-band"><RecruitmentCards id="process" /></div>
      <ApplicationSection {...vacancies} />
    </>
  );
}
