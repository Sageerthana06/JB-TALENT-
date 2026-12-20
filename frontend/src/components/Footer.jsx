import { LockKeyhole, Phone, Globe2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCategories } from '../services/api';
import JobBankLogo from './JobBankLogo';

export default function Footer() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    fetchCategories().then(({ categories }) => {
      if (active) setCategories(categories.filter((category) => category.count > 0).slice(0, 6));
    }).catch(() => {
      if (active) setCategories([]);
    });
    return () => { active = false; };
  }, []);

  return (
    <footer className="bank-footer" id="contact">
      <div className="bank-width">
        <div className="footer-grid">
          <div>
            <Link to="/"><JobBankLogo /></Link>
            <p className="bank-tagline">Build Your Career • Grow Together</p>
          </div>
          <nav aria-label="Quick links">
            <h3>Quick Links</h3>
            <Link to="/">Home</Link>
            <Link to="/#why-choose">Why JB TALENT</Link>
            <Link to="/#process">How It Works</Link>
            <Link to="/admin/login"><LockKeyhole size={13} /> Admin Login</Link>
          </nav>
          <nav aria-label="Job seeker links">
            <h3>Job Seekers</h3>
            <Link to="/jobs">Search Jobs</Link>
            <Link to="/#categories">Job Categories</Link>
            <Link to="/apply">Submit Your CV</Link>
            <Link to="/#candidates">Candidate Support</Link>
          </nav>
          <nav aria-label="Employer links">
            <h3>Employers</h3>
            <Link to="/#employers">Recruitment Services</Link>
            <a href="tel:+447847431970">Discuss a Vacancy</a>
          </nav>
          <div>
            <h3>Contact Us</h3>
            <a href="tel:+447847431970"><Phone size={16} /> +44 7847 431970</a>
            <p className="footer-region"><Globe2 size={17} /> Sri Lanka &amp; UK</p>
          </div>
        </div>
        {categories.length > 0 && (
          <nav className="footer-sectors" aria-label="Recruitment sectors">
            <strong>Recruitment Sectors</strong>
            {categories.map(({ name }) => (
              <Link key={name} to={`/jobs?category=${encodeURIComponent(name)}`}>{name}</Link>
            ))}
          </nav>
        )}
        <div className="footer-base">
          <p>© {new Date().getFullYear()} JB TALENT. All rights reserved.</p>
          <p>Powered by <strong>JB GROUP</strong></p>
        </div>
      </div>
    </footer>
  );
}
