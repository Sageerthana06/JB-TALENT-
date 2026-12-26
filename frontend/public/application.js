// Application wizard mounted into the #apply section.
(() => {
  'use strict';
  const icon = (name) => window.JBSite?.icon ? window.JBSite.icon(name) : '';
  const config = window.JBFormConfig;

  const markup = `
    <div class="jb-width">
      <div class="selected-vacancy-banner" aria-live="polite"></div>
      <ol class="progress-steps jb-paper" aria-label="Application progress"></ol>
      <div class="application-layout">
        <form id="apply-form" class="jb-paper" novalidate>
          <div class="step-heading"><p class="step-count"></p><h2 tabindex="-1"></h2><p class="step-intro"></p></div>
          <div class="step-content"></div>
          <p class="submit-error" role="alert"></p>
          <div class="step-actions">
            <button type="button" class="jb-btn back">${icon('back')} Back</button>
            <button type="submit" class="jb-btn primary"></button>
          </div>
          <div class="draft-tools"><p class="draft-status"></p><button type="button" class="reset-draft">Clear draft</button></div>
        </form>
        <aside aria-label="Application information">
          <div class="jb-paper matching"><span>General Talent Pool</span><h3>Can't Find Your Preferred Job?</h3><p>Register your profile with JB TALENT HUB for future career opportunities matching your qualifications, skills and interests.</p><button type="button" class="jb-btn primary join-talent-pool">Join Our Talent Pool</button></div>
          <div class="assurance"><h3>${icon('shield')} CANDIDATE ASSURANCE</h3><ul><li>Submitted personal details and CV files are reviewed strictly for recruitment and hiring evaluation.</li><li>Access to candidate records is restricted to authorized JB TALENT HUB administrators.</li><li>Shortlisted applicants are contacted directly using the phone, WhatsApp, or email details provided.</li></ul></div>
        </aside>
      </div>
      <div class="jb-paper receipt" tabindex="-1" role="status" hidden>
        ${icon('checkCircle')}<h2>Application submitted successfully</h2>
        <p>Reference number <strong></strong></p>
        <p class="receipt-detail"></p>
        <button class="jb-btn primary" type="button">Back to Home</button>
      </div>
    </div>`;

  function el(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  function mount(root, { jobs = [], jobId, submit } = {}) {
    root.innerHTML = markup;
    const $ = (selector) => root.querySelector(selector);
    const form = $('#apply-form');
    const progress = $('.progress-steps');
    const content = $('.step-content');
    const storageKey = 'jb-application-v1';
    let current = 0;
    let cv = null;
    let skills = [];
    let languages = [];
    let sending = false;
    let completed = false;
    let draft = {};
    try { draft = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}

    progress.innerHTML = config.steps.map((step, i) =>
      `<li><button type="button" data-step="${i}" aria-label="${i + 1}. ${step.label}"><span>${icon(i === 0 ? step.icon : step.icon)}</span><strong>${i + 1}. ${step.label}</strong></button></li>`
    ).join('');
    const stepButtons = [...progress.querySelectorAll('[data-step]')];

    function field(name, label, control, required = false, wide = false) {
      const wrapper = el('div', '', 'jb-field' + (wide ? ' wide' : ''));
      const lab = el('label', label);
      lab.htmlFor = control.id = 'jb-' + name + '-' + current;
      control.name = name;
      if (required) lab.append(el('span', ' *', 'required-mark'));
      const error = el('small', '', 'field-error');
      error.id = control.id + '-error';
      error.setAttribute('role', 'alert');
      control.setAttribute('aria-describedby', error.id);
      wrapper.append(lab, control, error);
      return wrapper;
    }

    function input(name, label, type = 'text', placeholder = '', required = false, wide = false) {
      const control = document.createElement('input');
      control.type = type;
      control.placeholder = placeholder;
      control.required = required;
      if (type === 'tel') control.inputMode = 'tel';
      return field(name, label, control, required, wide);
    }

    const general = { id: '', title: 'General Talent Pool (Any Suitable Role)' };
    const unavailable = 'This vacancy is no longer available. Choose another vacancy or enter a general position.';
    const vacancyBanner = $('.selected-vacancy-banner');

    function updateSelectedBanner(job = null) {
      if (!vacancyBanner) return;
      vacancyBanner.replaceChildren();
      const matched = job?.id ? jobs.find((item) => item.id === job.id) : (position.dataset.jobId ? jobs.find((item) => item.id === position.dataset.jobId) : null);
      const info = el('div', '', 'selected-vacancy-info');
      const kicker = el('span', matched ? 'Selected Vacancy' : 'Application Target', 'selected-vacancy-kicker');
      const activeTitle = matched?.title || position.value.trim() || general.title;
      const titleNode = el('strong', activeTitle, 'selected-vacancy-title');
      info.append(kicker, titleNode);
      if (matched) {
        const meta = [matched.company, matched.location, matched.category].filter(Boolean).join(' · ');
        if (meta) info.append(el('span', meta, 'selected-vacancy-meta'));
      } else {
        info.append(el('span', 'Profile considered for matching opportunities at JB TALENT HUB.', 'selected-vacancy-meta'));
      }
      vacancyBanner.append(info);
      if (matched?.salary) {
        vacancyBanner.append(el('span', `Monthly basic salary: ${matched.salary}`, 'selected-vacancy-salary'));
      }
    }

    function setPosition(job) {
      position.value = job?.title || '';
      position.dataset.jobId = job?.id || '';
      $('.submit-error').textContent = '';
      showError(position, '');
      updateSelectedBanner(job);
    }

    function positionField(control) {
      const wrapper = field('position', 'Applying For Position', control, true, true);
      wrapper.classList.add('position-combobox');
      const list = document.createElement('ul');
      list.id = 'position-suggestions';
      list.className = 'position-suggestions';
      list.setAttribute('role', 'listbox');
      list.hidden = true;
      wrapper.append(list);
      let activeIndex = -1;
      let suggestions = [];

      function close() {
        list.hidden = true;
        control.setAttribute('aria-expanded', 'false');
        control.removeAttribute('aria-activedescendant');
        activeIndex = -1;
      }

      function render() {
        const query = control.value.trim().toLowerCase();
        suggestions = (query ? jobs.filter(job => job.title.toLowerCase().includes(query)) : [general, ...jobs]).slice(0, 8);
        list.replaceChildren();
        suggestions.forEach((job, index) => {
          const option = document.createElement('li');
          option.id = 'position-option-' + index;
          const duplicate = job.id && jobs.some(other => other.id !== job.id && other.title === job.title);
          option.textContent = duplicate ? [job.title, job.company, job.location, job.id].join(' · ') : job.title;
          option.setAttribute('role', 'option');
          option.onmousedown = (event) => {
            event.preventDefault();
            selectSuggestion(index);
          };
          list.append(option);
        });
        list.hidden = suggestions.length === 0;
        control.setAttribute('aria-expanded', String(!list.hidden));
        activeIndex = -1;
      }

      function selectSuggestion(index) {
        if (!suggestions[index]) return;
        setPosition(suggestions[index]);
        saveDraft();
        updateNext();
        close();
      }

      control.onfocus = render;
      control.oninput = () => {
        // Free text, even an exact title match, does not select a vacancy.
        control.dataset.jobId = '';
        $('.submit-error').textContent = '';
        control.value = control.value.slice(0, 80);
        updateSelectedBanner(null);
        render();
        saveDraft();
        updateNext();
      };
      control.onkeydown = (event) => {
        if (event.key === 'Escape') { close(); return; }
        if (list.hidden) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const direction = event.key === 'ArrowDown' ? 1 : -1;
          activeIndex = (activeIndex + direction + suggestions.length) % suggestions.length;
          [...list.children].forEach((option, index) => option.setAttribute('aria-selected', String(index === activeIndex)));
          if (activeIndex >= 0) control.setAttribute('aria-activedescendant', list.children[activeIndex].id);
        } else if (event.key === 'Enter' && activeIndex >= 0) {
          event.preventDefault();
          selectSuggestion(activeIndex);
        }
      };
      control.onblur = () => {
        control.value = control.value.trim();
        setTimeout(close, 100);
        saveDraft();
        updateNext();
      };
      return wrapper;
    }

    function select(name, label, options, required = false, wide = false) {
      const control = document.createElement('select');
      control.required = required;
      options.forEach((option) => control.add(new Option(option, option)));
      return field(name, label, control, required, wide);
    }

    function addSection(index, html) {
      const section = document.createElement('div');
      section.className = 'form-part';
      section.dataset.step = index;
      section.innerHTML = html;
      content.append(section);
      return section;
    }

    const position = document.createElement('input');
    position.type = 'text';
    position.required = true;
    position.maxLength = 80;
    position.placeholder = 'e.g. Accountant, Hotel Manager, Software Engineer';
    position.autocomplete = 'off';
    position.setAttribute('role', 'combobox');
    position.setAttribute('aria-autocomplete', 'list');
    position.setAttribute('aria-expanded', 'false');
    position.setAttribute('aria-controls', 'position-suggestions');

    const personal = addSection(0, '');
    const personalGrid = el('div', '', 'field-grid');
    personalGrid.append(
      positionField(position),
      input('fullName', 'Full Name', 'text', 'e.g. Alexander Vance', true),
      input('email', 'Email Address', 'email', 'name@company.com', true),
      input('phone', 'Phone / WhatsApp Number', 'tel', '+94 77 123 4567', true),
      input('location', 'Current Location', 'text', 'Trincomalee, Sri Lanka', true),
    );
    personal.append(personalGrid);

    const education = addSection(1, '');
    const qualification = document.createElement('select');
    qualification.required = true;
    qualification.add(new Option('Select qualification', ''));
    config.qualifications.forEach((q) => qualification.add(new Option(q, q)));
    const educationGrid = el('div', '', 'field-grid');
    educationGrid.append(
      field('qualification', 'Highest Qualification', qualification, true),
      input('fieldOfStudy', 'Field of Study', 'text', '', true),
      input('institution', 'Institution', 'text', '', false),
    );
    education.append(educationGrid);

    const experience = addSection(2, '');
    const expGrid = el('div', '', 'field-grid');
    const expSelect = document.createElement('select');
    expSelect.required = true;
    expSelect.add(new Option('Select experience', ''));
    config.experienceYears.forEach((v) => expSelect.add(new Option(v, v)));
    expGrid.append(input('jobTitle', 'Current / Last Job Title', 'text', '', true), field('experienceYears', 'Total Years of Experience', expSelect, true));
    const fresherWrap = el('div', '', 'jb-field wide');
    fresherWrap.innerHTML = '<label class="consent"><input type="checkbox" name="fresher" id="jb-fresher"><span>I have no previous work experience (Fresher)</span></label>';
    expGrid.append(fresherWrap);
    experience.append(expGrid);

    const skillsSection = addSection(3, '');
    skillsSection.innerHTML = `
      <div class="field-grid">
        <div class="jb-field wide">
          <label for="jb-skills-input">Key Skills <span class="required-mark">*</span></label>
          <div class="skill-input-row"><input id="jb-skills-input" placeholder="e.g. Project Management, Excel, Sales" autocomplete="off" aria-describedby="skills-help skills-error"><button type="button" class="jb-btn add-skill-inline">+ Add</button></div>
          <small id="skills-help" class="field-help">Type a skill and press Enter or comma to add it</small>
          <small class="field-error" id="skills-error" role="alert"></small>
          <ul class="skill-tags" aria-live="polite"></ul>
        </div>
        <div class="jb-field wide">
          <label for="jb-availability">Availability <span class="optional">(optional)</span></label>
          <select id="jb-availability" name="availability">
            <option value="">Select availability</option>
          </select>
        </div>
        <fieldset class="jb-field wide language-picker"><legend>Languages <span class="optional">(optional)</span></legend><div class="language-chips"></div></fieldset>
      </div>`;
    const availabilitySelect = $('#jb-availability');
    (config.availabilityOptions || []).forEach((opt) => availabilitySelect.add(new Option(opt, opt)));
    const skillInput = $('#jb-skills-input');
    const addSkillButton = $('.add-skill-inline');
    const skillTags = $('.skill-tags');
    const languageChips = $('.language-chips');
    config.languages.forEach((language) => {
      const chip = el('button', language, 'language-chip');
      chip.type = 'button';
      chip.setAttribute('aria-pressed', 'false');
      chip.onclick = () => {
        const selected = chip.getAttribute('aria-pressed') === 'true';
        chip.setAttribute('aria-pressed', String(!selected));
        languages = selected ? languages.filter((x) => x !== language) : [...languages, language];
        saveDraft();
      };
      languageChips.append(chip);
    });

    const final = addSection(4, '');
    final.innerHTML = `
      <div class="review-card"></div>
      <div class="jb-field cv-field">
        <label for="cv" class="drop-zone">${icon('upload')}<strong>Drop your CV here or browse files</strong><span>PDF, DOC or DOCX, up to 5 MB</span><input type="file" id="cv" name="cv" accept=".pdf,.doc,.docx" required aria-describedby="cv-error cv-name"></label>
        <small class="field-error" id="cv-error" role="alert"></small><div id="cv-name"></div>
      </div>
      <div class="jb-field"><label class="consent" for="consent"><input type="checkbox" name="consent" id="consent" required aria-describedby="consent-error"><span>I confirm that the information provided is accurate and agree to JB TALENT HUB storing and reviewing my application for recruitment purposes.</span></label><small class="field-error" id="consent-error" role="alert"></small></div>`;

    function restoreControls() {
      for (const control of form.querySelectorAll('[name]')) {
        if (control.type === 'checkbox' || control.type === 'file') continue;
        if (draft.values?.[control.name] !== undefined) control.value = control.name === 'position'
          ? String(draft.values[control.name]).trim().slice(0, 80)
          : draft.values[control.name];
      }
      if (Array.isArray(draft.skills)) skills = draft.skills.slice(0, 10);
      if (Array.isArray(draft.languages)) languages = draft.languages;
      if (draft.fresher) $('#jb-fresher').checked = true;
      if (draft.consent) $('#consent').checked = true;
    }

    function saveDraft() {
      if (completed) return;
      const values = {};
      form.querySelectorAll('[name]').forEach((control) => {
        if (!['checkbox', 'file', 'cv'].includes(control.type) && control.name) {
          values[control.name] = control.name === 'position' ? control.value.trim() : control.value;
        }
      });
      try {
        localStorage.setItem(storageKey, JSON.stringify({ values, jobId: position.dataset.jobId, skills, languages, fresher: $('#jb-fresher').checked, consent: $('#consent').checked, current }));
        $('.draft-status').textContent = 'Draft saved on this device.';
      } catch { $('.draft-status').textContent = 'Storage unavailable. Keep this tab open to retain progress.'; }
    }
    function clearDraft() { try { localStorage.removeItem(storageKey); } catch {} }

    restoreControls();
    if (draft.current && Number.isInteger(draft.current)) current = Math.min(4, Math.max(0, draft.current));
    // An explicit Apply link takes priority over the last saved vacancy.
    const requested = jobId || draft.jobId;
    if (requested) {
      const vacancy = requested === 'general' ? general : jobs.find(job => job.id === requested);
      setPosition(vacancy);
      if (!vacancy || (jobId && jobId !== draft.jobId)) current = 0;
      if (!vacancy) showError(position, unavailable);
    }

    function errorFor(control) {
      const value = (control.value || '').trim();
      if (control.type === 'checkbox') return '';
      if (control.name === 'position') {
        if (!value) return 'Please enter the position you are applying for';
        if (value.length < 2) return 'Please enter at least 2 characters';
        return '';
      }
      if (control.required && !value) return 'This field is required.';
      if (control.name === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
      if (control.name === 'phone' && value) {
        const digits = value.replace(/\D/g, '').length;
        if (!/^\+?[\d ()-]+$/.test(value) || digits < 7 || digits > 15) return 'Enter a phone number with 7 to 15 digits (digits, spaces, parentheses or + only).';
      }
      if (control.name === 'fullName' && value && value.length < 2) return 'Enter your full name.';
      return '';
    }
    function showError(control, message) {
      const wrapper = control.closest('.jb-field');
      const error = wrapper?.querySelector('.field-error');
      if (error) error.textContent = message;
      control.setAttribute('aria-invalid', String(!!message));
    }
    function validateSection(index) {
      const section = $(`.form-part[data-step="${index}"]`);
      let first = null;
      section.querySelectorAll('input, select, textarea').forEach((control) => {
        if (control.type === 'file') return;
        if (control.name === 'jobTitle' && $('#jb-fresher').checked) return;
        const message = errorFor(control);
        showError(control, message);
        if (message && !first) first = control;
      });
      if (index === 3) {
        if (!skills.length) { $('#skills-error').textContent = 'Please add at least one skill'; if (!first) first = skillInput; }
        else $('#skills-error').textContent = '';
      }
      if (index === 4) {
        const cvError = fileError(cv);
        showError($('#cv'), cvError);
        const consentError = $('#consent').checked ? '' : 'Please confirm your consent to submit.';
        showError($('#consent'), consentError);
        if (cvError && !first) first = $('#cv');
        if (consentError && !first) first = $('#consent');
      }
      return first;
    }
    function sectionValid(index) {
      const section = $(`.form-part[data-step="${index}"]`);
      for (const control of section.querySelectorAll('input, select, textarea')) {
        if (control.type === 'file') continue;
        if (control.name === 'jobTitle' && $('#jb-fresher').checked) continue;
        if (errorFor(control)) return false;
        if (control.name === 'jobTitle' && !$('#jb-fresher').checked && !control.value.trim()) return false;
      }
      if (index === 3) return skills.length > 0 || !!skillInput.value.trim();
      if (index === 4) return !fileError(cv) && $('#consent').checked;
      return true;
    }
    function updateNext() {
      const next = $('.step-actions .primary');
      next.disabled = false;
      next.removeAttribute('aria-disabled');
    }

    function renderSkills() {
      skillTags.replaceChildren(...skills.map((skill, i) => {
        const li = el('li', skill);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Remove ' + skill);
        remove.innerHTML = icon('close');
        remove.onclick = () => { skills.splice(i, 1); renderSkills(); saveDraft(); updateNext(); };
        li.append(remove);
        return li;
      }));
    }
    function addSkills() {
      const names = skillInput.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
      names.forEach((name) => {
        if (skills.length < 10 && !skills.some((x) => x.toLowerCase() === name.toLowerCase())) skills.push(name);
      });
      skillInput.value = '';
      $('#skills-error').textContent = skills.length ? '' : 'Please add at least one skill';
      renderSkills();
      saveDraft();
      updateNext();
    }
    skillInput.onkeydown = (event) => {
      if (!event.isComposing && (event.key === 'Enter' || event.key === ',')) { event.preventDefault(); addSkills(); }
    };
    skillInput.onblur = () => {
      if (skillInput.value.trim()) addSkills();
    };
    addSkillButton.onclick = () => {
      addSkills();
      skillInput.focus();
    };
    renderSkills();

    function fileError(file) {
      if (!file) return 'Select a CV.';
      const ext = file.name.split('.').pop().toLowerCase();
      if (!['pdf', 'doc', 'docx'].includes(ext)) return 'Choose a PDF, DOC or DOCX file.';
      if (file.size <= 0) return 'Select a non-empty CV.';
      if (file.size > config.maxFileBytes) return 'Your CV must be 5 MB or smaller.';
      return '';
    }

    function setFile(file) {
      const message = fileError(file);
      cv = message ? null : file;
      showError($('#cv'), message);
      const box = $('#cv-name');
      box.replaceChildren();
      if (cv) {
        box.append(el('span', cv.name + ' · ' + Math.ceil(cv.size / 1024) + ' KB'));
        const remove = el('button', 'Remove', 'remove-file');
        remove.type = 'button';
        remove.onclick = () => {
          cv = null;
          $('#cv').value = '';
          box.replaceChildren();
          showError($('#cv'), 'Select a CV.');
          updateNext();
        };
        box.append(remove);
      }
      updateNext();
    }
    $('#cv').onchange = () => setFile($('#cv').files[0]);
    const drop = $('.drop-zone');
    drop.ondragover = (event) => { event.preventDefault(); drop.classList.add('dragging'); };
    drop.ondragleave = () => drop.classList.remove('dragging');
    drop.ondrop = (event) => {
      event.preventDefault();
      drop.classList.remove('dragging');
      setFile(event.dataTransfer.files[0]);
    };

    languageChips.querySelectorAll('button').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(languages.includes(chip.textContent)));
    });

    function fresherChanged() {
      const checked = $('#jb-fresher').checked;
      const title = $('[name="jobTitle"]');
      title.closest('.jb-field').hidden = checked;
      title.required = !checked;
      if (checked) {
        title.value = '';
        if (!expSelect.value) expSelect.value = 'Fresher';
      } else if (expSelect.value === 'Fresher') {
        expSelect.value = '';
      }
      saveDraft();
      updateNext();
    }
    $('#jb-fresher').onchange = fresherChanged;
    fresherChanged();

    function readValues() {
      const values = {};
      form.querySelectorAll('[name]').forEach((control) => {
        if (control.type !== 'checkbox' && control.type !== 'file' && control.name) values[control.name] = control.name === 'position' ? control.value.trim() : control.value;
      });
      return values;
    }
    function reviewCard() {
      const values = readValues();
      const positionText = $('[name="position"]').value.trim();
      const matchedJob = position.dataset.jobId ? jobs.find((item) => item.id === position.dataset.jobId) : null;
      const experience = $('#jb-fresher').checked ? 'Fresher (No prior experience)' : (values.experienceYears || '');
      const card = $('.review-card');
      card.replaceChildren();
      const items = [
        ['Name', values.fullName],
        ['Email', values.email],
        ['Phone', values.phone],
        ['Location', values.location],
        ['Position', positionText],
        ...(matchedJob?.salary ? [['Salary Range', `${matchedJob.salary} (Monthly basic)`]] : []),
        ['Qualification', [values.qualification, values.fieldOfStudy].filter(Boolean).join(' · ')],
        ['Experience', experience],
        ['Skills', skills.join(', ')],
        ...(values.availability ? [['Availability', values.availability]] : []),
      ];
      items.forEach(([label, value]) => {
        const row = el('div', '', 'summary-row');
        row.append(el('span', label), el('strong', value || '—'));
        card.append(row);
      });
    }

    function showStep(index, focus = true) {
      current = index;
      const step = config.steps[index];
      [...content.children].forEach((section, i) => { section.hidden = i !== index; });
      $('.step-count').textContent = 'Step ' + (index + 1) + ' of ' + config.steps.length;
      $('.step-heading h2').textContent = step.title;
      $('.step-intro').textContent = step.intro;
      $('.back').disabled = index === 0;
      $('.step-actions .primary').textContent = index === 4 ? 'Submit Application' : 'Next Step';
      stepButtons.forEach((button, i) => {
        button.disabled = i > index;
        button.classList.toggle('done', i < index);
        button.querySelector('span').innerHTML = icon(i < index ? 'check' : config.steps[i].icon);
        if (i === index) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      if (index === 4) reviewCard();
      updateNext();
      if (focus) $('.step-heading h2').focus({ preventScroll: true });
      saveDraft();
    }

    function goTo(index) { showStep(index); }
    stepButtons.forEach((button, index) => { button.onclick = () => { if (index < current) goTo(index); }; });
    $('.back').onclick = () => goTo(Math.max(0, current - 1));
    $('.join-talent-pool').onclick = () => {
      setPosition(general);
      saveDraft();
      showStep(0, true);
      $('[name="fullName"]')?.focus({ preventScroll: false });
    };
    $('.reset-draft').onclick = () => {
      if (confirm('Clear your application and remove the saved draft from this device?')) {
        clearDraft();
        form.reset();
        setPosition(null);
        skills = [];
        languages = [];
        cv = null;
        renderSkills();
        languageChips.querySelectorAll('button').forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
        $('#cv-name').replaceChildren();
        showStep(0);
      }
    };

    form.oninput = (event) => {
      if (event.target === skillInput) return;
      if (event.target.closest('.jb-field')) showError(event.target, '');
      saveDraft();
      updateNext();
    };
    form.onfocusout = (event) => {
      if (event.target.matches('input, select, textarea') && event.target.type !== 'file') {
        showError(event.target, errorFor(event.target));
        updateNext();
      }
    };
    form.onchange = (event) => {
      if (event.target !== $('#cv')) saveDraft();
      updateNext();
    };

    async function finish() {
      sending = true;
      form.inert = true;
      form.setAttribute('aria-busy', 'true');
      $('.step-actions .primary').textContent = 'Submitting…';
      try {
        const dossier = { jobId: position.dataset.jobId || 'general', values: readValues(), skills, languages, fresher: $('#jb-fresher').checked, cv };
        let reference;
        if (submit) {
          reference = await submit(dossier);
        } else {
          const values = dossier.values;
          const parts = String(values.location || '').split(',').map((part) => part.trim()).filter(Boolean);
          const exp = { Fresher: 0, '1-2': 1.5, '3-5': 4, '6-10': 8, '10+': 11 };
          const payload = new FormData();
          payload.append('jobId', dossier.jobId);
          payload.append('position', String(values.position || '').trim());
          payload.append('fullName', values.fullName || '');
          payload.append('email', values.email || '');
          payload.append('phone', values.phone || '');
          payload.append('country', parts.slice(1).join(', ') || parts[0] || '');
          payload.append('city', parts[0] || '');
          payload.append('address', values.location || '');
          payload.append('preferredLocation', values.location || '');
          payload.append('currentJobTitle', dossier.fresher ? 'Fresher' : values.jobTitle || '');
          payload.append('experienceYears', String(exp[values.experienceYears] ?? 0));
          payload.append('experience', dossier.fresher ? 'Fresher' : `${values.jobTitle || ''} (${values.experienceYears || ''})`);
          payload.append('education', values.qualification || '');
          payload.append('educationHistory', [values.qualification, values.fieldOfStudy, values.institution].filter(Boolean).join(' · '));
          payload.append('languages', languages.join(', '));
          payload.append('proficiencies', values.availability ? `Availability: ${values.availability}` : '');
          payload.append('skills', JSON.stringify(skills));
          payload.append('expectedSalary', 'Not specified');
          payload.append('coverLetter', 'Application submitted through the JB TALENT application form.');
          payload.append('privacyConsent', 'true');
          payload.append('resume', cv);
          const response = await fetch('/api/applications', { method: 'POST', body: payload });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw Object.assign(new Error(data.error || 'Submission failed. Please try again.'), {
              status: response.status,
              errors: data.errors || null,
            });
          }
          reference = data.application?.application_reference || data.application?.referenceCode;
        }
        completed = true;
        clearDraft();
        $('.progress-steps').hidden = true;
        $('.application-layout').hidden = true;
        $('.receipt strong').textContent = reference;
        $('.receipt-detail').textContent = 'Save your reference number for future correspondence.';
        $('.receipt').hidden = false;
        $('.receipt').focus();
      } catch (error) {
        if (error.status === 409) {
          showStep(0);
          showError(position, unavailable);
        } else {
          const detail = error?.errors ? Object.values(error.errors).find(Boolean) : '';
          $('.submit-error').textContent = detail || error.message || 'Submission failed. Please try again.';
        }
      } finally {
        sending = false;
        form.inert = false;
        form.removeAttribute('aria-busy');
        if (!completed && current === 4) $('.step-actions .primary').textContent = 'Submit Application';
      }
    }

    form.onsubmit = (event) => {
      event.preventDefault();
      if (sending || completed) return;
      if (current === 3 && skillInput.value.trim()) addSkills();
      const invalid = validateSection(current);
      if (invalid) { invalid.focus(); invalid.scrollIntoView({ block: 'center' }); return; }
      if (current < 4) goTo(current + 1);
      else finish();
    };

    $('.receipt button').onclick = () => { window.location.assign('/'); };
    $('.draft-status').textContent = draft.values ? 'Draft restored. Reattach your CV before submitting.' : 'Your draft is saved on this device as you type.';
    updateSelectedBanner();
    showStep(current, false);
    root.onpositionchange = (nextJob) => {
      if (sending) return;
      if (completed) {
        mount(root, { jobs, jobId: nextJob, submit });
        return;
      }
      const selected = jobs.find((job) => job.id === nextJob);
      setPosition(selected);
      showStep(0, false);
      if (!selected) showError(position, unavailable);
    };
    return { selectPosition: (nextJob) => root.onpositionchange(nextJob) };
  }
  window.JBApplication = { mount };
})();
