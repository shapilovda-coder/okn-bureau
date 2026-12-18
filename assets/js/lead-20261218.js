(() => {
  function trackEvent(eventName, params = {}) {
    const data = { page_path: location.pathname, ...params };
    try { window.gtag?.('event', eventName, data); } catch {}
    try { window.ym?.(108697214, 'reachGoal', eventName, data); } catch {}
  }

  document.addEventListener('click', event => {
    const a = event.target.closest('a[href]');
    if (!a) return;
    if (a.protocol === 'tel:') trackEvent('click_phone');
    else if (a.hostname === 't.me' && a.pathname === '/vladislav_okn') trackEvent('click_telegram');
    else if (a.hostname === 'max.ru' && a.pathname.startsWith('/u/')) trackEvent('click_max');
    else if (a.origin === location.origin && a.closest('main')) {
      if (a.hash === '#cta-final' || a.hash === '#contactForm') trackEvent('contact_cta');
      else if (location.pathname.startsWith('/blog/') && a.pathname !== '/' &&
               !a.pathname.startsWith('/blog') && !a.pathname.startsWith('/cases') &&
               !['/contacts','/o-kompanii'].includes(a.pathname)) {
        trackEvent('article_to_service', { service_path: a.pathname });
      } else if (location.pathname.startsWith('/cases/') && a.pathname === '/razdel-obespecheniya-sohrannosti-okn') {
        trackEvent('case_to_service', { service_path: a.pathname });
      }
    }
  });

  // One submit listener handles both a click and Enter. Never put form values into the URL.
  const leadForm = document.getElementById('contactForm');
  if (leadForm) {
    const btn = document.getElementById('submitBtn');
    const success = document.getElementById('formSuccess');
    const status = document.getElementById('leadStatus');
    const fields = leadForm.elements;

    function invalid(field, message) {
      field.setAttribute('aria-invalid', 'true');
      status.textContent = message;
      status.hidden = false;
      field.focus();
    }

    leadForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (btn.disabled || fields.website_url.value) return;
      status.hidden = true;
      fields.fname.removeAttribute('aria-invalid');
      fields.fphone.removeAttribute('aria-invalid');
      const name = fields.fname.value.trim();
      const phone = fields.fphone.value.trim();
      if (!name) return invalid(fields.fname, 'Укажите ваше имя.');
      if (!/^[\d\s()+-]{7,}$/.test(phone) || phone.replace(/\D/g,'').length < 7) {
        return invalid(fields.fphone, 'Проверьте номер телефона.');
      }

      const service = fields.ftype.value;
      const description = fields.fdesc.value.trim();
      const original = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Отправляем…';
      leadForm.setAttribute('aria-busy', 'true');
      try {
        const response = await fetch('/api/lead', {
          signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          redirect: 'error',
          body: JSON.stringify({ name, phone, service, description, website_url: '' })
        });
        if (!response.ok || (await response.json()).ok !== true) throw new Error();
      } catch {
        btn.disabled = false;
        btn.innerHTML = original;
        status.textContent = 'Не удалось отправить запрос. Попробуйте ещё раз или позвоните нам по номеру +7 933 754-98-79.';
        status.hidden = false;
        status.focus();
        return;
      } finally {
        leadForm.removeAttribute('aria-busy');
      }

      leadForm.reset();
      leadForm.style.display = 'none';
      success.style.display = 'block';
      success.focus();
      trackEvent('generate_lead', { form_type: service || 'Не указано' });
    });
    status.hidden = true;
    btn.disabled = false;
  }
})();
