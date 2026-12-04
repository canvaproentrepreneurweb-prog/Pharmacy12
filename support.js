/* Account sessions are managed by Supabase Auth; database RLS enforces access. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const admin = document.body.dataset.mode === 'admin';
  const config = window.BIOPEP_SUPPORT || {};
  const statusNames = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' };
  let client, user, active, conversations = [], signup = false, passwordMode = false, staff = false, timer, loading = false, generation = 0;
  let sessionWork = Promise.resolve(), lastStatsAt = 0;
  let product = new URLSearchParams(location.search).get('product')?.slice(0, 180) || '';
  try { if (product) sessionStorage.setItem('biopep-pending-product', product); else if (!admin) product = sessionStorage.getItem('biopep-pending-product') || ''; } catch { /* Storage may be blocked by browser preferences. */ }
  const returnUrl = new URL(admin ? 'admin.html' : 'support.html', location.href).href;
  const show = (id, visible) => { $(id).hidden = !visible; };
  function notice(message = '', error = false) { $('notice').textContent = message; $('notice').classList.toggle('error', error); }
  function fail(error) {
    const raw = error?.message || '';
    if (error?.code === 'invalid_credentials' || /Invalid login credentials/i.test(raw)) {
      if (admin) {
        notice('Unable to sign in. Check your email and password, or use Forgot password to reset it. Administrator accounts must be approved by the site owner.', true);
        return;
      }
      notice('Unable to sign in. New to Biopep? Create an account to get started. Already registered? Reset your password.');
      const create = element('button', 'Create an account', 'secondary');
      create.type = 'button';
      create.addEventListener('click', () => {
        passwordMode = true; signup = true; $('password').value = '';
        renderAuthMode(); notice('Choose a password to create your account. Your email address is already filled in.');
        $('password').focus();
      });
      const recover = element('button', 'Reset password', 'text-button');
      recover.type = 'button';
      recover.addEventListener('click', () => $('forgot-password').click());
      $('notice').append(document.createTextNode(' '), create, document.createTextNode(' '), recover);
      return;
    }
    const known = /Invalid login|Email not confirmed|rate limit|Password|already registered/i.test(raw);
    notice(known ? raw : 'Unable to complete this action. Check your connection and try again. If the problem persists, contact the site administrator.', true);
  }
  async function busy(form, task) {
    const buttons = [...form.querySelectorAll('button')];
    buttons.forEach((b) => { b.disabled = true; });
    notice();
    try { await task(); } catch (error) { fail(error); }
    finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  const checked = ({ data, error }) => { if (error) throw error; return data; };
  function date(value) { return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }); }
  function element(tag, text, className) { const node = document.createElement(tag); node.textContent = text; if (className) node.className = className; return node; }
  function reset() {
    generation++; clearInterval(timer); user = null; active = null; conversations = [];
    $('conversation-list').replaceChildren(); $('messages').replaceChildren(); $('reply').value = '';
    show('workspace', false); show('auth-panel', true); show('recovery-panel', false);
    show('session-loading', false); lastStatsAt = 0;
  }
  function queueSession(session) {
    sessionWork = sessionWork.catch(() => {}).then(() => enter(session));
    return sessionWork;
  }
  async function refreshStats(force = false) {
    if (!admin || !staff || (!force && Date.now() - lastStatsAt < 30000)) return;
    const version = generation;
    const queries = [
      client.from('support_conversations').select('id', { count: 'exact', head: true }),
      client.from('support_conversations').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      client.from('support_conversations').select('id', { count: 'exact', head: true }).eq('status', 'resolved'),
      client.from('support_messages').select('id', { count: 'exact', head: true })
    ];
    const results = await Promise.all(queries);
    if (version !== generation || !user) return;
    const ids = ['stat-requests', 'stat-open', 'stat-resolved', 'stat-messages'];
    results.forEach((result, index) => { $(ids[index]).textContent = result.error ? '—' : new Intl.NumberFormat('en-US').format(result.count ?? 0); });
    $('stats-updated').textContent = results.some((result) => result.error) ? 'Some statistics are temporarily unavailable.' : `Updated ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    lastStatsAt = Date.now();
  }
  function renderList() {
    const list = $('conversation-list'); list.replaceChildren();
    const filter = $('status-filter').value;
    const rows = conversations.filter((item) => !admin || filter === 'all' || item.status === filter);
    if (!rows.length) list.append(element('p', 'No conversations yet.'));
    rows.forEach((item) => {
      const button = element('button', '', `conversation${active?.id === item.id ? ' selected' : ''}`);
      button.type = 'button'; button.setAttribute('aria-pressed', String(active?.id === item.id));
      button.append(element('strong', item.subject), element('small', admin ? item.customer_email : (item.product || 'General enquiry')), element('small', date(item.updated_at)), element('span', statusNames[item.status], `badge ${item.status}`));
      button.addEventListener('click', () => { openThread(item).catch(fail); }); list.append(button);
    });
  }
  async function loadMessages() {
    if (!active || !user) return;
    const id = active.id, version = generation;
    const rows = checked(await client.from('support_messages').select('id,sender_id,sender_role,body,created_at').eq('conversation_id', id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200)).reverse();
    if (version !== generation || active?.id !== id) return;
    const box = $('messages');
    const signature = rows.map((row) => row.id).join(',');
    if (box.dataset.signature === signature) return;
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    const first = !box.childElementCount;
    box.replaceChildren(); box.dataset.signature = signature;
    if (rows.length === 200) box.append(element('small', 'Showing the latest 200 messages.'));
    rows.forEach((row) => {
      const node = element('article', '', `message${row.sender_id === user.id ? ' mine' : ''}`);
      node.append(element('p', row.body), element('small', `${row.sender_role === 'admin' ? 'Biopep support' : 'Customer'} · ${date(row.created_at)}`));
      box.append(node);
    });
    if (first || atBottom) box.scrollTop = box.scrollHeight;
  }
  function renderThreadHeader() {
    $('thread-title').textContent = active.subject;
    $('thread-meta').textContent = [active.product, admin ? active.customer_email : '', `Opened ${date(active.created_at)}`].filter(Boolean).join(' · ');
    $('thread-status').textContent = statusNames[active.status]; $('thread-status').className = `badge ${active.status}`;
    if (document.activeElement !== $('request-status')) $('request-status').value = active.status;
  }
  async function openThread(item) {
    if (active?.id !== item.id) { $('messages').replaceChildren(); delete $('messages').dataset.signature; $('reply').value = ''; }
    active = item; show('thread-empty', false); show('new-form', false); show('thread-content', true); show('status-form', admin);
    renderThreadHeader(); renderList(); await loadMessages();
  }
  async function refresh() {
    if (loading || !user) return;
    loading = true; const version = generation;
    try {
      const data = checked(await client.from('support_conversations').select('*').order('updated_at', { ascending: false }).limit(500));
      if (version !== generation || !user) return;
      conversations = data; renderList();
      await refreshStats();
      if (active) { const item = data.find((row) => row.id === active.id); if (item) { active = item; renderThreadHeader(); } await loadMessages(); }
    } finally { loading = false; }
  }
  function newRequest() {
    active = null; show('thread-empty', false); show('thread-content', false); show('new-form', true);
    $('request-product').value = product; if (product && !$('subject').value) $('subject').value = `Question about ${product}`.slice(0, 120);
    renderList(); $('subject').focus();
  }
  async function enter(session) {
    if (session?.user?.id === user?.id && !$('workspace').hidden) return;
    clearInterval(timer); const version = ++generation; user = session?.user;
    if (!user) { reset(); return; }
    staff = checked(await client.rpc('is_support_admin'));
    if (version !== generation || !user) return;
    if (staff && !admin) { location.replace(new URL('admin.html', location.href).href); return; }
    if (admin && !staff) {
      show('session-loading', false); show('auth-panel', false);
      notice('You are signed in with a customer account. Administrator access must be approved by the site owner.', true);
      const link = element('a', 'Open my messages'); link.href = 'support.html'; $('notice').append(document.createTextNode(' '), link);
      return;
    }
    show('auth-panel', false); show('recovery-panel', false); show('workspace', true); show('filter-label', admin); show('new-conversation', !admin);
    show('session-loading', false); show('admin-dashboard', admin); notice();
    const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'there';
    $('welcome-title').textContent = `Welcome${admin ? ' back' : ''}, ${displayName}.`;
    $('welcome-message').textContent = admin ? 'Your support workspace is ready. Review requests, reply to customers and follow your activity below.' : 'Welcome to Biopep Technologies. Send us your product questions or requests. Our team will reply right here, and your conversations will stay in your account.';
    $('identity').textContent = `${admin ? 'Administrator' : 'Signed in'} · ${user.email}`;
    timer = setInterval(() => { if (!document.hidden) refresh().catch(() => notice('Connection interrupted. Automatic refresh will retry; your draft is preserved.', true)); }, 8000);
    await refresh();
    if (!admin && (product || conversations.length === 0)) newRequest();
  }
  if (!config.supabaseUrl || !config.publishableKey) {
    notice('Messaging is not activated yet. The site administrator needs to connect the support database.', true);
    $('auth-panel').querySelectorAll('button,input').forEach((item) => { item.disabled = true; }); return;
  }
  if (!window.supabase) { notice('The sign-in service could not load. Check your internet connection and reload this page.', true); return; }
  show('auth-panel', false); show('session-loading', true);
  client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  // Browsers decide whether to save credentials. Remember only the email hint.
  try {
    const hint = localStorage.getItem('biopep-login-hint');
    if (hint) { $('email').value = hint; passwordMode = true; renderAuthMode(); }
  } catch { /* Private browsing or disabled local storage. */ }
  // Only offer Google when the project actually has the provider enabled.
  fetch(`${config.supabaseUrl.replace(/\/$/, '')}/auth/v1/settings`, { headers: { apikey: config.publishableKey }, signal: AbortSignal.timeout(10000) })
    .then(async (response) => { if (!response.ok) throw new Error('Settings unavailable'); return response.json(); })
    .then((settings) => {
      const enabled = settings.external?.google === true;
      $('google-signin').disabled = !enabled;
      $('google-note').textContent = enabled ? '' : 'Google sign-in is not available yet. Please use email below.';
    }).catch(() => { $('google-note').textContent = 'Google sign-in could not be loaded. Please use email below.'; });
  $('google-signin').addEventListener('click', async () => {
    $('google-signin').disabled = true; notice();
    try {
      checked(await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnUrl } }));
    } catch (error) { fail(error); }
    finally { $('google-signin').disabled = false; }
  });
  function renderAuthMode() {
    show('password-fields', passwordMode); $('password').required = passwordMode;
    show('auth-switch', passwordMode && !admin); show('forgot-password', passwordMode && !signup);
    $('auth-title').textContent = signup ? 'Create your account' : (admin ? 'Sign in to administration' : 'Good to have you here.');
    $('auth-submit').textContent = !passwordMode ? 'Email me a sign-in link' : (signup ? 'Create account' : 'Sign in');
    $('password-mode').textContent = passwordMode ? 'Email me a sign-in link instead' : 'Use a password instead';
    $('auth-switch').textContent = signup ? 'Already registered? Sign in' : 'New here? Create an account';
    $('password').autocomplete = signup ? 'new-password' : 'current-password';
    $('email-help').textContent = passwordMode ? (signup ? 'Use at least 8 characters for your password.' : 'Welcome back. Enter your password to continue.') : 'A sign-in link, sent straight to your inbox. No password to remember.';
  }
  $('password-mode').addEventListener('click', () => { passwordMode = !passwordMode; signup = false; $('password').value = ''; renderAuthMode(); });
  $('toggle-password').addEventListener('click', () => {
    const reveal = $('password').type === 'password'; $('password').type = reveal ? 'text' : 'password';
    $('toggle-password').textContent = reveal ? 'Hide' : 'Show'; $('toggle-password').setAttribute('aria-label', reveal ? 'Hide password' : 'Show password'); $('toggle-password').setAttribute('aria-pressed', String(reveal));
  });
  $('auth-switch').addEventListener('click', () => {
    signup = !signup; renderAuthMode();
  });
  $('auth-form').addEventListener('submit', (event) => {
    event.preventDefault(); busy(event.currentTarget, async () => {
      if (!passwordMode) {
        checked(await client.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: returnUrl, shouldCreateUser: !admin } }));
        notice('Check your inbox for your sign-in link. If it does not arrive, check your spam folder. You can also use a password.'); return;
      }
      const credentials = { email: $('email').value.trim(), password: $('password').value };
      try { localStorage.setItem('biopep-login-hint', credentials.email); } catch { /* Optional email hint. */ }
      const data = checked(await (signup && !admin ? client.auth.signUp({ ...credentials, options: { emailRedirectTo: new URL('support.html', location.href).href } }) : client.auth.signInWithPassword(credentials)));
      $('password').value = '';
      if (data.session) await queueSession(data.session); else notice('Check your email to confirm your account, then sign in here.');
    });
  });
  $('forgot-password').addEventListener('click', () => busy($('auth-form'), async () => {
    if (!$('email').reportValidity() || !$('email').value.trim()) return;
    checked(await client.auth.resetPasswordForEmail($('email').value.trim(), { redirectTo: new URL(admin ? 'admin.html' : 'support.html', location.href).href }));
    notice('If this address is registered, you will receive a password reset link.');
  }));
  $('recovery-form').addEventListener('submit', (event) => {
    event.preventDefault(); busy(event.currentTarget, async () => {
      checked(await client.auth.updateUser({ password: $('new-password').value })); $('new-password').value = '';
      recovering = false; await queueSession(checked(await client.auth.getSession()).session); notice('Password updated.');
    });
  });
  $('signout').addEventListener('click', () => busy($('workspace'), async () => { checked(await client.auth.signOut()); reset(); notice('You have signed out.'); }));
  $('new-conversation').addEventListener('click', newRequest);
  $('status-filter').addEventListener('change', renderList);
  $('new-form').addEventListener('submit', (event) => {
    event.preventDefault(); busy(event.currentTarget, async () => {
      const subject = $('subject').value.trim(), body = $('first-message').value.trim();
      if (!subject || !body) { notice('Please enter a subject and a message.', true); return; }
      const id = checked(await client.rpc('create_support_request', { request_subject: subject, request_product: product, first_message: body }));
      $('new-form').reset(); await refresh(); const item = conversations.find((row) => row.id === id); if (item) await openThread(item);
      try { sessionStorage.removeItem('biopep-pending-product'); } catch { /* Optional context only. */ }
      notice('Your request has been sent. You can read replies here.');
    });
  });
  $('reply-form').addEventListener('submit', (event) => {
    event.preventDefault(); busy(event.currentTarget, async () => {
      const body = $('reply').value.trim(), id = active?.id;
      if (!body || !id) return;
      checked(await client.from('support_messages').insert({ conversation_id: id, sender_id: user.id, sender_role: staff ? 'admin' : 'customer', body }));
      if (active?.id === id) $('reply').value = '';
      await refresh(); notice('Message sent.');
    });
  });
  $('status-form').addEventListener('submit', (event) => {
    event.preventDefault(); busy(event.currentTarget, async () => {
      checked(await client.from('support_conversations').update({ status: $('request-status').value }).eq('id', active.id).select('id').single());
      lastStatsAt = 0;
      await refresh(); notice('Request status updated.');
    });
  });
  let recovering = location.hash.includes('type=recovery');
  const callback = new URLSearchParams(location.hash.slice(1));
  const queryCallback = new URLSearchParams(location.search);
  if (callback.has('error') || queryCallback.has('error')) {
    const description = queryCallback.get('error_description') || callback.get('error_description') || '';
    const code = queryCallback.get('error_code') || callback.get('error_code') || '';
    const providerFailure = code === 'unexpected_failure' || /exchange external code/i.test(description);
    notice(providerFailure
      ? 'Google sign-in is temporarily unavailable. Please use email or a password below. Our team needs to check the Google sign-in configuration.'
      : 'Sign-in was canceled or the link expired. Please try signing in again.', true);
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') { recovering = true; clearInterval(timer); show('session-loading', false); show('auth-panel', false); show('workspace', false); show('recovery-panel', true); }
    if (event === 'SIGNED_OUT') reset();
    // Run outside the auth callback to avoid holding the SDK's auth lock.
    if (['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED'].includes(event)) {
      setTimeout(() => { if (!recovering) queueSession(session).catch((error) => { show('session-loading', false); show('auth-panel', true); fail(error); }); }, 0);
    }
  });
  client.auth.getSession().then(async (result) => {
    const session = checked(result).session;
    if (recovering && session) { show('session-loading', false); show('auth-panel', false); show('recovery-panel', true); } else await queueSession(session);
  }).catch((error) => { show('session-loading', false); show('auth-panel', true); fail(error); });
})();
