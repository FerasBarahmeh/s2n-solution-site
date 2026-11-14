// Demo request form: validation (shared rules), accessible errors, async submit, states.
// Without JS the form posts natively to /api/demo and the server redirects to a result page.
// JS only toggles attributes, text and hidden; all visuals live in CSS.

import { validateDemoRequest, validateField } from './form-validation.js';

const TIMEOUT_MS = 15000;
const FIELDS = ['name', 'school', 'role', 'phone', 'email', 'students', 'message'];

/** Read form values into the plain object the validator expects. */
function readForm(form) {
  const fd = new FormData(form);
  const data = Object.fromEntries([...fd.keys()].map((k) => [k, k === 'interests' ? fd.getAll(k) : fd.get(k)]));
  data.interests = fd.getAll('interests');
  return data;
}

export function init() {
  const root = document.querySelector('[data-js="demo-form"]');
  const form = root?.querySelector('form');
  if (!root || !form) return;

  const messages = JSON.parse(root.querySelector('[data-js="form-messages"]')?.textContent || '{}');
  const summary = root.querySelector('[data-js="form-summary"]');
  const summaryList = root.querySelector('[data-js="form-summary-list"]');
  const failure = root.querySelector('[data-js="form-failure"]');
  const failureText = root.querySelector('[data-js="form-failure-text"]');
  const failureDefault = failureText?.innerHTML ?? '';
  const submit = root.querySelector('[data-js="form-submit"]');
  const submitLabel = root.querySelector('[data-js="form-submit-label"]');
  const successTemplate = root.querySelector('[data-js="form-success-template"]');
  let submitted = false;

  const control = (name) => form.elements.namedItem(name);
  const errorEl = (name) => document.getElementById(`demo-${name}-error`);

  function showFieldError(name, key) {
    const input = control(name);
    const el = errorEl(name);
    if (!input || !el || input instanceof RadioNodeList) return;
    if (key) {
      input.setAttribute('aria-invalid', 'true');
      el.textContent = messages.errors?.[key] ?? key;
      el.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      el.textContent = '';
      el.hidden = true;
    }
  }

  function showErrors(errors) {
    for (const name of FIELDS) showFieldError(name, errors[name]);
    const names = FIELDS.filter((n) => errors[n]);
    summaryList.replaceChildren(
      ...names.map((name) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#demo-${name}`;
        a.textContent = `${messages.labels?.[name] ?? name}: ${messages.errors?.[errors[name]] ?? ''}`;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          control(name)?.focus();
        });
        li.append(a);
        return li;
      }),
    );
    summary.hidden = names.length === 0;
    return names;
  }

  function setBusy(busy) {
    submit.setAttribute('aria-busy', String(busy));
    submit.disabled = busy;
    submitLabel.textContent = busy ? messages.sending : messages.submit;
  }

  function showFailure(text, id) {
    if (text) failureText.textContent = text;
    else failureText.innerHTML = failureDefault;
    if (id) failureText.append(` (${messages.reference} ${id})`);
    failure.hidden = false;
    failure.scrollIntoView({ block: 'nearest' });
  }

  function showSuccess() {
    const node = successTemplate.content.cloneNode(true);
    for (const el of root.children) if (el !== successTemplate && el.tagName !== 'SCRIPT') el.hidden = true;
    root.append(node);
    root.querySelector('[data-js="form-success-title"]')?.focus();
  }

  // Validate a field when the user leaves it (after the first submit, also while typing).
  form.addEventListener('focusout', (event) => {
    const name = event.target.name;
    if (!FIELDS.includes(name)) return;
    const value = event.target.value.trim();
    if (!submitted && !value) return; // don't nag on an untouched empty field
    showFieldError(name, validateField(name, readForm(form)));
  });

  form.addEventListener('input', (event) => {
    if (submitted && FIELDS.includes(event.target.name)) {
      showFieldError(event.target.name, validateField(event.target.name, readForm(form)));
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitted = true;
    failure.hidden = true;

    const values = readForm(form);
    const { valid, errors } = validateDemoRequest(values);
    const invalid = showErrors(errors);
    if (!valid) {
      control(invalid[0])?.focus();
      return;
    }

    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    // Development: ?mock=success|error|slow|invalid on the page URL is passed to the API.
    const mock = new URLSearchParams(location.search).get('mock');
    const url = form.action + (mock ? `?mock=${encodeURIComponent(mock)}` : '');

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(values),
        signal: controller.signal,
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.ok) {
        showSuccess();
        return;
      }
      if (response.status === 429) {
        showFailure(messages.rateLimited);
        return;
      }
      if (response.status === 422 && body.errors) {
        const names = showErrors(body.errors);
        control(names[0])?.focus();
        return;
      }
      showFailure(null, body.id);
    } catch (err) {
      showFailure(err.name === 'AbortError' ? messages.timeout : null);
    } finally {
      clearTimeout(timer);
      if (submit.isConnected) setBusy(false);
    }
  });

  // "Book a demo of <product>" links pre-select that product.
  const preselect = (id) => {
    const box = form.querySelector(`input[name="interests"][value="${CSS.escape(id)}"]`);
    if (box) box.checked = true;
  };
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-product]');
    if (link) preselect(link.dataset.product);
  });
  const fromUrl = new URLSearchParams(location.search).get('product');
  if (fromUrl) preselect(fromUrl);
}
