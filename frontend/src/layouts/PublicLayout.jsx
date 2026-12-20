import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { HomeHeader, HomeFooter } from '../components/HomeBranding';
import WhatsAppFloatingButton from '../components/WhatsAppFloatingButton';

export default function PublicLayout() {
  const { pathname, hash, key } = useLocation();
  const layout = useRef(null);

  // Keep the first screen and anchor offsets in sync when fonts or the menu size change.
  useLayoutEffect(() => {
    const shell = layout.current;
    const header = shell.querySelector('header');
    const measure = () => shell.style.setProperty('--bar', header.offsetHeight + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: pathname === '/' ? 'auto' : 'instant' });
    }
  }, [pathname, hash, key]);

  return (
    <div ref={layout} className={pathname === '/' ? 'bank corporate-home' : 'bank'}>
      <a className="skip-nav" href="#content">Skip to content</a>
      <HomeHeader />
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <HomeFooter />
      <WhatsAppFloatingButton />
    </div>
  );
}
