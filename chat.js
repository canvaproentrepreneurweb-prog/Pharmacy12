(() => {
  const fr = window.biopepFrench;
  const $ = id => document.getElementById(id);
  const t = (en, french) => fr ? french : en;
  const copy = {
    home:t('Back to Biopep','Retour à Biopep'), phone:t('Phone number','Numéro de téléphone'),
    password:t('Password (at least 8 characters)','Mot de passe (8 caractères minimum)'),
    login:t('Sign in','Se connecter'), register:t('Create an account','Créer un compte'),
    logout:t('Sign out','Se déconnecter'), inbox:t('Conversations','Conversations'),
    message:t('Your message','Ton message'), send:t('Send','Envoyer'), catalog:t('Manage products','Gérer les produits'),
    edit:t('Select a product','Sélectionner un produit'), invalid:t('Check the fields.','Vérifie les champs.'),
    forbidden:t('Admin access required.','Accès administrateur requis.'),
    credentials:t('Incorrect phone number or password.','Numéro ou mot de passe incorrect.'),
    existing:t('This number already has an account. Sign in.','Ce numéro a déjà un compte. Connecte-toi.'),
    phoneError:t('Use an international phone number, starting with +.','Saisis le numéro au format international, en commençant par +.'),
    passwordError:t('Choose a password with at least 8 characters.','Choisis un mot de passe de 8 caractères minimum.'),
    invalidProduct:t('Check the product name, slug, category and price.','Vérifie le nom, le lien, la catégorie et le prix.'),
    invalidImage:t('Choose a JPG, PNG or WebP image up to 2 MB.','Choisissez une image JPG, PNG ou WebP de 2 Mo maximum.'),
    notFound:t('Not found.','Introuvable.'), offline:t('Connection unavailable. Please try again; your draft is preserved.','Connexion indisponible. Réessayez ; votre brouillon est conservé.')
  };
  const adminPage = location.pathname.startsWith('/admin');
  let user, active, timer, generation = 0, rendered = '', catalog = {};
  const params = new URLSearchParams(location.search);
  const topic = (params.get('product') || '').slice(0,180);
  const ref = (params.get('ref') || '').slice(0,150);
  if (topic && !adminPage) {
    $('product-context').textContent = t('Availability request: ','Demande de disponibilité : ') + topic;
    $('product-context').hidden = false;
  }
  const treated = $('mark-treated');
  treated.textContent = t('Mark as handled','Marquer comme traitée');
  let pendingThread = null;
  treated.onclick = async () => {
    const thread = pendingThread;
    if (!thread) return;
    try {
      await api('thread-status',{customer:thread.customer,id:thread.latest});
      await refresh();
    } catch (error) { fail(error); }
  };
  document.title = $('title').textContent = adminPage ? t('Biopep administration','Administration Biopep') : t('Biopep chat','Chat Biopep');
  document.querySelectorAll('[data-copy]').forEach(node => node.textContent = copy[node.dataset.copy]);
  $('register').hidden = adminPage;
  const password = $('login-password');
  const passwordToggle = $('password-toggle');
  function showPassword(visible) {
    password.type = visible ? 'text' : 'password';
    passwordToggle.setAttribute('aria-pressed',String(visible));
    passwordToggle.setAttribute('aria-label',visible
      ? t('Hide password','Masquer le mot de passe')
      : t('Show password','Afficher le mot de passe'));
  }
  passwordToggle.onclick = () => showPassword(password.type === 'password');
  showPassword(false);
  $('login').elements.password.autocomplete = adminPage ? 'current-password' : 'off';
  async function api(route, data) {
    try {
      const response = await fetch('/api/' + route, data === undefined ? {} : {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) throw Error(copy[result.error] || copy.invalid);
      return result;
    } catch (error) {
      if (error instanceof TypeError || error instanceof SyntaxError) throw Error(copy.offline);
      throw error;
    }
  }
  const notice = message => $('notice').textContent = message;
  const fail = error => notice(error.message);
  const replyStatus = $('reply-status');
  const replyFeedback = (message,error=false) => {
    replyStatus.textContent = message;
    replyStatus.classList.toggle('reply-error',error);
  };
  function node(tag, text) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  }
  const photoInput = $('chat-photo');
  let attachment = null, photoVersion = 0, photoBusy = false;
  $('choose-photo').textContent = t('Add a photo','Ajouter une photo');
  $('remove-photo').textContent = t('Remove photo','Retirer la photo');
  $('photo-thumbnail').alt = t('Photo to send','Photo à envoyer');
  $('reply').elements.body.placeholder = t('Write a message or add a photo…','Écrivez un message ou ajoutez une photo…');
  function clearPhoto() {
    photoVersion++;
    photoBusy = false;
    if (attachment) URL.revokeObjectURL(attachment.url);
    attachment = null;
    photoInput.value = '';
    $('photo-preview').hidden = true;
    $('photo-thumbnail').removeAttribute('src');
    $('photo-progress').textContent = '';
  }
  $('choose-photo').onclick = () => photoInput.click();
  $('remove-photo').onclick = clearPhoto;
  photoInput.onchange = async () => {
    const file = photoInput.files[0];
    if (!file) return;
    clearPhoto();
    const version = photoVersion;
    photoBusy = true;
    $('photo-progress').textContent = t('Preparing photo…','Préparation de la photo…');
    let sourceUrl;
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 15_000_000) {
        throw Error(t('Choose a JPG, PNG or WebP photo up to 15 MB.','Choisissez une photo JPG, PNG ou WebP de 15 Mo maximum.'));
      }
      sourceUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = sourceUrl;
      await image.decode();
      let prepared = file;
      if (file.size > 2_000_000 || Math.max(image.naturalWidth,image.naturalHeight) > 1600) {
        const scale = Math.min(1,1600 / Math.max(image.naturalWidth,image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(image,0,0,canvas.width,canvas.height);
        prepared = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.85));
      }
      if (!prepared || prepared.size > 2_000_000) throw Error(copy.invalidImage);
      const encoded = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(Error(t('Unable to read this photo.','Impossible de lire cette photo.')));
        reader.readAsDataURL(prepared);
      });
      if (version !== photoVersion) return;
      attachment = {encoded,url:URL.createObjectURL(prepared)};
      $('photo-thumbnail').src = attachment.url;
      $('photo-name').textContent = file.name;
      $('photo-preview').hidden = false;
      $('photo-progress').textContent = t('Photo ready','Photo prête');
    } catch(error) {
      if (version === photoVersion) $('photo-progress').textContent = error.message;
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (version === photoVersion) photoBusy = false;
    }
  };
  function formTask(form, task) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const buttons = [...form.querySelectorAll('button')];
      const controls = [...form.querySelectorAll('input,textarea,select')].filter(control => !control.disabled);
      const submitter = event.submitter;
      form.setAttribute('aria-busy','true');
      submitter?.setAttribute('data-pending','');
      buttons.forEach(button => button.disabled = true);
      controls.forEach(control => control.disabled = true);
      const replying = form.id === 'reply';
      if (replying) replyFeedback('');
      else notice('');
      try { await task(data,event); } catch (error) {
        if (replying) replyFeedback(t('Message not sent. Try again. ','Message non envoyé. Réessayez. ') + error.message,true);
        else fail(error);
      }
      finally {
        buttons.forEach(button => button.disabled = false);
        controls.forEach(control => control.disabled = false);
        form.removeAttribute('aria-busy');
        submitter?.removeAttribute('data-pending');
      }
    });
  }

  function showMessages(messages) {
    const snapshot = JSON.stringify(messages);
    if (snapshot === rendered) return;
    const previousIds = new Set([...$('messages').children].map(item => item.dataset.messageId));
    const updating = Boolean(rendered);
    rendered = snapshot;
    const list = $('messages');
    list.replaceChildren(...messages.map(message => {
      const item = node('article');
      item.className = 'chat-message' + (message.sender === user.phone ? ' message-own' : ' message-incoming');
      item.dataset.messageId = String(message.id);
      if (updating && !previousIds.has(String(message.id))) item.classList.add('message-new');
      const author = message.sender === user.phone ? t('You','Vous') :
        message.sender === message.customer ? message.customer : t('Biopep support','Équipe Biopep');
      const date = new Date(message.created).toLocaleString(fr ? 'fr' : 'en');
      item.append(node('small', author + ' · ' + date));
      if (message.product) item.append(node('div',message.product + (message.product_ref ? ' · ' + message.product_ref : '')));
      if (message.body) item.append(node('p',message.body));
      if (message.image_id) {
        const link = node('a');
        link.href = '/api/chat-image?id=' + encodeURIComponent(message.image_id);
        link.target = '_blank';
        link.rel = 'noopener';
        link.className = 'chat-photo-link';
        link.setAttribute('aria-label',t('Open photo at full size','Ouvrir la photo en grand'));
        const image = node('img');
        image.src = link.href;
        image.alt = t('Photo attached to the message','Photo jointe au message');
        image.loading = 'lazy';
        link.append(image,node('span',t('Open photo','Agrandir la photo')));
        item.append(link);
      }
      return item;
    }));
    list.scrollTop = list.scrollHeight;
  }

  async function refresh() {
    const version = generation;
    if (active && !document.hidden && (!adminPage || pane === 'messages')) {
      const customer = active;
      const messages = await api('messages?customer=' + encodeURIComponent(customer));
      if (version !== generation || active !== customer) return;
      showMessages(messages);
      if (adminPage && messages.length) await api('seen',{customer,id:messages.at(-1).id});
    }
    if (version !== generation || !adminPage) return;
    const threads = await api('threads');
    if (version !== generation) return;
    pendingThread = threads.find(thread => thread.customer === active && thread.pending) || null;
    treated.hidden = !pendingThread;
    const pendingCount = threads.filter(thread => thread.pending).length;
    $('pending-count').textContent = t('Needs reply: ','À traiter : ') + pendingCount;
    const count = threads.reduce((sum, thread) => sum + thread.unread, 0);
    const label = count ? t('Unread messages: ','Messages non lus : ') + count : t('No unread messages','Aucun message non lu');
    if ($('unread').textContent !== label) $('unread').textContent = label;
    document.title = (count ? '(' + count + ') ' : '') + $('title').textContent;
    const previous = $('threads').dataset.snapshot;
    const snapshot = JSON.stringify([active,threads]);
    if (snapshot === previous) return;
    $('threads').dataset.snapshot = snapshot;
    $('threads').replaceChildren(...threads.map(thread => {
      const item = node('div');
      item.className = 'inbox-thread';
      const details = node('div');
      details.className = 'thread-details';
      details.append(node('strong',thread.customer),node('span',thread.pending ?
        t('Needs reply','À traiter') : t('Handled','Traitée')));
      if (thread.unread) details.append(node('small',thread.unread + t(' unread',' non lu(s)')));
      if (thread.product) details.append(node('p',thread.product));
      const preview = node('p',thread.preview || t('Photo','Photo'));
      preview.className = 'thread-preview';
      details.append(preview,node('small',new Date(thread.last_at).toLocaleString(fr ? 'fr' : 'en')));
      const button = node('button',t('Reply','Répondre'));
      button.setAttribute('aria-label',t('Reply to ','Répondre à ') + thread.customer);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(thread.customer === active));
      button.onclick = () => {
        if (active === thread.customer) { $('reply').elements.body.focus(); return; }
        active = thread.customer;
        clearPhoto();
        $('thread-name').textContent = active;
        $('reply').reset();
        replyFeedback('');
        $('messages').replaceChildren();
        rendered = '';
        $('conversation').hidden = false;
        $('reply').elements.body.focus();
        refresh().catch(fail);
      };
      item.append(details,button);
      return item;
    }));
  }

  const productFields = {
    name:t('Product name','Nom du produit'),
    price:t('Price in USD (optional)','Prix en USD (facultatif)'), category:t('Category','Catégorie'),
    availability:t('Availability','Disponibilité'), visibility:t('Visibility','Visibilité'),
    nameFr:t('Name (French)','Nom (français)'), label:t('Label (English)','Libellé (anglais)'),
    labelFr:t('Label (French)','Libellé (français)'), format:t('Format (English)','Format (anglais)'),
    formatFr:t('Format (French)','Format (français)'), description:t('Description (English)','Description (anglais)'),
    descriptionFr:t('Description (French)','Description (français)'), overview:t('Overview (English)','Présentation (anglais)'),
    overviewFr:t('Overview (French)','Présentation (français)')
  };
  const form = $('product-form');
  const more = node('details');
  more.className = 'product-more';
  more.append(node('summary',t('Descriptions and translations','Descriptions et traductions')));
  const imageField = node('label',t('Product photo (JPG, PNG or WebP, 2 MB max)','Photo du produit (JPG, PNG ou WebP, 2 Mo max.)'));
  const picture = node('input');
  picture.type = 'file';
  picture.accept = 'image/jpeg,image/png,image/webp';
  imageField.append(picture);
  const photoPreview = node('img');
  photoPreview.className = 'admin-photo-preview';
  photoPreview.alt = t('Current product photo','Photo actuelle du produit');
  photoPreview.hidden = true;
  imageField.append(photoPreview);
  const basicKeys = ['name','price','category','availability','visibility'];
  for (const [key,label] of Object.entries(productFields)) {
    const input = node(['category','availability','visibility'].includes(key) ? 'select' : /^(overview|description)/.test(key) ? 'textarea' : 'input');
    input.name = key;
    input.required = ['name','category'].includes(key);
    if (key === 'category') {
      for (const [value,text] of Object.entries({peptides:'Peptides',stacks:t('Research stacks','Mélanges de recherche'),supplies:t('Lab supplies','Fournitures de laboratoire')})) {
        const option = node('option',text); option.value = value; input.append(option);
      }
    }
    if (key === 'availability') {
      for (const [value,text] of [['',t('To be confirmed','À confirmer')],['available',t('Available','Disponible')],['unavailable',t('Out of stock','Rupture de stock')]]) {
        const option = node('option',text); option.value = value; input.append(option);
      }
    }
    if (key === 'visibility') {
      for (const [value,text] of [['visible',t('Visible','Visible')],['hidden',t('Hidden','Masqué')]]) {
        const option = node('option',text); option.value = value; input.append(option);
      }
    }
    const wrapper = node('label',label);
    wrapper.append(input);
    (basicKeys.includes(key) ? form : more).append(wrapper);
  }
  form.append(imageField,more);
  form.append(node('button',t('Save product','Enregistrer le produit')));
  function populateProduct() {
    const selected = $('catalog-select').value;
    form.reset();
    for (const key of Object.keys(productFields)) {
      if (catalog[selected]) form.elements[key].value = catalog[selected][key] ?? '';
    }
    form.elements.visibility.value = catalog[selected]?.hidden ? 'hidden' : 'visible';
    picture.required = !catalog[selected];
    const image = catalog[selected]?.image;
    photoPreview.hidden = !image;
    if (image) photoPreview.src = image.startsWith('/catalog-image/') ? image : '/' + encodeURIComponent(image);
    else photoPreview.removeAttribute('src');
  }
  async function loadCatalog(selected = '') {
    catalog = await api('catalog?manage=1');
    const select = $('catalog-select');
    const first = node('option',t('Add a product','Ajouter un produit'));
    first.value = '';
    select.replaceChildren(first,...Object.entries(catalog).map(([slug,product]) => {
      const option = node('option',(fr && product.nameFr || product.name) + (product.hidden ? t(' (hidden)',' (masqué)') : '')); option.value = slug; return option;
    }));
    select.value = selected;
    populateProduct();
  }
  $('catalog-select').onchange = populateProduct;
  formTask(form, async data => {
    const selected = $('catalog-select').value;
    const base = data.name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,135).replace(/-$/,'') || 'product';
    let slug = selected || base;
    for (let suffix = 2; !selected && Object.hasOwn(catalog,slug); suffix++) slug = base + '-' + suffix;
    const file = picture.files[0];
    if (file && file.size > 2_000_000) throw Error(copy.invalidImage);
    const encoded = file ? await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(Error(copy.invalidImage));
      reader.readAsDataURL(file);
    }) : '';
    await api('product',{...data,slug,image:catalog[selected]?.image || '',picture:encoded});
    await loadCatalog(slug);
    notice(t('Product saved.','Produit enregistré.'));
  });

  let pane = 'messages';
  function showPane(next) {
    pane = next;
    $('inbox').hidden = next !== 'messages';
    $('conversation').hidden = next !== 'messages' || !active;
    $('catalog-manager').hidden = next !== 'products';
    $('show-inbox').setAttribute('aria-pressed',String(next === 'messages'));
    $('show-products').setAttribute('aria-pressed',String(next === 'products'));
  }
  if (adminPage) {
    $('show-inbox').textContent = t('Messages','Messages');
    $('show-products').textContent = t('Products','Produits');
    $('show-inbox').onclick = () => showPane('messages');
    $('show-products').onclick = async () => {
      showPane('products');
      try { if (!Object.keys(catalog).length) await loadCatalog(); } catch (error) { fail(error); }
    };
  }

  async function enter(account) {
    clearInterval(timer);
    generation++;
    user = account;
    clearPhoto();
    const allowed = account.phone && (adminPage ? account.admin : !account.admin);
    $('auth').hidden = Boolean(allowed);
    $('space').hidden = !allowed;
    window.biopepPush?.enter(allowed ? account : {}).catch(fail);
    if (!allowed) {
      if (account.phone && adminPage) notice(copy.forbidden);
      if (account.admin && !adminPage) location.assign('/admin');
      return;
    }
    active = adminPage ? null : account.phone;
    rendered = '';
    $('threads').dataset.snapshot = '';
    $('messages').replaceChildren();
    $('inbox').hidden = !adminPage;
    $('conversation').hidden = adminPage;
    $('catalog-manager').hidden = true;
    replyFeedback('');
    $('thread-name').textContent = t('Your conversation','Ta conversation');
    if (topic && !$('reply').elements.body.value) {
      $('reply').elements.body.value = t('Hello, is this product available? ','Bonjour, ce produit est-il disponible ? ') + topic;
    }
    if (adminPage) {
      $('reply').querySelector('[data-copy="message"]').textContent = t('Your reply','Ta réponse');
      $('reply').querySelector('[data-copy="send"]').textContent = t('Send reply','Envoyer la réponse');
      catalog = {};
      showPane('messages');
    }
    if (adminPage && /^\+[1-9]\d{7,14}$/.test(params.get('customer') || '')) {
      active = params.get('customer');
      $('thread-name').textContent = active;
      $('conversation').hidden = false;
    }
    await refresh();
    timer = setInterval(() => refresh().catch(fail), 3500);
  }

  formTask($('login'), async (data,event) => {
    const account = await api(event.submitter?.value || 'login',data);
    $('login').reset();
    showPassword(false);
    await enter(account);
  });
  formTask($('reply'), async data => {
    if (!active) return;
    if (photoBusy) throw Error(t('Wait for the photo to finish preparing.','Attendez la fin de la préparation de la photo.'));
    if (!data.body.trim() && !attachment) throw Error(t('Write a message or add a photo.','Écrivez un message ou ajoutez une photo.'));
    const target = active, photo = attachment;
    await api('messages',{customer:target,body:data.body,picture:photo?.encoded || '',product:adminPage ? '' : topic,ref:adminPage ? '' : ref});
    if (active === target) {
      $('reply').reset();
      clearPhoto();
      replyFeedback(adminPage ? t('Reply sent.','Réponse envoyée.') : t('Message sent.','Message envoyé.'));
    }
    await refresh().catch(fail);
  });
  $('logout').onclick = async () => {
    try { await window.biopepPush?.signout(); await api('logout',{}); notice(''); await enter({}); } catch (error) { fail(error); }
  };
  api('me').then(enter).catch(fail);
})();
