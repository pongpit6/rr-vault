# Local only: needs the private V42 package unzipped at /tmp/dg42 and /tmp/dgpack.
"""Answer the app's Supabase calls from the local V42 files: owner session, dg_* functions, an in-memory save."""
import json, base64, time, csv
ROWS = json.load(open('/tmp/dgpack/rows.json')) + json.load(open('/tmp/dgpack/extra_rows.json')) + json.load(open('/tmp/dgpack/acom_rows.json')) + json.load(open('/tmp/dgpack/world_rows.json'))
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
MODELS = {'d3c': 'D-3 -25th Color Evolution-', 'dac': 'D-Ark -25th Color Evolution-', 'dm': 'Digital Monster', 'dm20': 'Digimon Original (Ver.20th)', 'dmc': 'Digital Monster Color', 'dmgz': 'Digital Monster Color 70th Edition', 'dmh': 'Digital Monster Color Monster Hunter 20th Edition', 'dmx': 'Digital Monster X', 'dmxw': 'Digital Monster Color Digimon Xros Wars 15th Edition', 'dvc': 'Digivice -25th Color Evolution-', 'dvr': 'Digivice Ver.Revival', 'pen': 'Digimon Pendulum', 'pen20': 'Digimon Pendulum Ver. 20th', 'penc': 'Digimon Pendulum Color', 'pengz': 'Digimon Pendulum Color Edition', 'penz': 'Digimon Pendulum Z', 'vbbe': 'Vital Bracelet BE', 'vbdm': 'Vital Bracelet Digital Monster'}
class Mock:
    def __init__(self, owner=True):
        self.owner = owner; self.save = None; self.rev = 0; self.calls = {}; self.puts = []
        self.devices = []; self.lives = []; self.events = []; self.req = {}; self.eid = 0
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
        if fn == 'dg_sprite_index':
            from urllib.parse import urlparse, parse_qs
            q = parse_qs(urlparse(route.request.url).query); o = int(q.get('offset', ['0'])[0]); n = min(1000, int(q.get('limit', ['1000'])[0]))
            return ok([{'asset_id': x['asset_id'], 'model': x['model'], 'sha256': x['sha256'], 'width': 0, 'height': 0} for x in sorted(REG, key=lambda x: x['asset_id'])][o:o + n])
        if fn == 'dg_sprites': return ok([{'sha256': s, 'b64': base64.b64encode(open('/tmp/dgzip/' + PATH[s], 'rb').read()).decode()} for s in a['p_sha'] if s in PATH])
        if fn == 'dg_save_get': return ok([] if self.save is None else [{'data': self.save, 'rev': self.rev, 'updated_at': '2026-12-21T10:00:00Z'}])
        if fn == 'dg_save_put':
            if a['p_rev'] != self.rev: return ok(None)
            self.rev += 1; self.save = a['p_data']; self.puts.append(a['p_data']); return ok(self.rev)
        import uuid, datetime
        today = (datetime.datetime.utcnow() + datetime.timedelta(hours=7)).date().isoformat()
        if fn == 'dg_models': return ok([{'model': m, 'label': l} for m, l in MODELS.items()])
        if fn == 'dg_devices': return ok(self.devices)
        if fn == 'dg_device_save':
            if a.get('p_id'):
                d = next(d for d in self.devices if d['id'] == a['p_id']); d.update(model=a['p_model'], version=a['p_version'], nickname=a['p_nickname'], color=a['p_color'], note=a['p_note'], archived=d['archived'] if a.get('p_archived') is None else a['p_archived']); return ok(d['id'])
            d = {'id': str(uuid.uuid4()), 'model': a['p_model'], 'version': a['p_version'], 'nickname': a['p_nickname'], 'color': a['p_color'], 'note': a['p_note'], 'archived': False, 'created_at': today}
            self.devices.append(d); return ok(d['id'])
        if fn == 'dg_lives':
            out = []
            for l in self.lives:
                ev = [e for e in self.events if e['life'] == l['id']]
                out.append({**l, 'events': [{'id': e['id'], 'kind': e['kind'], 'source': 'manual', 'data': e['data'], 'at': e['data'].get('at')} for e in ev]})
            return ok(out)
        if fn == 'dg_life_begin':
            if a['p_request'] in self.req: return ok(self.req[a['p_request']])
            d = next(d for d in self.devices if d['id'] == a['p_device'])
            l = {'id': str(uuid.uuid4()), 'source': 'manual', 'model': d['model'], 'entry_key': a['p_entry'], 'device_id': d['id'], 'started_at': a['p_at'] or today, 'ended_at': None, 'end_kind': None, 'data': {'version': d['version']}, 'created_at': today}
            self.lives.append(l); self.eid += 1; self.events.append({'id': self.eid, 'life': l['id'], 'kind': 'form', 'data': {'key': a['p_entry'], 'at': a['p_at'] or today, 'note': a.get('p_note')}})
            self.req[a['p_request']] = l['id']; return ok(l['id'])
        if fn == 'dg_life_add':
            if a['p_request'] in self.req: return ok(self.req[a['p_request']])
            self.eid += 1; self.events.append({'id': self.eid, 'life': a['p_life'], 'kind': a['p_kind'], 'data': {'key': a['p_entry'], 'at': a['p_at'] or today, 'note': a.get('p_note')}})
            if a['p_kind'] == 'form': next(l for l in self.lives if l['id'] == a['p_life'])['entry_key'] = a['p_entry']
            self.req[a['p_request']] = self.eid; return ok(self.eid)
        if fn == 'dg_life_end':
            l = next(l for l in self.lives if l['id'] == a['p_life']); l['end_kind'] = a['p_kind']; l['ended_at'] = (a['p_at'] or today) if a['p_kind'] else None; return ok(None)
        if fn == 'dg_event_remove':
            e = next(e for e in self.events if e['id'] == a['p_event']); self.events.remove(e)
            rest = [x for x in self.events if x['life'] == e['life'] and x['kind'] == 'form']
            if not rest: self.lives = [l for l in self.lives if l['id'] != e['life']]
            else: next(l for l in self.lives if l['id'] == e['life'])['entry_key'] = rest[-1]['data']['key']
            return ok(None)
        return route.fulfill(status=404, body='{}')
