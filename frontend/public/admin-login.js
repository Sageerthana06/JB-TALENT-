(() => {
  'use strict';

  JBSite.mountHeader(document.querySelector('header'), {
    home: '../index.html', logo: '../jb-talent-logo.jpg', current: 'admin',
  });

  const form = document.getElementById('admin-login');
  const password = form.elements.password;
  const toggle = form.querySelector('.password-toggle');
  const submit = form.querySelector('[type="submit"]');
  const error = document.getElementById('login-error');

  toggle.addEventListener('click', () => {
    const reveal = password.type === 'password';
    password.type = reveal ? 'text' : 'password';
    toggle.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    error.hidden = true;
    if (location.protocol === 'file:') {
      error.textContent = 'Open this page through the JB TALENT server to sign in.';
      error.hidden = false;
      return;
    }

    submit.disabled = true;
    let response;
    try {
      response = await fetch(form.action, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.elements.email.value.trim(), password: password.value }),
      });
    } catch {
      error.textContent = 'Unable to reach the sign-in service. Please try again.';
      error.hidden = false;
      submit.disabled = false;
      return;
    }

    let result = {};
    try {
      result = await response.json();
    } catch {
      result = {};
    }
    if (response.ok && result.admin) {
      // The dashboard verifies the server's HttpOnly session cookie.
      location.replace('/portal/admin');
      return;
    }
    if (response.status === 503) {
      error.textContent = result.error || 'Administrator authentication is not configured.';
    } else if (response.status === 401) {
      error.textContent = result.error || 'Invalid email or password';
    } else {
      error.textContent = result.error || `Sign-in failed (HTTP ${response.status}). Please try again.`;
    }
    error.hidden = false;
    submit.disabled = false;
  });
})();
