(() => {
  'use strict';

  let jobs = [];
  let application = null;
  let cardObserver = null;
  const categories = window.JBTalentData.categories || [];
  const $ = (selector) => document.querySelector(selector);
  const language = $('#language');
  const search = $('.search-form');
  const clear = $('#clear');
  const inlineFilterInput = $('#jobs-filter-q');
  const inlineResetButton = $('#jobs-filter-reset');
  const categoryPills = $('#vacancy-category-pills');
  const detailDialog = $('#job-detail-dialog');
  const privacyDialog = $('#privacy-dialog');
  const openPrivacyBtn = $('#open-privacy-policy');
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const OFFICIAL_CATEGORIES = [
    ['Human Resources', 'users'],
    ['Business Development', 'growth'],
    ['Business Administration', 'case'],
    ['Office Support', 'doc'],
    ['Fashion & Tailoring', 'award'],
    ['Information Technology', 'code'],
    ['Management & Leadership', 'target'],
    ['Marketing & Sales', 'bag'],
  ];

  const { mountHeader, whatsappUrl } = window.JBSite;
  for (const link of document.querySelectorAll('[data-whatsapp]')) link.href = whatsappUrl;
  window.JBSite.renderWhyChoose($('#why-choose'));
  window.JBSite.renderProcess($('#process'));

  // The language choice is saved independently of the English sample content.
  try {
    const saved = localStorage.getItem('jb-language');
    if (['en', 'si', 'ta'].includes(saved)) language.value = saved;
  } catch { /* Storage can be disabled when the page is opened from disk. */ }
  language.addEventListener('change', () => {
    try { localStorage.setItem('jb-language', language.value); } catch { /* Keep the session selection. */ }
  });

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#' + name);
    svg.append(use);
    return svg;
  }

  const DEFAULT_POSTERS = [
    [/human\s+resources|\bhr\b/i, 'images/vacancies/human-resources-officer.webp'],
    [/business\s+development/i, 'images/vacancies/business-development-officer.webp'],
    [/business\s+admin/i, 'images/vacancies/business-administrative-officer.webp'],
    [/office\s+assistant/i, 'images/vacancies/office-assistant.webp'],
    [/tailoring\s+teacher/i, 'images/vacancies/tailoring-teacher.webp'],
    [/tailor|bella\s+design/i, 'images/vacancies/tailors-bella-design.webp'],
    [/digital\s+services|graphic\s+design/i, 'images/vacancies/digital-services-graphic-design-officer.webp'],
  ];
  const GENERAL_PLACEHOLDER = 'images/vacancies/placeholders/general-vacancy-placeholder.svg';

  function safeImageSrc(job) {
    const raw = String(job?.imageUrl || job?.image_url || '').trim();
    if (raw) return raw.startsWith('/images/') ? raw.slice(1) : raw;
    const title = String(job?.title || '');
    const matched = DEFAULT_POSTERS.find(([pattern]) => pattern.test(title));
    return matched ? matched[1] : GENERAL_PLACEHOLDER;
  }

  function createMediaFallback(job) {
    const box = element('div', 'job-media-fallback');
    box.append(icon('case'), element('span', '', job.title || 'JB TALENT Vacancy'));
    return box;
  }

  function createCardMedia(job) {
    const media = element('div', 'job-media');
    const src = safeImageSrc(job);
    const img = document.createElement('img');
    img.src = src;
    img.alt = `${job.title} recruitment banner at ${job.company || 'JB TALENT HUB'}`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 900;
    img.height = 900;
    img.addEventListener('error', () => {
      if (img.getAttribute('src') !== GENERAL_PLACEHOLDER) {
        img.src = GENERAL_PLACEHOLDER;
      } else {
        media.replaceChildren(createMediaFallback(job));
      }
    });
    media.append(img);
    return media;
  }

  function observeVacancyCards() {
    cardObserver?.disconnect();
    const cards = [...$('#results').querySelectorAll('.job.vacancy-reveal')];
    if (!cards.length) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('is-visible'));
      return;
    }
    cardObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          cardObserver?.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px 40px 0px' });
    cards.forEach((card) => cardObserver.observe(card));
    requestAnimationFrame(() => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        if (rect.top < vh * 1.05 && rect.bottom >= 0) {
          card.classList.add('is-visible');
          cardObserver?.unobserve(card);
        }
      });
    });
  }

  function splitSalaryDetails(salaryText) {
    const raw = String(salaryText || '').trim();
    const plusIndex = raw.indexOf('+');
    if (plusIndex === -1) return { base: raw, benefit: '' };
    const base = raw.slice(0, plusIndex).trim();
    const rest = raw.slice(plusIndex + 1).trim();
    const benefit = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : '';
    return { base: base || raw, benefit };
  }

  function buildSalaryCard(salaryText) {
    const { base, benefit } = splitSalaryDetails(salaryText);
    const salaryCard = element('div', 'job-salary-card');
    salaryCard.append(
      element('strong', 'job-salary-amount', base),
      element('span', 'job-salary-note', 'Monthly basic salary'),
    );
    if (benefit) {
      salaryCard.append(element('span', 'job-benefit-note', 'Additional benefit: ' + benefit));
    }
    return salaryCard;
  }

  function jobCard(job, index) {
    const card = element('article', 'job panel vacancy-reveal');
    card.style.transitionDelay = `${(index % 3) * 100}ms`;
    card.append(createCardMedia(job));

    const body = element('div', 'job-body');
    const tags = element('div', 'job-head-tags');
    if (job.category) tags.append(element('span', 'sector-label', job.category));
    if (job.featured) tags.append(element('span', 'job-badge-featured', 'Featured'));
    if (tags.children.length) body.append(tags);

    body.append(element('h3', '', job.title));
    body.append(element('p', 'job-company', job.company || 'JB TALENT HUB'));

    if (job.salary) {
      body.append(buildSalaryCard(job.salary));
    }

    if (job.summary) {
      body.append(element('p', 'job-summary', job.summary));
    }

    const details = element('ul', 'job-meta');
    const metaRows = [];
    if (job.location) metaRows.push(['pin', job.location]);
    if (job.type || job.workMode) metaRows.push(['case', [job.type, job.workMode].filter(Boolean).join(' · ')]);
    for (const [symbol, text] of metaRows) {
      const row = element('li');
      row.append(icon(symbol), element('span', '', text));
      details.append(row);
    }
    if (details.children.length) body.append(details);

    if (Array.isArray(job.responsibilities) && job.responsibilities.length) {
      const highlights = element('ul', 'job-bullets');
      job.responsibilities.forEach((item) => {
        const li = element('li');
        li.append(icon('check'), element('span', '', item));
        highlights.append(li);
      });
      body.append(highlights);
    }

    const actions = element('div', 'job-actions');
    const viewDetails = element('button', 'button rim job-btn-details');
    viewDetails.type = 'button';
    viewDetails.dataset.details = job.id;
    viewDetails.setAttribute('aria-label', 'View job details for ' + job.title);
    viewDetails.append(icon('doc'), element('span', '', 'View Job Details'));

    const apply = element('button', 'button gold job-btn-apply');
    apply.type = 'button';
    apply.dataset.apply = job.id;
    apply.setAttribute('aria-label', 'Apply now for ' + job.title);
    const arrowIcon = icon('arrow');
    arrowIcon.classList.add('arrow');
    apply.append(element('span', '', 'Apply Now'), arrowIcon);

    actions.append(viewDetails, apply);
    body.append(actions);
    card.append(body);
    return card;
  }

  function applyToVacancy(jobId) {
    if (application) application.selectPosition(jobId);
    if (location.hash !== '#apply') history.pushState(null, '', '#apply');
    $('#apply').focus({ preventScroll: true });
    $('#apply').scrollIntoView();
  }

  function openJobDetails(job) {
    if (!detailDialog || !job) return;
    const shell = element('div', 'job-detail-shell');

    const head = element('div', 'job-detail-head');
    const headingWrap = document.createElement('div');
    if (job.category) headingWrap.append(element('p', 'overline', job.category));
    const title = element('h3', '', job.title);
    title.id = 'job-detail-title';
    headingWrap.append(title);
    const closeBtn = element('button', 'job-detail-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close job details');
    closeBtn.append(icon('close'));
    closeBtn.onclick = () => detailDialog.close();
    head.append(headingWrap, closeBtn);

    const body = element('div', 'job-detail-body');
    const top = element('div', 'job-detail-top');
    const mediaWrap = element('div', 'job-detail-media');
    const src = safeImageSrc(job);
    const img = document.createElement('img');
    img.src = src;
    img.alt = `${job.title} career role at ${job.company || 'JB TALENT HUB'}`;
    img.width = 1200;
    img.height = 900;
    mediaWrap.append(img);

    const facts = element('div', 'job-detail-facts');
    if (job.company) facts.append(element('p', '', 'Employer: ' + job.company));
    if (job.location) facts.append(element('p', '', 'Location: ' + job.location));
    if (job.type || job.workMode) facts.append(element('p', '', 'Arrangement: ' + [job.type, job.workMode].filter(Boolean).join(' · ')));
    if (job.experienceLevel) facts.append(element('p', '', 'Experience: ' + job.experienceLevel));
    if (job.salary) {
      facts.append(buildSalaryCard(job.salary));
    }
    if (job.postedAt) {
      facts.append(element('p', '', 'Posted: ' + dateFormat.format(new Date(job.postedAt))));
    }
    top.append(mediaWrap, facts);
    body.append(top);

    if (job.description) {
      const descSec = element('section', 'job-detail-section');
      descSec.append(element('h4', '', 'Role Overview'), element('p', '', job.description));
      body.append(descSec);
    }

    if (Array.isArray(job.responsibilities) && job.responsibilities.length) {
      const respSec = element('section', 'job-detail-section');
      respSec.append(element('h4', '', 'Key Responsibilities'));
      const ul = element('ul', 'job-detail-list');
      job.responsibilities.forEach((item) => {
        const li = element('li');
        li.append(icon('check'), element('span', '', item));
        ul.append(li);
      });
      respSec.append(ul);
      body.append(respSec);
    }

    if (Array.isArray(job.requirements) && job.requirements.length) {
      const reqSec = element('section', 'job-detail-section');
      reqSec.append(element('h4', '', 'Requirements & Qualifications'));
      const ul = element('ul', 'job-detail-list');
      job.requirements.forEach((item) => {
        const li = element('li');
        li.append(icon('check'), element('span', '', item));
        ul.append(li);
      });
      reqSec.append(ul);
      body.append(reqSec);
    }

    if (Array.isArray(job.skills) && job.skills.length) {
      const skillSec = element('section', 'job-detail-section');
      skillSec.append(element('h4', '', 'Core Skills'));
      const chips = element('div', 'job-detail-skills');
      job.skills.forEach((s) => chips.append(element('span', '', s)));
      skillSec.append(chips);
      body.append(skillSec);
    }

    const foot = element('div', 'job-detail-foot');
    const closeFoot = element('button', 'button rim', 'Close');
    closeFoot.type = 'button';
    closeFoot.onclick = () => detailDialog.close();
    const applyFoot = element('button', 'button gold job-btn-apply');
    applyFoot.type = 'button';
    const footArrow = icon('arrow');
    footArrow.classList.add('arrow');
    applyFoot.append(element('span', '', 'Apply Now'), footArrow);
    applyFoot.onclick = () => {
      detailDialog.close();
      applyToVacancy(job.id);
    };
    foot.append(closeFoot, applyFoot);

    shell.append(head, body, foot);
    detailDialog.replaceChildren(shell);
    detailDialog.showModal();
  }

  detailDialog?.addEventListener('click', (event) => {
    if (event.target === detailDialog) detailDialog.close();
  });

  const normalize = (text) => text.trim().toLowerCase();

  function updateCategoryPillState(activeSector) {
    if (!categoryPills) return;
    categoryPills.querySelectorAll('.category-pill').forEach((btn) => {
      const isSelected = btn.dataset.category === (activeSector || '');
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function renderCategoryPills() {
    if (!categoryPills) return;
    categoryPills.replaceChildren();
    const names = [...new Set(jobs.map((job) => job.category).filter(Boolean))];
    if (!names.length) return;
    const active = search.elements.sector.value || '';
    const createPill = (label, value) => {
      const btn = element('button', 'category-pill', label);
      btn.type = 'button';
      btn.dataset.category = value;
      btn.setAttribute('aria-pressed', String(active === value));
      btn.addEventListener('click', () => {
        search.elements.sector.value = value;
        updateCategoryPillState(value);
        filterJobs();
      });
      return btn;
    };
    categoryPills.append(createPill('All Roles', ''));
    names.forEach((name) => categoryPills.append(createPill(name, name)));
  }

  function filterJobs() {
    const { q, location: loc, sector } = Object.fromEntries(new FormData(search));
    const keyword = normalize(q || (inlineFilterInput ? inlineFilterInput.value : ''));
    const region = normalize(loc);
    const matches = jobs.filter((job) => {
      const words = [
        job.title, job.company, job.category, job.salary, job.location,
        job.summary, job.description, ...(job.responsibilities || []), ...(job.skills || []),
      ].join(' ');
      return normalize(words).includes(keyword)
        && normalize(job.location || '').includes(region)
        && (!sector || job.category === sector);
    });
    const filters = [q.trim() || (inlineFilterInput ? inlineFilterInput.value.trim() : ''), loc.trim(), sector].filter(Boolean).join(' · ');
    clear.hidden = !filters;
    if (inlineResetButton) inlineResetButton.hidden = !filters;
    updateCategoryPillState(sector);

    const count = matches.length === 1 ? '1 vacancy' : matches.length + ' vacancies';
    $('#job-count').textContent = (!jobs.length ? '0 open roles' : (matches.length ? count : 'No jobs match your search') + (filters ? ' for ' + filters : ''));
    if (!jobs.length) {
      const card = element('div', 'empty-vacancies');
      card.innerHTML = '<span class="empty-icon" aria-hidden="true">▣</span><h3>No vacancies available right now</h3><p>New opportunities are published regularly. Submit your CV to our General Talent Pool and we will contact you when a suitable role opens.</p><a class="button gold" href="#apply">Submit Application</a>';
      $('#results').replaceChildren(card);
    } else if (!matches.length) {
      const card = element('div', 'empty-vacancies');
      card.innerHTML = '<h3>No jobs match your search</h3>';
      const button = element('button', 'button rim', 'Clear filters');
      button.type = 'button';
      button.addEventListener('click', () => { resetAllFilters(); });
      card.append(button);
      $('#results').replaceChildren(card);
    } else {
      $('#results').replaceChildren(...matches.map((job, idx) => jobCard(job, idx)));
      observeVacancyCards();
    }
  }

  function resetAllFilters() {
    search.reset();
    if (inlineFilterInput) inlineFilterInput.value = '';
    filterJobs();
  }

  function viewResults() {
    if (inlineFilterInput && search.elements.q.value !== inlineFilterInput.value) {
      inlineFilterInput.value = search.elements.q.value;
    }
    filterJobs();
    if (location.hash !== '#jobs') history.pushState(null, '', '#jobs');
    $('#jobs').focus({ preventScroll: true });
    $('#jobs').scrollIntoView();
  }

  search.addEventListener('submit', (event) => {
    event.preventDefault();
    viewResults();
  });
  clear.addEventListener('click', () => {
    resetAllFilters();
    if (location.hash !== '#jobs') history.pushState(null, '', '#jobs');
  });
  inlineResetButton?.addEventListener('click', resetAllFilters);
  inlineFilterInput?.addEventListener('input', () => {
    search.elements.q.value = inlineFilterInput.value;
    filterJobs();
  });

  function renderCategories() {
    $('#sectors').replaceChildren();
    search.elements.sector.length = 1;
    const officialNames = OFFICIAL_CATEGORIES.map(([name]) => name);
    const extraNames = [...new Set(jobs.map((job) => job.category).filter((name) => name && !officialNames.includes(name)))];
    const extraCategories = categories.filter(([name]) => extraNames.includes(name));
    const mergedCategories = [
      ...OFFICIAL_CATEGORIES,
      ...extraNames.map((name) => {
        const found = extraCategories.find(([category]) => category === name);
        return [name, found ? found[1] : 'case'];
      }),
    ];
    $('#categories').hidden = false;
    for (const [name, symbol] of mergedCategories) {
      search.elements.sector.add(new Option(name, name));
      const button = element('button', 'panel');
      button.type = 'button';
      const count = jobs.filter((job) => job.category === name).length;
      const label = element('span');
      label.append(element('strong', '', name), element('small', '', count === 1 ? '1 open role' : count + ' open roles'));
      button.append(icon(symbol), label);
      button.addEventListener('click', () => {
        search.reset();
        if (inlineFilterInput) inlineFilterInput.value = '';
        search.elements.sector.value = name;
        viewResults();
      });
      $('#sectors').append(button);
    }
    renderCategoryPills();
  }

  async function fetchJobsOnce() {
    const response = await fetch('/api/jobs', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Unable to load vacancies');
    const data = await response.json();
    if (!Array.isArray(data?.jobs)) throw new Error('Invalid vacancies payload');
    return data.jobs;
  }

  async function getJobs() {
    try {
      return await fetchJobsOnce();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return fetchJobsOnce();
    }
  }

  let userScrolled = false;
  window.addEventListener('wheel', () => { userScrolled = true; }, { once: true, passive: true });
  window.addEventListener('touchstart', () => { userScrolled = true; }, { once: true, passive: true });

  function alignInitialHash() {
    const initialHash = location.hash;
    if (!initialHash || initialHash === '#home' || userScrolled) return;
    const id = initialHash === '#why' ? 'why-choose' : initialHash.slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  }

  $('#results').addEventListener('click', (event) => {
    const applyBtn = event.target.closest('[data-apply]');
    if (applyBtn) {
      applyToVacancy(applyBtn.dataset.apply);
      return;
    }
    const detailsBtn = event.target.closest('[data-details]');
    if (detailsBtn) {
      const selected = jobs.find((item) => item.id === detailsBtn.dataset.details);
      if (selected) openJobDetails(selected);
    }
  });

  function showLoadError() {
    jobs = [];
    $('#results').removeAttribute('aria-busy');
    $('#job-count').textContent = 'Unable to load vacancies. Please try again.';
    const card = element('div', 'empty-vacancies');
    card.innerHTML = '<h3>Unable to load vacancies right now</h3><p>Please check your connection and try again, or submit a general application below.</p>';
    const retry = element('button', 'button gold', 'Try Again');
    retry.type = 'button';
    retry.addEventListener('click', loadVacancies);
    card.append(retry);
    $('#results').replaceChildren(card);
    if (!application) application = window.JBApplication.mount($('#apply'), { jobs: [] });
    renderCategories();
    alignInitialHash();
  }

  function loadVacancies() {
    $('#results').setAttribute('aria-busy', 'true');
    $('#job-count').textContent = 'Loading vacancies…';
    $('#results').innerHTML = '<div class="vacancy-skeleton"></div><div class="vacancy-skeleton"></div><div class="vacancy-skeleton"></div>';
    getJobs().then((realJobs) => {
      jobs = realJobs;
      $('#results').removeAttribute('aria-busy');
      application = window.JBApplication.mount($('#apply'), { jobs });
      renderCategories();
      filterJobs();
      alignInitialHash();
    }).catch(showLoadError);
  }

  function observePurposeCards() {
    const items = [...document.querySelectorAll('.purpose-reveal')];
    if (!items.length) return;
    const showAll = () => items.forEach((el) => el.classList.add('is-visible'));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      showAll();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    items.forEach((el) => observer.observe(el));
    setTimeout(showAll, 1200);
  }

  openPrivacyBtn?.addEventListener('click', () => {
    privacyDialog?.showModal();
  });
  privacyDialog?.querySelectorAll('[data-close-privacy]').forEach((btn) => {
    btn.addEventListener('click', () => privacyDialog.close());
  });
  privacyDialog?.addEventListener('click', (event) => {
    if (event.target === privacyDialog) privacyDialog.close();
  });

  observePurposeCards();
  loadVacancies();
  mountHeader($('.masthead'));

  if (location.hash) document.fonts.ready.then(alignInitialHash);
})();
