(() => {
  const launcher = document.querySelector('.floating-support');
  if (!launcher) return;
  const supportUrl = launcher.getAttribute('href');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'floating-support contact-launcher';
  button.innerHTML = launcher.innerHTML;
  button.setAttribute('aria-label', 'Choose how to contact Biopep');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'contact-options');
  const panel = document.createElement('section');
  panel.id = 'contact-options';
  panel.className = 'contact-options';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Contact our team');
  panel.innerHTML = `<div class="contact-menu-heading"><div><span class="contact-eyebrow">BIOPEP SUPPORT</span><h2>Let’s talk.</h2><p>Choose where you’d like to chat.</p></div><button type="button" class="contact-close" aria-label="Close contact options">×</button></div><a class="contact-choice contact-site"><span class="contact-choice-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v12H9l-5 4V4Z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span><span><strong>Chat on our website</strong><small>Sign in to keep your conversations.</small></span><span class="contact-arrow" aria-hidden="true">→</span></a><a class="contact-choice contact-telegram" href="https://t.me/+12134373999" target="_blank" rel="noopener noreferrer"><span class="contact-choice-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-4 18-6-5-3 3 1-6L3 10 21 3Zm-12 10L21 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></span><span><strong>Continue on Telegram</strong><small>Open a chat with our team.</small></span><span class="contact-arrow" aria-hidden="true">↗</span></a><p class="contact-menu-footnote">Product questions · Availability · Order support</p>`;
  panel.querySelector('.contact-site').setAttribute('href', supportUrl);
  launcher.replaceWith(button);
  document.body.append(panel);
  const setOpen = (open, restoreFocus = false) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('.contact-site').focus();
    else if (restoreFocus) button.focus();
  };
  button.addEventListener('click', () => setOpen(panel.hidden));
  panel.querySelector('.contact-close').addEventListener('click', () => setOpen(false, true));
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false, true);
  });
  document.addEventListener('focusin', event => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
})();
