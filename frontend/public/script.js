(() => {
  'use strict';

  let jobs = [];
  const categories = window.JBTalentData.categories || [];
  const $ = (selector) => document.querySelector(selector);
  const language = $('#language');
  const search = $('.search-form');
  const clear = $('#clear');
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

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

  // Render vacancy data as text so an API can supply it without injecting markup.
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

  function jobCard(job) {
    const card = element('article', 'job panel');
    card.append(element('span', 'sector-label', job.category), element('h3', '', job.title), element('p', '', job.company));
    const details = element('ul');
    for (const [symbol, text] of [['pin', job.location], ['case', job.type + ' · ' + job.workMode], ['bank', job.salary]]) {
      const row = element('li');
      row.append(icon(symbol), text);
      details.append(row);
    }
    const end = element('div', 'job-end');
    const posted = element('time', '', 'Posted ' + dateFormat.format(new Date(job.postedAt)));
    posted.dateTime = job.postedAt;
    const apply = element('button', 'button gold', 'Apply');
    apply.setAttribute('aria-label', 'Apply for ' + job.title);
    apply.dataset.apply = job.id;
    end.append(posted, apply);
    card.append(details, end);
    return card;
  }

  const normalize = (text) => text.trim().toLowerCase();
  function filterJobs() {
    const { q, location, sector } = Object.fromEntries(new FormData(search));
    const keyword = normalize(q);
    const region = normalize(location);
    const matches = jobs.filter((job) => {
      const words = [job.title, job.company, job.category, job.description, ...job.skills].join(' ');
      return normalize(words).includes(keyword) && normalize(job.location).includes(region)
        && (!sector || job.category === sector);
    });
    const filters = [q.trim(), location.trim(), sector].filter(Boolean).join(' · ');
    clear.hidden = !filters;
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
      button.addEventListener('click', () => { search.reset(); filterJobs(); });
      card.append(button);
      $('#results').replaceChildren(card);
    } else {
      $('#results').replaceChildren(...matches.map(jobCard));
    }
  }

  function viewResults() {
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
    search.reset();
    viewResults();
  });

  function renderCategories() {
    $('#sectors').replaceChildren();
    search.elements.sector.length = 1;
    const names = [...new Set(jobs.map((job) => job.category).filter(Boolean))];
    $('#categories').hidden = false;
    if (!names.length) {
      const card = element('div', 'empty-vacancies');
      card.innerHTML = '<h3>No open categories right now</h3><p>Categories are populated automatically from verified job vacancies. Check back soon or submit a general application.</p>';
      $('#sectors').replaceChildren(card);
      return;
    }
    for (const name of names) {
      search.elements.sector.add(new Option(name, name));
      const button = element('button', 'panel');
      const count = jobs.filter((job) => job.category === name).length;
      const label = element('span');
      label.append(element('strong', '', name), element('small', '', count === 1 ? '1 open role' : count + ' open roles'));
      const symbol = (categories.find(([category]) => category === name) || [name, 'briefcase'])[1];
      button.append(icon(symbol), label);
      button.addEventListener('click', () => {
        search.reset();
        search.elements.sector.value = name;
        viewResults();
      });
      $('#sectors').append(button);
    }
  }
  async function getJobs() {
    try {
      const response = await fetch('/api/jobs');
      if (!response.ok) throw new Error('Unable to load vacancies');
      const data = await response.json();
      return Array.isArray(data?.jobs) ? data.jobs : [];
    } catch {
      throw new Error('Unable to load vacancies');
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

  $('#results').setAttribute('aria-busy', 'true');
  $('#job-count').textContent = 'Loading vacancies…';
  $('#results').innerHTML = '<div class="vacancy-skeleton"></div><div class="vacancy-skeleton"></div><div class="vacancy-skeleton"></div>';
  getJobs().then((realJobs) => {
    jobs = realJobs;
    $('#results').removeAttribute('aria-busy');
    const application = window.JBApplication.mount($('#apply'), { jobs });
    $('#results').addEventListener('click', (event) => {
      const job = event.target.closest('[data-apply]');
      if (!job) return;
      application.selectPosition(job.dataset.apply);
      if (location.hash !== '#apply') history.pushState(null, '', '#apply');
      $('#apply').focus({ preventScroll: true });
      $('#apply').scrollIntoView();
    });
    renderCategories();
    filterJobs();
    alignInitialHash();
  }).catch(() => {
    jobs = [];
    $('#results').removeAttribute('aria-busy');
    $('#job-count').textContent = 'Unable to load vacancies. Please try again.';
    $('#results').innerHTML = '';
    renderCategories();
    alignInitialHash();
  });
  mountHeader($('.masthead'));

  // Re-align a bookmarked section after fonts settle.
  if (location.hash) document.fonts.ready.then(alignInitialHash);
})();
