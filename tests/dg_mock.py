# Local only: needs the private V42 package unzipped at /tmp/dg42 and /tmp/dgpack (see tests/dg-parity.mjs).
"""Answer the app's Supabase calls from the local V42 files: owner session, dg_* functions, an in-memory save."""
import json, base64, time, csv
ROWS = json.load(open('/tmp/dgpack/rows.json')) + json.load(open('/tmp/dgpack/extra_rows.json'))
PACK = {n: (h, l, g) for n, h, l, g in ROWS}
REG = list(csv.DictReader(open('/tmp/dg42/sprite_register/Existing.csv', encoding='utf-8-sig')))
ASSETS = json.load(open('/tmp/dg42/catalog/assets.json'))
PATH = {x['sha256']: x['path'] for x in ASSETS}
UID = '00000000-0000-4000-8000-000000000001'
def jwt():
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
    return b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': UID, 'role': 'authenticated', 'exp': int(time.time()) + 86400 * 30, 'aud': 'authenticated'}) + '.sig'
SESSION = {'access_token': jwt(), 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 86400 * 30, 'expires_at': int(time.time()) + 86400 * 30,
           'user': {'id': UID, 'aud': 'authenticated', 'role': 'authenticated', 'email': 'test@example.com'}}
class Mock:
    def __init__(self, owner=True):
        self.owner = owner; self.save = None; self.rev = 0; self.calls = {}; self.puts = []
    def install(self, ctx):
        ctx.add_init_script("try{localStorage.setItem('rr-vault-auth', %s)}catch(e){}" % json.dumps(json.dumps(SESSION)))
        ctx.route('**/rest/v1/rpc/dg_*', self.rpc)
        ctx.route('**/rest/v1/vault_items*', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
        ctx.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESSION if 'token' in r.request.url else SESSION['user'])))
    def rpc(self, route):
        fn = route.request.url.split('/rpc/')[1].split('?')[0]; self.calls[fn] = self.calls.get(fn, 0) + 1
        a = json.loads(route.request.post_data or '{}')
        ok = lambda body: route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        if fn == 'dg_is_owner': return ok(self.owner)
        if not self.owner: return route.fulfill(status=403, content_type='application/json', body=json.dumps({'code': '42501', 'message': 'dg: not allowed'}))
        if fn == 'dg_pack_list': return ok([{'name': n, 'version': 'V42', 'sha256': h, 'bytes': l} for n, (h, l, g) in PACK.items()])
        if fn == 'dg_pack': return ok(PACK[a['p_name']][2])
        if fn == 'dg_sprite_index': return ok([{'asset_id': x['asset_id'], 'model': x['model'], 'sha256': x['sha256'], 'width': 0, 'height': 0} for x in REG])
        if fn == 'dg_sprites': return ok([{'sha256': s, 'b64': base64.b64encode(open('/tmp/dgzip/' + PATH[s], 'rb').read()).decode()} for s in a['p_sha'] if s in PATH])
        if fn == 'dg_save_get': return ok([] if self.save is None else [{'data': self.save, 'rev': self.rev, 'updated_at': '2026-12-21T10:00:00Z'}])
        if fn == 'dg_save_put':
            if a['p_rev'] != self.rev: return ok(None)
            self.rev += 1; self.save = a['p_data']; self.puts.append(a['p_data']); return ok(self.rev)
        return route.fulfill(status=404, body='{}')
