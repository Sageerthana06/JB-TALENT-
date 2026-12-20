import { ChevronDown, Globe, Mail, MapPin } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logo from '../assets/jb-talent-logo.jpg';
import { WhatsAppIcon } from './WhatsAppFloatingButton';

const address = 'First Floor, No. 71, Thiruganasampanthar Street, Trincomalee, Sri Lanka';
const { whatsappUrl, phone } = window.JBSite;
const email = 'Jbtalentglobal@gmail.com';

function LanguagePicker({ language, onChange }) {
  return (
    <label className="language-picker">
      <Globe aria-hidden="true" />
      <select aria-label="Language" value={language} onChange={(e) => onChange(e.target.value)}>
        <option value="en" lang="en">EN</option>
        <option value="si" lang="si">සිං</option>
        <option value="ta" lang="ta">தமிழ்</option>
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}

export function HomeHeader() {
  const ref = useRef(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => window.JBSite.mountHeader(ref.current, {
    home: '/', logo, current: pathname.split('/')[1],
  }), [pathname]);
  return <header ref={ref} className="masthead" />;
}

function LightTrails() {
  return (
    <svg className="light-trails" viewBox="0 0 1200 110" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="trail">
          <stop stopColor="#ff9c05" stopOpacity=".18" />
          <stop offset=".15" stopColor="#fff2b6" />
          <stop offset=".47" stopColor="#f9ae20" />
          <stop offset="1" stopColor="#d6721f" stopOpacity="0" />
        </linearGradient>
        <g id="rays">
          <path d="M-5 4 Q80 82 375 118 Q117 105 -5 19Z" fill="url(#trail)" />
          <path d="M-10 0 Q119 90 438 96 M-20 10 Q92 108 265 124" fill="none" stroke="url(#trail)" strokeWidth="1.4" />
          <path d="M-8 60 Q73 98 245 126" fill="none" stroke="#125ff6" strokeWidth="2" />
        </g>
      </defs>
      <use href="#rays" />
      <use href="#rays" transform="translate(1200 0) scale(-1 1)" />
    </svg>
  );
}

export function HomeFooter() {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem('jb-language') || 'en'; } catch { return 'en'; }
  });
  useEffect(() => {
    try { localStorage.setItem('jb-language', language); } catch { /* In-memory selection only. */ }
  }, [language]);
  return (
    <footer className="corporate-footer" id="contact">
      <address className="bank-width office-contacts" id="employers">
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">
          <span className="contact-symbol"><MapPin /></span>
          <span><strong>JB GROUP Headquarters</strong>{address}.</span>
        </a>
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <span className="contact-symbol"><WhatsAppIcon /></span>
          <span><strong>Founder’s WhatsApp</strong><b>{phone}</b></span>
        </a>
        <a href={`mailto:${email}`}>
          <span className="contact-symbol"><Mail /></span>
          <span><strong>Recruitment Email</strong>{email}</span>
        </a>
      </address>
      <div className="footer-tools">
        <Link to="/admin/login">Admin</Link>
        <LanguagePicker language={language} onChange={setLanguage} />
      </div>
      <div className="home-signature">
        <LightTrails />
        <strong>From Trincomalee to the World</strong>
        <span>Build <b>•</b> Lead <b>•</b> Inspire <i>|</i> Since 2021</span>
      </div>
    </footer>
  );
}
