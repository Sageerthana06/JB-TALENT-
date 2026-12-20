export function WhatsAppIcon() {
  return (
    <svg className="whatsapp-icon" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5.2 23.3A13 13 0 1 1 10 27.6L3.2 29.4Z" fill="var(--wa-fill, #19bc49)" stroke="white" strokeWidth="2.1" />
      <path fill="white" d="M10.1 9.1c.5-.5 1.9-.4 2.2.1l1.9 4.2c.3.7-.4 1.4-1.2 2.1-.4.4-.4.6 0 1.2 1.2 1.8 2.9 3.1 4.6 3.9.6.3.9.1 1.2-.3l1.5-1.9c.3-.4.6-.5 1.1-.3l3.4 1.7c.5.2.5.6.4 1.2-.3 2.1-2.5 3.5-4.6 3.4-4.5-.3-12.8-7.1-12.5-12 .1-1.1.7-2.4 2-3.3Z" />
    </svg>
  );
}

export default function WhatsAppFloatingButton() {
  return (
    <a
      className="floating-whatsapp"
      href={window.JBSite.whatsappUrl}
      aria-label="Chat with JB TALENT on WhatsApp"
      target="_blank"
      rel="noopener noreferrer"
    >
      <WhatsAppIcon />
    </a>
  );
}
