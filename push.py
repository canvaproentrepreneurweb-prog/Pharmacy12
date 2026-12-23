"""Web Push delivery after a customer's message has been committed."""
import base64
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit, urlencode

SCHEMA = """
create table if not exists push_settings (id integer primary key, private_key text not null, public_key text not null);
create table if not exists push_subscriptions (endpoint text primary key, admin text references accounts(phone), subscription text not null, language text not null);
"""

def setup(db):
    for sql in SCHEMA.split(';'):
        if sql.strip():
            db.execute(sql)
    if not db.execute('select 1 from push_settings where id=1').fetchone():
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives import serialization
        key = ec.generate_private_key(ec.SECP256R1())
        private = key.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
        public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        encode = lambda value: base64.urlsafe_b64encode(value).decode().rstrip('=')
        db.execute('insert into push_settings values (1,?,?) on conflict(id) do nothing', (encode(private), encode(public)))

def valid_subscription(value):
    if not isinstance(value, dict):
        return False
    endpoint = value.get('endpoint', '')
    url = urlsplit(endpoint)
    host = url.hostname or ''
    allowed = host == 'fcm.googleapis.com' or host.endswith('.push.services.mozilla.com') or host == 'web.push.apple.com' or host.endswith('.notify.windows.com')
    keys = value.get('keys', {})
    return (allowed and url.scheme == 'https' and url.port in (None,443) and not url.username
            and len(endpoint) <= 3000 and isinstance(keys,dict)
            and all(isinstance(keys.get(k),str) and 10 <= len(keys[k]) <= 200 for k in ('auth','p256dh')))

def deliver(db, customer, product='', sender_admin=False, only_user=None, only_endpoint=None):
    from pywebpush import webpush, WebPushException
    settings = db.execute('select * from push_settings where id=1').fetchone()
    if not settings:
        return 0
    sql = 'select p.*,a.admin as is_admin from push_subscriptions p join accounts a on a.phone=p.admin where '
    if only_user:
        sql += 'p.admin=?'
        params = [only_user]
    elif sender_admin:
        sql += 'p.admin=? and a.admin=0'
        params = [customer]
    else:
        sql += 'a.admin=1'
        params = []
    if only_endpoint:
        sql += ' and p.endpoint=?'
        params.append(only_endpoint)
    rows = list(db.execute(sql, params))
    def send(row):
        fr = row['language'] == 'fr'
        is_admin = bool(row['is_admin'])
        testing = bool(only_user and not customer)
        title = ('Notification de test' if testing else 'Nouveau message' if is_admin else 'Nouvelle réponse') if fr else (
                 'Test notification' if testing else 'New message' if is_admin else 'New reply')
        payload = {'title': 'Biopep · ' + title,
                   'body': (('Les notifications sont activées.' if fr else 'Notifications are enabled.') if not customer else
                            (customer if is_admin else ('L’équipe Biopep vous a répondu' if fr else 'Biopep has replied to you')) +
                            (' · ' + product if product else '')),
                   'url': ('/admin' + ('?' + urlencode({'customer':customer}) if customer else '')) if is_admin else '/support.html',
                   'tag': 'biopep-' + (customer or 'test')}
        try:
            webpush(subscription_info=json.loads(row['subscription']), data=json.dumps(payload),
                    vapid_private_key=settings['private_key'], vapid_claims={'sub':'https://pha-delta.vercel.app'},
                    ttl=86400, timeout=4, headers={'Urgency':'high'})
            return row['endpoint'], True, False
        except WebPushException as error:
            expired = error.response is not None and error.response.status_code in (404,410)
            logging.warning('Web Push delivery failed: %s', error.response.status_code if error.response is not None else 'network')
            return row['endpoint'], False, expired
        except Exception:
            logging.exception('Web Push delivery failed')
            return row['endpoint'], False, False
    sent = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        for endpoint, success, expired in pool.map(send, rows):
            sent += success
            if expired:
                db.execute('delete from push_subscriptions where endpoint=?', (endpoint,))
    return sent
