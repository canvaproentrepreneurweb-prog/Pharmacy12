(() => {
  const fr = window.biopepFrench;
  const t = (en, french) => fr ? french : en;
  const $ = id => document.getElementById(id);
  let registration, publicKey, enabled = false, account = '', currentEndpoint = '', role = false;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function api(route, data) {
    const response = await fetch('/api/' + route, data === undefined ? {} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw Error(t('Unable to save notifications. Try again.','Impossible d’enregistrer les notifications. Réessayez.'));
    return result;
  }
  function render() {
    $('push-enable').textContent = enabled ? t('Disable on this device','Désactiver sur cet appareil') : t('Enable on this device','Activer sur cet appareil');
    $('push-test').hidden = !enabled;
  }
  async function save(subscription) {
    await api('push-subscribe',{subscription:subscription.toJSON(),language:fr ? 'fr' : 'en'});
    enabled = true;
    currentEndpoint = subscription.endpoint;
    render();
  }
  window.biopepPush = {
    async enter(user) {
      const panel = $('push-panel');
      panel.hidden = !user.phone;
      if (!user.phone) { account = ''; return; }
      if (account === user.phone) return;
      account = user.phone;
      role = Boolean(user.admin);
      enabled = false;
      currentEndpoint = '';
      $('push-title').textContent = t('Phone notifications','Notifications sur téléphone');
      $('push-test').textContent = t('Send a test','Envoyer un test');
      $('push-help').textContent = role
        ? t('Be notified when a customer writes, even with the app closed.','Soyez averti lorsqu’un client écrit, même avec l’application fermée.')
        : t('Be notified when Biopep replies, even with the app closed.','Soyez averti lorsque Biopep vous répond, même avec l’application fermée.');
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      $('push-enable').disabled = false;
      render();
      if (ios && !standalone) {
        $('push-enable').disabled = true;
        $('push-status').textContent = t('On iPhone: Share → Add to Home Screen. Open the app from its icon, sign in, then enable notifications (iOS 16.4 or later).','Sur iPhone : Partager → Sur l’écran d’accueil. Ouvrez l’application depuis son icône, connectez-vous puis activez les notifications (iOS 16.4 ou ultérieur).');
        return;
      }
      if (!supported) {
        $('push-enable').disabled = true;
        $('push-status').textContent = t('Use a compatible browser. On iPhone, open the site from your Home Screen.','Utilisez un navigateur compatible. Sur iPhone, ouvrez le site depuis l’écran d’accueil.');
        return;
      }
      try {
        registration = await (window.biopepServiceWorker || navigator.serviceWorker.register('/sw.js'));
        await navigator.serviceWorker.ready;
        publicKey = (await api('push-config')).publicKey;
        if (!publicKey) throw Error(t('Notifications are not configured yet.','Les notifications ne sont pas encore configurées.'));
        const existing = await registration.pushManager.getSubscription();
        if (existing && Notification.permission === 'granted') await save(existing);
        $('push-status').textContent = enabled ? t('Enabled on this device.','Activées sur cet appareil.') : '';
      } catch(error) { $('push-status').textContent = error.message; }
    },
    async signout() {
      if (!registration) return;
      const sub = await registration.pushManager.getSubscription();
      if (sub) {
        await api('push-unsubscribe',{endpoint:sub.endpoint});
        await sub.unsubscribe();
      }
      enabled = false;
      currentEndpoint = '';
      account = '';
    }
  };
  $('push-enable').onclick = async () => {
    const button = $('push-enable');
    button.disabled = true;
    try {
      if (enabled) {
        await window.biopepPush.signout();
        $('push-status').textContent = t('Disabled on this device.','Désactivées sur cet appareil.');
      } else {
        if (!registration || !publicKey) throw Error(t('Reload the page and try again.','Rechargez la page puis réessayez.'));
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw Error(t('Allow notifications in your browser settings, then try again.','Autorisez les notifications dans les réglages du navigateur puis réessayez.'));
        const raw = atob(publicKey.replace(/-/g,'+').replace(/_/g,'/'));
        const key = Uint8Array.from(raw, c => c.charCodeAt(0));
        const sub = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        await save(sub);
        $('push-status').textContent = t('Enabled. Send a test to check reception.','Activées. Envoyez un test pour vérifier la réception.');
      }
      render();
    } catch(error) { $('push-status').textContent = error.message; }
    finally { button.disabled = false; }
  };
  $('push-test').onclick = async () => {
    $('push-test').disabled = true;
    try {
      const result = await api('push-test',{endpoint:currentEndpoint});
      $('push-status').textContent = result.sent ? t('Test sent. Check your notifications.','Test envoyé. Vérifiez vos notifications.') : t('Test could not be delivered. Disable and enable notifications, then retry.','Le test n’a pas pu être envoyé. Désactivez puis réactivez les notifications et réessayez.');
    } catch(error) { $('push-status').textContent = error.message; }
    finally { $('push-test').disabled = false; }
  };
})();
