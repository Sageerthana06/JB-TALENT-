import { LockKeyhole, Phone, Globe2, Mail, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCategories } from '../services/api';
import JobBankLogo from './JobBankLogo';
import PrivacyPolicyModal from './PrivacyPolicyModal';

export default function Footer() {
  const [categories, setCategories] = useState([]);
  const [privacyOpen, setPrivacyOpen] = useState(false);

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
            <p className="bank-tagline">A Division of JB GROUP (PVT) LTD</p>
            <p className="mt-1 text-xs text-ice-200/90">Connecting Talent. Building Futures.</p>
          </div>
          <nav aria-label="Quick links">
            <h3>Quick Links</h3>
            <Link to="/">Home</Link>
            <Link to="/#why-choose">Why JB TALENT HUB</Link>
            <Link to="/#process">Recruitment Process</Link>
            <button type="button" className="text-left text-inherit hover:text-gold-300" onClick={() => setPrivacyOpen(true)}>Privacy Policy</button>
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
            <h3>Headquarters</h3>
            <p className="text-xs leading-relaxed text-ice-200/90">
              <MapPin size={14} className="inline-block mr-1 text-gold-400" />
              First Floor, No. 71, Thirugnanasampanthar Street, Trincomalee, Sri Lanka.
            </p>
            <a href="tel:+447847431970" className="mt-2">Discuss a Vacancy</a>
          </nav>
          <div>
            <h3>Contact Us</h3>
            <a href="tel:+447847431970"><Phone size={16} /> +44 7847 431970</a>
            <a href="mailto:Jbtalentglobal@gmail.com"><Mail size={16} /> Jbtalentglobal@gmail.com</a>
            <p className="footer-region"><Globe2 size={17} /> From Trincomalee to the World</p>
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
          <p>© {new Date().getFullYear()} JB TALENT HUB — A Division of JB GROUP (PVT) LTD. All rights reserved.</p>
          <p>Build • Lead • Inspire | <strong>Since 2021</strong></p>
        </div>
      </div>
      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} titleId="footer-privacy-title" />
    </footer>
  );
}
