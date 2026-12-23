import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get('BIOPEP_DB', ROOT / 'biopep.sqlite3'))
PORT = int(os.environ.get('BIOPEP_PORT', 8765))
PHONE = re.compile(r'\+[1-9]\d{7,14}', re.ASCII)
CATALOG = json.loads((ROOT / 'catalog.json').read_text(encoding='utf-8'))
STATIC = {p.name for p in ROOT.iterdir() if p.suffix in {'.css', '.jpg', '.jpeg', '.png', '.webp', '.svg'}}
STATIC.update({'index.html', 'product.html', 'admin.html', 'support.html', 'script.js',
               'product.js', 'contact-menu.js', 'locale.js', 'chat.js', 'push-admin.js', 'sw.js', 'manifest.webmanifest', 'client.webmanifest', 'push-icon.svg', 'pwa.js', 'offline.html'})
MIME = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
        '.webmanifest':'application/manifest+json', '.css':'text/css; charset=utf-8', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
        '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml'}

DATABASE_URL = os.environ.get('BIOPEP_DATABASE_URL')
ON_VERCEL = os.environ.get('VERCEL') == '1'

class Postgres:
    def __init__(self, url):
        import psycopg
        from psycopg.rows import dict_row
        self.connection = psycopg.connect(url, row_factory=dict_row, prepare_threshold=None,
                                         connect_timeout=8, sslmode='require')
        self.connection.execute('set local search_path to biopep_mvp')

    def execute(self, sql, params=()):
        return self.connection.execute(sql.replace('?', '%s'), params if params else None)

    def __enter__(self):
        return self

    def __exit__(self, kind, value, traceback):
        if kind is None:
            self.connection.commit()
        else:
            self.connection.rollback()

    def close(self):
        self.connection.close()

def connect():
    if DATABASE_URL:
        return Postgres(DATABASE_URL)
    if ON_VERCEL:
        raise RuntimeError('BIOPEP_DATABASE_URL is required on Vercel.')
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys = ON')
    return db

def init():
    if DATABASE_URL:
        with closing(connect()) as db, db:
            db.execute((ROOT / "supabase-mvp.sql").read_text(encoding="utf-8"))
            from push import setup
            setup(db)
        return
    with closing(connect()) as db, db:
        db.executescript("""
        create table if not exists accounts(phone text primary key, salt text, digest text, admin int not null default 0);
        create table if not exists sessions(token text primary key, phone text references accounts(phone), expires integer not null);
        create table if not exists messages(id integer primary key autoincrement, customer text references accounts(phone),
          sender text references accounts(phone), body text not null, product text not null, created text default (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
        create table if not exists reads(admin text, customer text, last_id integer, primary key(admin, customer));
        create table if not exists thread_status(customer text primary key references accounts(phone), through_id integer not null);
        create table if not exists product_images(id text primary key, mime text not null, bytes blob not null);
        create table if not exists products(slug text primary key, data text not null);
        create table if not exists chat_images(id text primary key, customer text references accounts(phone), mime text not null, bytes blob not null);
        """)
        from push import setup
        setup(db)
        columns = {row["name"] for row in db.execute("pragma table_info(messages)")}
        if "product_ref" not in columns:
            db.execute("alter table messages add column product_ref text not null default ''")
        if "image_id" not in columns:
            db.execute("alter table messages add column image_id text not null default ''")

def provision():
    from argparse import ArgumentParser
    from getpass import getpass
    parser = ArgumentParser()
    parser.add_argument('--admin', nargs=2, required=True)
    admins = parser.parse_args().admin
    if len(set(admins)) != 2 or any(not PHONE.fullmatch(p) for p in admins):
        parser.error('Supply two distinct numbers in international format.')
    passwords = [getpass(f'Password for {p}: ') for p in admins]
    if any(not 8 <= len(p) <= 128 for p in passwords):
        parser.error('Use 8 to 128 characters per password.')
    with closing(connect()) as db, db:
        db.execute('delete from sessions where phone in (select phone from accounts where admin=1) or phone in (?,?)', admins)
        db.execute('update accounts set admin=0 where admin=1')
        for phone, password in zip(admins, passwords):
            salt = secrets.token_hex(16)
            db.execute('insert into accounts values (?,?,?,1) on conflict(phone) do update set salt=excluded.salt,digest=excluded.digest,admin=1',
                       (phone, salt, digest(password, salt)))

def digest(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600_000).hex()

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

class Invalid(Exception):
    def __init__(self, code, status=400):
        self.code, self.status = code, status

class Server(BaseHTTPRequestHandler):
    def send_data(self, body, mime, status=200, cookie=None):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if cookie:
            secure = '; Secure' if ON_VERCEL else ''
            self.send_header('Set-Cookie', f'biopep={cookie}; Path=/; HttpOnly; SameSite=Strict{secure}')
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, data, status=200, cookie=None):
        self.send_data(json.dumps(data, ensure_ascii=False).encode(), 'application/json', status, cookie)

    def do_GET(self):
        self.process_biopep_request(False)

    def do_POST(self):
        self.process_biopep_request(True)

    def process_biopep_request(self, post):
        url = urlsplit(self.path)
        try:
            if not url.path.startswith('/api/'):
                if post:
                    raise Invalid('notFound', 404)
                path = {'/':'index.html', '/admin':'admin.html', '/support':'support.html'}.get(url.path, url.path[1:])
                if path.startswith('catalog-image/'):
                    with closing(connect()) as db:
                        picture = db.execute('select mime, bytes from product_images where id=?',(path.split('/',1)[1],)).fetchone()
                    if not picture:
                        raise Invalid('notFound',404)
                    self.send_data(picture['bytes'],picture['mime'])
                    return
                if path not in STATIC:
                    raise Invalid('notFound', 404)
                file = ROOT / path
                self.send_data(file.read_bytes(), MIME[file.suffix])
                return

            self.push_message = None
            payload = {}
            if post:
                scheme = 'https' if ON_VERCEL else 'http'
                expected_origin = f'{scheme}://{self.headers.get("Host")}'
                if self.headers.get('Origin') != expected_origin or self.headers.get_content_type() != 'application/json':
                    raise Invalid('forbidden', 403)
                length = int(self.headers.get('Content-Length', 0))
                if not 0 < length <= (2_850_000 if url.path in {'/api/product','/api/messages'} else 32768):
                    raise Invalid('invalid')
                payload = json.loads(self.rfile.read(length))
                if not isinstance(payload, dict):
                    raise Invalid('invalid')
            cookies = SimpleCookie(self.headers.get('Cookie', ''))
            token = token_hash(cookies['biopep'].value) if 'biopep' in cookies else ''
            with closing(connect()) as db, db:
                user = db.execute("""select a.phone, a.admin from accounts a join sessions s using(phone)
                                  where s.token=? and s.expires>?""", (token,int(time.time()))).fetchone()
                if not post and url.path == '/api/chat-image':
                    if not user:
                        raise Invalid('credentials',401)
                    picture = db.execute('select * from chat_images where id=?',(parse_qs(url.query).get('id',[''])[0],)).fetchone()
                    if not picture or not (user['admin'] or picture['customer'] == user['phone']):
                        raise Invalid('notFound',404)
                    self.send_data(bytes(picture['bytes']),picture['mime'])
                    return
                result, cookie = self.api(db, url.path[5:], post, payload, parse_qs(url.query), user, token)
            if self.push_message:
                try:
                    from push import deliver
                    with closing(connect()) as push_db, push_db:
                        deliver(push_db, *self.push_message)
                except Exception:
                    import logging
                    logging.exception('Notification failed; message already saved')
            self.send_json(result, cookie=cookie)
        except Invalid as error:
            self.send_json({'error':error.code}, error.status)
        except (ValueError, TypeError):
            self.send_json({'error':'invalid'}, 400)

    def api(self, db, route, post, data, query, user, token):
        if not post and route == 'catalog':
            catalog = CATALOG | {row['slug']:json.loads(row['data']) for row in db.execute('select * from products')}
            if user and user['admin'] and query.get('manage') == ['1']:
                return catalog, None
            return {slug:item for slug,item in catalog.items() if not item.get('hidden')}, None
        if not post and route == 'config':
            whatsapp = re.sub(r'[\s()-]', '', os.environ.get('BIOPEP_WHATSAPP', ''))
            return {'whatsapp':whatsapp[1:] if PHONE.fullmatch(whatsapp) else ''}, None
        if not post and route == 'me':
            return dict(user) if user else {}, None
        if post and route in {'login', 'register'}:
            phone = re.sub(r'[\s()-]', '', field(data, 'phone', 32))
            password = field(data, 'password', 128, trim=False)
            if not PHONE.fullmatch(phone):
                raise Invalid('phoneError')
            if len(password) < 8:
                raise Invalid('passwordError')
            account = db.execute('select * from accounts where phone=?', (phone,)).fetchone()
            if route == 'register':
                salt = secrets.token_hex(16)
                created = db.execute('insert into accounts values (?,?,?,0) on conflict(phone) do nothing',
                                     (phone,salt,digest(password,salt)))
                if created.rowcount != 1:
                    raise Invalid('existing',409)
            elif not account or not hmac.compare_digest(account['digest'], digest(password, account['salt'])):
                raise Invalid('credentials', 401)
            session = secrets.token_urlsafe(32)
            now = int(time.time())
            db.execute('delete from sessions where token=? or expires<=?', (token,now))
            db.execute('insert into sessions values (?,?,?)', (token_hash(session),phone,now+604800))
            return {'phone':phone, 'admin':bool(account and account['admin'])}, session
        if post and route == 'logout':
            db.execute('delete from sessions where token=?', (token,))
            return {}, 'deleted; Max-Age=0'
        if not user:
            raise Invalid('credentials', 401)
        is_admin, phone = user['admin'], user['phone']
        if route in {'push-config','push-subscribe','push-unsubscribe','push-test'}:
            if not post and route == 'push-config':
                setting = db.execute('select public_key from push_settings where id=1').fetchone()
                return {'publicKey':setting['public_key'] if setting else ''}, None
            if post and route == 'push-subscribe':
                from push import valid_subscription
                subscription = data.get('subscription')
                if not valid_subscription(subscription):
                    raise Invalid('invalid')
                db.execute('insert into push_subscriptions values (?,?,?,?) on conflict(endpoint) do update set admin=excluded.admin,subscription=excluded.subscription,language=excluded.language',
                           (subscription['endpoint'],phone,json.dumps(subscription),'fr' if data.get('language') == 'fr' else 'en'))
                return {}, None
            if post and route == 'push-unsubscribe':
                db.execute('delete from push_subscriptions where endpoint=? and admin=?',(field(data,'endpoint',3000),phone))
                return {}, None
            if post and route == 'push-test':
                from push import deliver
                endpoint = field(data,'endpoint',3000)
                if not endpoint:
                    raise Invalid('invalid')
                return {'sent':deliver(db,'',only_user=phone,only_endpoint=endpoint)}, None
            raise Invalid('notFound',404)
        if not post and route == 'threads' and is_admin:
            threads = db.execute("""select m.customer, max(m.id) as latest,
                 (select body from messages where customer=m.customer order by id desc limit 1) as preview,
                 (select created from messages where customer=m.customer order by id desc limit 1) as last_at,
                 (select product from messages where customer=m.customer and product<>'' order by id desc limit 1) as product,
                 coalesce(max(case when m.sender=m.customer then m.id else 0 end),0)>coalesce(ts.through_id,0) as pending,
                 sum(case when m.sender=m.customer and m.id>coalesce(r.last_id,0) then 1 else 0 end) as unread
                 from messages m left join reads r on r.admin=? and r.customer=m.customer
                 left join thread_status ts on ts.customer=m.customer
                 group by m.customer,ts.through_id order by pending desc, latest desc""", (phone,))
            return [dict(row) for row in threads], None
        if post and route == 'thread-status' and is_admin:
            customer = field(data,'customer',32)
            through = data.get('id')
            if not isinstance(through,int) or not db.execute(
                    'select 1 from messages where customer=? and id=?',(customer,through)).fetchone():
                raise Invalid('invalid')
            db.execute('insert into thread_status values (?,?) on conflict(customer) do update set through_id=case when thread_status.through_id>excluded.through_id then thread_status.through_id else excluded.through_id end',
                       (customer,through))
            return {}, None
        if route == 'messages':
            customer = (data.get('customer') if post else query.get('customer',[None])[0]) if is_admin else phone
            if not isinstance(customer, str) or not PHONE.fullmatch(customer):
                raise Invalid('invalid')
            if is_admin and not db.execute('select 1 from messages where customer=?', (customer,)).fetchone():
                raise Invalid('notFound', 404)
            if post:
                body = field(data, 'body', 4000)
                picture_data = data.get('picture','')
                if not body and not picture_data:
                    raise Invalid('invalid')
                product = field(data,'product',180)
                product_ref = field(data,'ref',150)
                image_id = ''
                if picture_data:
                    picture,mime = decode_image(picture_data)
                    image_id = secrets.token_hex(16)
                    db.execute('insert into chat_images values (?,?,?,?)',(image_id,customer,mime,picture))
                db.execute('insert into messages(customer,sender,body,product,product_ref,image_id) values (?,?,?,?,?,?)',
                           (customer,phone,body,product,product_ref,image_id))
                product = field(data,'product',180)
                if not product:
                    previous = db.execute("select product from messages where customer=? and product<>'' order by id desc limit 1",(customer,)).fetchone()
                    product = previous['product'] if previous else ''
                self.push_message = (customer,product,bool(is_admin))
                return {}, None
            rows = db.execute('select * from messages where customer=? order by id desc limit 200', (customer,))
            return [dict(row) for row in reversed(rows.fetchall())], None
        if post and route == 'seen' and is_admin:
            db.execute("""insert into reads select ?,customer,max(id) from messages where customer=? and id<=?
                        group by customer on conflict(admin,customer) do update set last_id=case when reads.last_id>excluded.last_id then reads.last_id else excluded.last_id end""",
                       (phone,field(data,'customer',32),int(data['id'])))
            return {}, None
        if post and route == 'product' and is_admin:
            slug = field(data, 'slug', 150)
            product = {key:field(data,key,4000 if key.startswith(('description','overview')) else 200)
                       for key in ('name','nameFr','price','category','label','labelFr','format','formatFr',
                                   'image','description','descriptionFr','overview','overviewFr','availability')}
            if product['availability'] not in {'','available','unavailable'}:
                raise Invalid('invalidProduct')
            if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',slug) or not product['name'] or product['category'] not in {'peptides','stacks','supplies'}:
                raise Invalid('invalidProduct')
            if product['price'] and not re.fullmatch(r'[0-9]{1,8}(\.[0-9]{1,2})?', product['price']):
                raise Invalid('invalidProduct')
            product['hidden'] = data.get('visibility') == 'hidden'
            picture_data = data.get('picture')
            if picture_data:
                try:
                    picture = base64.b64decode(picture_data,validate=True)
                except (ValueError,TypeError,binascii.Error):
                    raise Invalid('invalidImage')
                if not picture or len(picture)>2_000_000:
                    raise Invalid('invalidImage')
                mime = next((kind for signature,kind in [(b'\xff\xd8\xff','image/jpeg'),(b'\x89PNG\r\n\x1a\n','image/png')] if picture.startswith(signature)),None)
                if mime is None and picture.startswith(b'RIFF') and picture[8:12]==b'WEBP':
                    mime = 'image/webp'
                if mime is None:
                    raise Invalid('invalidImage')
                image_id = hashlib.sha256(picture).hexdigest()
                db.execute('insert into product_images values (?,?,?) on conflict(id) do nothing',(image_id,mime,picture))
                product['image'] = '/catalog-image/' + image_id
            image = product['image']
            existing_file = image in STATIC and Path(image).suffix in {'.jpg','.jpeg','.png','.webp'}
            uploaded_file = image.startswith('/catalog-image/') and db.execute(
                'select 1 from product_images where id=?',(image.rsplit('/',1)[1],)).fetchone()
            if not (existing_file or uploaded_file):
                raise Invalid('invalidImage')
            db.execute('insert into products values (?,?) on conflict(slug) do update set data=excluded.data',
                       (slug,json.dumps(dict(product,slug=slug))))
            return {}, None
        raise Invalid('forbidden', 403)

def field(data, key, max_length, trim=True):
    value = data.get(key, '')
    if not isinstance(value, str) or len(value) > max_length:
        raise Invalid('invalid')
    return value.strip() if trim else value

def decode_image(encoded):
    try:
        picture = base64.b64decode(encoded,validate=True)
    except (ValueError,TypeError,binascii.Error):
        raise Invalid('invalidImage')
    if not picture or len(picture)>2_000_000:
        raise Invalid('invalidImage')
    mime = next((kind for signature,kind in [(b'\xff\xd8\xff','image/jpeg'),(b'\x89PNG\r\n\x1a\n','image/png')] if picture.startswith(signature)),None)
    if mime is None and picture.startswith(b'RIFF') and picture[8:12]==b'WEBP':
        mime = 'image/webp'
    if mime is None:
        raise Invalid('invalidImage')
    return picture,mime

if __name__ == '__main__':
    import sys
    init()
    if len(sys.argv) > 1:
        provision()
    else:
        print(f'Biopep local: http://127.0.0.1:{PORT}', flush=True)
        ThreadingHTTPServer(('127.0.0.1', PORT), Server).serve_forever()
