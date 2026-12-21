(() => {
  const launcher = document.querySelector('.floating-support');
  if (!launcher) return;
  const fr = window.biopepFrench;
  const t = (en,french) => fr ? french : en;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'floating-support contact-launcher';
  button.append(...launcher.childNodes);
  button.setAttribute('aria-label',t('Choose how to contact Biopep','Choisir comment contacter Biopep'));
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls','contact-options');
  const panel = document.createElement('section');
  panel.id = 'contact-options';
  panel.className = 'contact-options';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby','contact-title');
  panel.innerHTML = `<div class="contact-menu-heading"><div>
  <h2 id="contact-title">${t('Contact us','Contactez-nous')}</h2><p>${t('Choose how to get in touch.','Choisissez votre canal d’échange.')}</p></div>
  <button type="button" class="contact-close" aria-label="${t('Close','Fermer')}">×</button></div>`;
  const icons = {
    chat:'<path d="M21 11.5a9 9 0 0 1-9 8.5 10 10 0 0 1-3.4-.6L3 22l1.6-5A8 8 0 0 1 3 11.5 9 9 0 0 1 12 3a9 9 0 0 1 9 8.5Z"/>',
    telegram:'<path d="m3 10 18-7-4 18-6-5-4 3 1-6 10-7-13 6Z" fill="currentColor" stroke="none"/>',
    whatsapp:'<path d="M21 11.5a9 9 0 0 1-9 8.5 10 10 0 0 1-3.4-.6L3 22l1.6-5A8 8 0 0 1 3 11.5 9 9 0 0 1 12 3a9 9 0 0 1 9 8.5Z"/><path d="M8 8c0 4 4 8 8 8l1-2-3-1-1 1a7 7 0 0 1-3-3l1-1-1-3Z" fill="currentColor" stroke="none"/>'
  };
  function addChoice(label, url, kind, external) {
    const link = document.createElement('a');
    link.className = 'contact-choice';
    const title = document.createElement('strong');
    title.textContent = label;
    const icon = document.createElement('span');
    icon.className = 'contact-choice-icon';
    icon.setAttribute('aria-hidden','true');
    icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">${icons[kind]}</svg>`;
    const arrow = document.createElement('span');
    arrow.className = 'contact-arrow';
    arrow.setAttribute('aria-hidden','true');
    link.append(icon,title,arrow);
    link.href = url;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    panel.append(link);
    return link;
  }
  const site = addChoice(t('Chat on this site','Chat sur le site'), launcher.href,'chat');
  const telegram = addChoice('Telegram','https://t.me/+12134373999','telegram',true);
  let whatsappNumber = '';
  const whatsapp = addChoice('WhatsApp','#','whatsapp',true);
  whatsapp.removeAttribute('href');
  whatsapp.setAttribute('aria-disabled','true');
  whatsapp.title = t('WhatsApp number pending','Numéro WhatsApp à renseigner');
  const unavailable = document.createElement('small');
  unavailable.textContent = t('Unavailable','Indisponible');
  whatsapp.querySelector('strong').append(unavailable);
  fetch('/api/config').then(response => response.json()).then(config => {
    if (!config.whatsapp) return;
    whatsappNumber = config.whatsapp;
    updateExternalLinks();
    whatsapp.removeAttribute('aria-disabled');
    whatsapp.removeAttribute('title');
    unavailable.remove();
  }).catch(() => {});
  function updateExternalLinks() {
    const params = new URL(site.href,location.href).searchParams;
    const product = params.get('product');
    const ref = params.get('ref');
    const details = product ? t('Hello, is this product available? ','Bonjour, ce produit est-il disponible ? ') + product + (ref ? ' (' + ref + ')' : '') : '';
    const query = details ? '?' + new URLSearchParams({text:details}) : '';
    telegram.href = 'https://t.me/+12134373999' + query;
    if (whatsappNumber) whatsapp.href = 'https://wa.me/' + whatsappNumber + query;
  }
  launcher.replaceWith(button);
  document.body.append(panel);
  function setOpen(open, focus = false) {
    if (open) updateExternalLinks();
    panel.hidden = !open;
    button.setAttribute('aria-expanded',String(open));
    if (open) site.focus();
    else if (focus) button.focus();
  }
  button.addEventListener('click',() => {
    site.href = window.biopepProductSupport || launcher.href;
    setOpen(panel.hidden);
  });
  panel.querySelector('.contact-close').onclick = () => setOpen(false,true);
  document.querySelectorAll('.support-link, .direct-support, #product-support').forEach(link => {
    link.addEventListener('click',event => {
      event.preventDefault();
      site.href = link.href;
      setOpen(true);
    });
  });
  document.addEventListener('pointerdown',event => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false,true);
  });
})();
