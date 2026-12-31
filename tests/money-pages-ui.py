"""Tax and regular payments: the old parents field is asked about and never overwritten, hidden balances stay hidden, a dollar payment waits for a rate, the 31st is said.
python3 tests/money-pages-ui.py [W H], needs the test server on 4173. Made-up data only."""
import sys
from playwright.sync_api import sync_playwright
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
import os; URL = f"http://127.0.0.1:{os.environ.get('PORT', '4173')}/"
bad = []; ok = lambda c, m: bad.append(m) if not c else None
SEED = """()=>new Promise(res=>{const r=indexedDB.open('keyval-store');r.onsuccess=()=>{const tx=r.result.transaction('keyval','readwrite'),st=tx.objectStore('keyval'),g=st.get('vault:items');g.onsuccess=()=>{const i=g.result||{},y=new Date().getFullYear(),
 put=(kind,d)=>{i[d.id]={id:d.id,kind,data:{...(i[d.id]?.data||{}),...d},rev:Date.now(),deleted:false}};
 for(let m=1;m<=12;m++)put('txn',{id:'t'+m,kind:'income',category:'cat-salary',amount:91234,date:y+'-'+String(m).padStart(2,'0')+'-01'});
 put('txn',{id:'tp',kind:'expense',amount:7777,note:'ประกันสุขภาพแม่',date:y+'-02-02'});
 put('settings',{id:'settings',tax:{[y]:{parents:12000,withheld:43210,life:30000}}});
 put('sub',{id:'su',name:'Dollar',active:true,auto:true,currency:'USD',amount:23,cycle:'monthly',nextDate:y+'-01-31',account:'x'});
 put('sub',{id:'sb',name:'Baht',active:true,auto:false,currency:'THB',amount:55,cycle:'monthly',nextDate:(y+1)+'-02-28',account:'x'});put('txn',{id:'sub-sb-'+(y+1)+'-01-31',kind:'expense',amount:55,date:(y+1)+'-01-31',subId:'sb'});
 st.put(i,'vault:items')};tx.oncomplete=()=>res(1)}})"""
READ = """()=>new Promise(res=>{const r=indexedDB.open('keyval-store');r.onsuccess=()=>{const g=r.result.transaction('keyval').objectStore('keyval').get('vault:items');g.onsuccess=()=>res(g.result)}})"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); cx = b.new_context(viewport={'width': W, 'height': H}); pg = cx.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    rate = {'on': False}
    def prices(r):
        r.fulfill(json={'quotes': [{'symbol': 'THB=X', 'price': 32.5, 'changePct': 0, 'currency': 'THB', 'time': 1}]} if rate['on'] else {'quotes': []})
    cx.route('**/functions/v1/vault-prices*', prices)
    w = pg.wait_for_timeout; T = lambda x: pg.locator(f'[data-testid="{x}"]')
    pg.goto(URL); w(2500); q = pg.get_by_text('ใช้งานแบบออฟไลน์ก่อน'); q.count() and q.click(); w(900); pg.evaluate(SEED)
    def page(h): pg.goto(URL + '#' + h); pg.reload(); w(2600); s = pg.get_by_text('ข้ามทั้งหมด'); s.count() and s.click(); w(300)
    page('tax'); ok(T('tax-parents-ask').count() == 1, 'the old premium is not asked about'); tax0 = T('tax-verdict').inner_text(); ok('฿0' not in tax0, 'tax is 0: ' + tax0)
    ok(T('tax-calc').inner_text().count('%') >= 9 and '35%' in T('tax-calc').inner_text(), 'the table lacks a bracket'); ok('ประกันสุขภาพพ่อแม่ · ประกันสุขภาพแม่' in T('tax-found').inner_text(), 'mother counted as himself')
    pg.screenshot(path=f'/tmp/wk/tax{W}.png', full_page=True)
    T('tax-parents-yes').click(); w(900); ok(not T('tax-parents-ask').count(), 'asked again')
    s = [v for v in pg.evaluate(READ).values() if v['id'] == 'settings'][0]['data']['tax']; s = list(s.values())[0]; ok(s['parents'] == 12000 and s['parentsPremium'] == 12000 and s['life'] == 30000, f'saved {s}')
    pg.get_by_text('กรอกเพิ่มเอง').click(); w(300); ok(T('tax-parentsPremium').input_value() == '12000' and T('tax-parent-count').input_value() == '0', 'fields'); T('tax-parent-count').select_option('2'); w(400)
    ok(T('tax-parentsPremium').input_value() == '12000', 'the number changed the premium')
    page('subs')
    if not T('sub-norate').count(): page('subscriptions')
    ok(T('sub-norate').count() == 1, 'no word about the missing rate'); its = pg.evaluate(READ); ok(not [k for k in its if k.startswith('sub-su-')], 'written without a rate'); pg.screenshot(path=f'/tmp/wk/subs{W}.png')
    # hidden balances
    pg.evaluate("()=>new Promise(res=>{const r=indexedDB.open('keyval-store');r.onsuccess=()=>{const tx=r.result.transaction('keyval','readwrite'),st=tx.objectStore('keyval'),g=st.get('vault:ui');g.onsuccess=()=>st.put({...(g.result||{}),privacy:true},'vault:ui');tx.oncomplete=()=>res(1)}})")
    here = 'subs'; page(here); ok(T('sub-norate').count() == 1, 'not on the page'); t = pg.locator('main, #root').first.inner_text(); ok('$23' not in t, 'the dollar amount shows'); pg.screenshot(path=f'/tmp/wk/subsh{W}.png')
    pg.get_by_text('Dollar').click(); w(600); ok(T('sub-amount').evaluate('e=>getComputedStyle(e).webkitTextSecurity') == 'disc', 'the editor shows the amount')
    page('tax'); pg.get_by_text('กรอกเพิ่มเอง').click(); w(300); t = T('tax').inner_text(); leak = [x for x in ('43,210', '91,234', '1,094', '7,777', '12,000') if x in t]; ok(not leak, f'hidden page shows {leak}')
    ok(pg.evaluate("()=>[...document.querySelectorAll('[data-testid=tax] input[type=number]')].every(e=>getComputedStyle(e).webkitTextSecurity==='disc')"), 'typed amounts show'); ok(pg.evaluate("()=>[...document.querySelectorAll('[data-testid=tax-calc] .bg-ac')].every(e=>e.style.width==='0%')"), 'the bars tell'); pg.screenshot(path=f'/tmp/wk/taxh{W}.png', full_page=True)
    page('subs'); pg.get_by_text('Baht').click(); w(500); ok('31' in T('sub-day').inner_text(), 'the lost day is not in the editor'); pg.get_by_role('button', name='บันทึก', exact=True).click(); w(700); ok(pg.evaluate(READ)['sb']['data']['day'] == 31, 'saved without its day')
    rate['on'] = True; page(here); w(3500); its = pg.evaluate(READ); got = [v['data']['amount'] for k, v in its.items() if k.startswith('sub-su-')]; ok(got and set(got) == {747.5}, f'after the rate {got}')
    d = its['su']['data']; ok(d['day'] == 31, f'day {d.get("day")}')
    ok(not er, f'errors {er[:2]}'); b.close()
print('all fine' if not bad else 'FAILS ' + ' | '.join(bad)); sys.exit(1 if bad else 0)
