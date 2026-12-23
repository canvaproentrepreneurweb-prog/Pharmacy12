(() => {
  const fr = window.biopepFrench;
  const t = (en, french) => fr ? french : en;
  const admin = location.pathname.startsWith('/admin');
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let deferred;
  if ('serviceWorker' in navigator) {
    window.biopepServiceWorker = navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'});
    window.biopepServiceWorker.catch(() => {});
  }
  const section = document.createElement('aside');
  section.className = 'pwa-install';
  section.setAttribute('aria-label',t('Application','Application'));
  const text = document.createElement('span');
  text.textContent = admin ? t('Biopep Admin on your phone','Biopep Admin sur votre téléphone') : t('Biopep on your phone','Biopep sur votre téléphone');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = t('Install app','Installer l’application');
  section.append(text,button);
  section.hidden = Boolean(installed());
  document.body.append(section);
  const dialog = document.createElement('dialog');
  dialog.className = 'pwa-guide';
  dialog.setAttribute('aria-labelledby','pwa-guide-title');
  const heading = document.createElement('h2');
  heading.id = 'pwa-guide-title';
  heading.textContent = admin ? t('Install Biopep Admin','Installer Biopep Admin') : t('Install Biopep','Installer Biopep');
  const instructions = document.createElement('p');
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  instructions.textContent = ios
    ? t('In Safari, tap Share, then Add to Home Screen and Add. Open the app from its new icon.','Dans Safari, appuyez sur Partager, puis Sur l’écran d’accueil et Ajouter. Ouvrez ensuite l’application depuis sa nouvelle icône.')
    : t('Open your browser menu (⋮), then choose Install app or Add to Home screen. If this option is missing, open this page in Chrome.','Ouvrez le menu du navigateur (⋮), puis choisissez Installer l’application ou Ajouter à l’écran d’accueil. Si cette option manque, ouvrez cette page dans Chrome.');
  const note = document.createElement('p');
  note.textContent = t('Sign in to your chat or admin account, then enable notifications. Internet is required for the catalog and messages.','Connectez-vous au chat ou à l’administration, puis activez les notifications. Internet est nécessaire pour le catalogue et les messages.');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = t('Got it','Compris');
  close.onclick = () => dialog.close();
  dialog.append(heading,instructions,note,close);
  document.body.append(dialog);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferred = event;
    section.hidden = Boolean(installed());
  });
  window.addEventListener('appinstalled', () => { deferred = null; section.hidden = true; if (dialog.open) dialog.close(); });
  button.onclick = async () => {
    if (!deferred) { dialog.showModal(); return; }
    const prompt = deferred;
    deferred = null;
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result.outcome === 'accepted') section.hidden = true;
    } catch (_) { dialog.showModal(); }
  };
})();
