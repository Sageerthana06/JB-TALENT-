import { X } from 'lucide-react';
import { useEffect } from 'react';

export default function PrivacyPolicyModal({ open, onClose, titleId = 'privacy-policy-title' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="portal-privacy-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="portal-privacy-modal">
        <div className="portal-privacy-head">
          <div>
            <p>JB TALENT HUB • Candidate Privacy Notice</p>
            <h2 id={titleId}>Privacy Policy &amp; Data Handling</h2>
          </div>
          <button type="button" aria-label="Close privacy policy" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="portal-privacy-body">
          <p>
            <strong>Controller:</strong> JB TALENT HUB (A Division of JB GROUP (PVT) LTD), First Floor, No. 71, Thirugnanasampanthar Street, Trincomalee, Sri Lanka.
          </p>
          <p>
            <strong>What We Collect:</strong> Personal contact details, qualifications, work history, skills, availability, cover letter, and uploaded CVs submitted through this recruitment portal.
          </p>
          <p>
            <strong>Access &amp; Security:</strong> Candidate data and CV uploads are accessible only to authorised JB TALENT HUB administrators and are never exposed publicly or sold to third parties.
          </p>
          <p>
            <strong>Contact:</strong> Email <a href="mailto:Jbtalentglobal@gmail.com">Jbtalentglobal@gmail.com</a> or WhatsApp <a href="tel:+447847431970">+44 7847 431970</a> to request updates or deletion of your application.
          </p>
        </div>
        <div className="portal-privacy-foot">
          <button type="button" className="bank-button gold-button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
