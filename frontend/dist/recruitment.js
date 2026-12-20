// Shared by the standalone pages and the React public layout. No network dependencies.
(() => {
  'use strict';

  const phone = '+44 7847 431970';
  const digits = phone.replace(/\D/g, '');
  const greeting = 'Hello JB TALENT Team, I am interested in your recruitment services. Please provide more information.';
  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;

  const paths = {
    phone: 'M14 2a9 9 0 0 1 8 8m-8-4a5 5 0 0 1 4 4M5 3H3a1 1 0 0 0-1 1c1 10 8 17 18 18a1 1 0 0 0 1-1v-4l-5-2-2 2a19 19 0 0 1-7-7l2-2-2-5Z',
    briefcase: 'M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM8 21V5q0-2 2-2h4q2 0 2 2v16',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    back: 'M20 12H4m7 7-7-7 7-7',
    menu: 'M3 6h18M3 12h18M3 18h18',
    close: 'm5 5 14 14M5 19 19 5',
    plus: 'M4 12h16M12 4v16',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    clipboard: 'M9 4H6q-2 0-2 2v14q0 2 2 2h12q2 0 2-2V6q0-2-2-2h-3M9 2h6v4H9ZM9 14l2 2 5-5',
    users: 'M2 21v-2a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4v2M22 21v-2a4 4 0 0 0-2.6-3.8M17 3a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    user: 'M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    check: 'm5 12 5 5 9-10',
    checkCircle: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8.5 12l2.5 2.5 5-5',
    earth: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM3 11h4l3 3v3l2 2v3M7 4l3 2v2l2 2h2l2-2h5m1 6h-5l-2 2 1 5',
    shield: 'M12 2q5 3 8 3v7q0 7-8 10-8-3-8-10V5q3 0 8-3ZM9 12l2 2 4-4',
    advisor: 'M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm3 4 2 2 4-4',
    sparkles: 'm11 2 2.5 7.5L21 12l-7.5 2.5L11 22l-2.5-7.5L1 12l7.5-2.5ZM20 3v4m-2-2h4M4 17v3m-1.5-1.5h3',
    compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2 6-6 2 2-6Z',
    cap: 'M2 9 12 4l10 5-10 5ZM6 12v5q6 5 12 0v-5m4-3v7',
    award: 'M18 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM8.5 13 7 22l5-3 5 3-1.5-9',
    upload: 'M14 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V8ZM14 2v6h6M12 18v-7m-3 3 3-3 3 3',
  };
  const icon = (name) => `<svg class="jb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const navigation = [
    ['home', 'Home'], ['jobs', 'Jobs'], ['categories', 'Categories'],
    ['why-choose', 'Why JB TALENT'], ['process', 'How It Works'],
  ];

  // Only trusted, fixed interface strings are used for markup. Vacancy and user
  // data are inserted separately as text or form values.
  function mountHeader(header, { home = '', logo = 'jb-talent-logo.jpg', current = '' } = {}) {
    header.innerHTML = `
      <div class="utility">
        <div class="jb-width utility-row">
          <strong>Connecting Talent. Building Futures.</strong>
          <span>International Executive &amp; Specialist Recruitment</span>
          <a class="jb-email" href="mailto:Jbtalentglobal@gmail.com">Jbtalentglobal@gmail.com</a>
          <a href="tel:+${digits}">${icon('phone')} ${phone}</a>
        </div>
      </div>
      <div class="jb-width navigation">
        <a class="brand" href="${home}#home" aria-label="JB TALENT home">
          <img src="${logo}" alt="JB TALENT seal" width="64" height="64">
          <span><strong><b>JB</b> TALENT</strong><small>Recruitment &amp; Talent Solutions</small></span>
        </a>
        <button type="button" class="toggle" aria-expanded="false" aria-controls="menu-panel" aria-label="Open menu">${icon('menu')}</button>
        <nav class="links" id="home-links" aria-label="Main navigation">
          ${navigation.map(([id, label]) => `<a data-section="${id}" href="${home}#${id}">${label}</a>`).join('')}
          <a class="explore" href="${home}#jobs">${icon('briefcase')} Explore Roles</a>
          <a class="apply-link" data-section="apply" href="${home}#apply">Apply Now ${icon('arrow')}</a>
        </nav>
      </div>
      <dialog id="menu-panel" aria-label="Main menu">
        <div><strong>JB TALENT</strong><button type="button" aria-label="Close menu">${icon('close')}</button></div>
      </dialog>`;

    const menu = header.querySelector('dialog');
    const toggle = header.querySelector('.toggle');
    const links = header.querySelector('nav');
    const mobile = matchMedia('(max-width: 1023px)');
    function placeLinks() {
      menu.close();
      (mobile.matches ? menu : header.querySelector('.navigation')).append(links);
    }
    placeLinks();
    mobile.addEventListener('change', placeLinks);
    toggle.onclick = () => {
      menu.showModal();
      toggle.setAttribute('aria-expanded', 'true');
    };
    menu.onclose = () => toggle.setAttribute('aria-expanded', 'false');
    menu.querySelector('button').onclick = () => menu.close();
    links.onclick = (event) => {
      if (event.target.closest('a') && menu.open) menu.close();
    };

    const entries = [...links.querySelectorAll('[data-section]')];
    function highlight(id) {
      for (const entry of entries) {
        if (entry.dataset.section === id) entry.setAttribute('aria-current', 'location');
        else entry.removeAttribute('aria-current');
      }
    }
    // Observe a narrow strip directly below the sticky header. A section can
    // span several screens, so a percentage-of-section threshold would miss it.
    let spy;
    function observeSections() {
      const height = header.offsetHeight;
      document.documentElement.style.setProperty('--mast', height + 'px');
      if (current) return highlight(current);
      spy?.disconnect();
      const sections = entries.map((link) => document.getElementById(link.dataset.section)).filter(Boolean);
      const marker = Math.min(height + 8, innerHeight - 2);
      function update() {
        const active = sections.filter((section) => section.getBoundingClientRect().top <= marker + 1);
        highlight(active.at(-1)?.id || 'home');
      }
      spy = new IntersectionObserver(update, {
        rootMargin: `-${marker}px 0px -${Math.max(0, innerHeight - marker - 2)}px 0px`,
      });
      for (const section of sections) spy.observe(section);
      update();
    }
    const resize = new ResizeObserver(observeSections);
    resize.observe(header);
    window.addEventListener('resize', observeSections);
    observeSections();
    return () => {
      resize.disconnect();
      spy?.disconnect();
      mobile.removeEventListener('change', placeLinks);
      window.removeEventListener('resize', observeSections);
      menu.close();
      header.replaceChildren();
    };
  }

  function renderCards(section) {
    if (section?.id === 'why-choose') return renderWhyChoose(section);
    if (section?.id === 'process') return renderProcess(section);
    const process = section.id === 'process';
    const data = window.JBTalentData;
    const title = process ? '4-Step Recruitment Process' : 'Why JB TALENT';
    const description = process
      ? 'A transparent, structured pathway designed to guide candidates from initial application through final placement.'
      : 'Find verified opportunities and get personal support from your first application to your next role.';
    section.innerHTML = `<div class="jb-width">
      <h2 id="${section.id}-title">${title}</h2><p>${description}</p>
      ${process ? '<ol id="steps"></ol>' : '<div id="benefits"></div>'}
    </div>`;
    section.setAttribute('aria-labelledby', section.id + '-title');
    const list = section.querySelector(process ? 'ol' : '#benefits');
    (process ? data.steps : data.benefits).forEach(([symbol, heading, body], i) => {
      const card = document.createElement(process ? 'li' : 'article');
      const number = process ? `<span class="step-number" aria-hidden="true">0${i + 1}</span>` : '';
      card.innerHTML = `<div><span class="tile-icon">${icon(symbol)}</span>${number}</div><h3></h3><p></p>`;
      card.querySelector('h3').textContent = heading;
      card.querySelector('p').textContent = body;
      list.append(card);
    });
  }
  function renderWhyChoose(section) {
    const cards = window.JBWhyChoose || [];
    section.className = 'why-choose jb-cards';
    section.innerHTML = `<div class="jb-width">
      <div class="why-heading"><p class="why-label">WHY JB TALENT</p><h2 id="why-choose-title">Why Professionals Choose JB TALENT</h2><p>A confidential, structured and transparent approach to executive and specialist recruitment.</p></div>
      <div id="benefits" class="why-grid"></div>
    </div>`;
    section.setAttribute('aria-labelledby', 'why-choose-title');
    const grid = section.querySelector('#benefits');
    cards.forEach((card) => {
      const article = document.createElement('article');
      article.innerHTML = '<div class="tile-icon" aria-hidden="true"></div><h3></h3><p></p>';
      article.querySelector('.tile-icon').className = 'tile-icon ' + card.color;
      article.querySelector('.tile-icon').innerHTML = icon(card.icon);
      article.querySelector('h3').textContent = card.title;
      article.querySelector('p').textContent = card.description;
      grid.append(article);
    });
  }
  function renderProcess(section) {
    const steps = window.JBProcess || [];
    section.className = 'process-section jb-cards';
    section.innerHTML = `<div class="jb-width">
      <div class="process-heading"><h2 id="process-title">4-Step Recruitment Process</h2><p>A transparent, structured pathway designed to guide candidates from initial application through final placement.</p></div>
      <ol id="steps" class="process-list"></ol>
    </div>`;
    section.setAttribute('aria-labelledby', 'process-title');
    const list = section.querySelector('#steps');
    steps.forEach((step, index) => {
      const li = document.createElement('li');
      li.className = 'process-card';
      li.style.transitionDelay = `${index * 100}ms`;
      li.innerHTML = `<div class="process-card-top"><span class="tile-icon ${step.gradient}" aria-hidden="true"></span><span class="step-number" aria-hidden="true">${step.number}</span></div><h3></h3><p></p>`;
      li.querySelector('.tile-icon').innerHTML = icon(step.icon);
      li.querySelector('h3').textContent = step.title;
      li.querySelector('p').textContent = step.description;
      list.append(li);
    });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      liObserver(list);
    }
  }
  function liObserver(list) {
    const cards = [...list.children];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    cards.forEach((card) => { card.classList.add('process-fade'); observer.observe(card); });
  }
  window.JBSite = { phone, whatsappUrl, icon, mountHeader, renderCards, renderWhyChoose, renderProcess };
})();
