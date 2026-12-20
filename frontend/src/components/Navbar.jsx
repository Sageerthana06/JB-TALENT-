import { ArrowRight, LockKeyhole, Menu, Phone, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import JobBankLogo from './JobBankLogo';

const links = [
  ['Home', '/'],
  ['Jobs', '/jobs'],
  ['Employers', '/#employers'],
  ['Candidates', '/#candidates'],
  ['Why JB TALENT', '/#why-choose'],
  ['How It Works', '/#process'],
  ['Contact', '/#contact'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [whyVisible, setWhyVisible] = useState(false);
  const [processVisible, setProcessVisible] = useState(false);
  const toggle = useRef(null);
  const location = useLocation();
  const current = location.pathname.startsWith('/apply') ? '/#candidates'
    : location.pathname.startsWith('/jobs') ? '/jobs' : location.pathname + location.hash;

  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    const why = document.getElementById('why-choose');
    const process = document.getElementById('process');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target.id === 'why-choose') setWhyVisible(entry.isIntersecting);
        if (entry.target.id === 'process') setProcessVisible(entry.isIntersecting);
      });
    }, { rootMargin: '-25% 0px -55% 0px' });
    if (why) observer.observe(why);
    if (process) observer.observe(process);
    return () => observer.disconnect();
  }, [location.pathname]);

  return (
    <header
      className="bank-header"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false);
          toggle.current.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="bank-width bank-nav">
        <Link to="/" aria-label="JB TALENT Job Bank home"><JobBankLogo /></Link>
        <button
          ref={toggle}
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="main-nav"
          className="nav-circle menu-toggle"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav id="main-nav" aria-label="Main" className={open ? 'is-open' : ''}>
          {links.map(([label, to]) => (
            <Link key={to} to={to} aria-current={(current === to || (whyVisible && to === '/#why-choose') || (processVisible && to === '/#process')) ? 'page' : undefined}>{label}</Link>
          ))}
          <Link className="menu-extra" to="/#categories">Categories</Link>
          <Link className="menu-extra" to="/admin/login"><LockKeyhole size={16} /> Admin Login</Link>
          <a className="menu-extra" href="tel:+447847431970"><Phone size={16} /> +44 7847 431970</a>
        </nav>
        <div className="nav-actions">
          <Link className="nav-circle admin-link" aria-label="Admin Login" title="Admin Login" to="/admin/login">
            <LockKeyhole size={18} />
          </Link>
          <Link className="bank-button gold-button" to="/apply">Apply Now <ArrowRight /></Link>
        </div>
      </div>
    </header>
  );
}
