"""The place where he learns, walked through: first five minutes, a whole day, the road, switches, the placement, the exam (wrong, then right), repair, a story, a sitting that is kept, free practice. Every screen read by the pixel.
python3 tests/learn-ui.py W H lang [theme] (dev server on 4173, helper /tmp/pw/app.py). Pictures: /tmp/wk/le_<lang>_<n>.png"""
import sys, os; W, H, LG, TH = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], (sys.argv[4] if len(sys.argv) > 4 else 'pixel-night'); sys.argv = ['x']; sys.path[:0] = ['/tmp/pw', os.path.dirname(os.path.abspath(__file__))]
import app, contrast as C; from playwright.sync_api import sync_playwright
out, bad, shots = {}, [], []
def ok(c, m):
    if not c: bad.append(m); print('✗', m)
with sync_playwright() as p:
    b, pg, er = app.boot(p, W, H); w = pg.wait_for_timeout; T = lambda x: pg.locator(f'[data-testid="{x}"]'); J = pg.evaluate
    def S(k, scan=True):
        shots.append(k); pg.screenshot(path=f'/tmp/wk/le_{LG}_{k}.png'); ok(J("()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.ln *')].every(e=>{const r=e.getBoundingClientRect();return !r.width||e.closest('.ln-dots')||getComputedStyle(e).position==='fixed'||r.right<=innerWidth+1})"), f'something leaves the screen: {k}')
        if scan: C.scan(pg, k, '.ln', out, least=4.0, most=6)
    def answer(right=True):
        t = int(T('step-q').get_attribute('data-t') or 0)
        if T('tiles-row').count():
            n = T('tile').count(); order = sorted(range(n), key=lambda i: int(T('tile').nth(i).get_attribute('data-i')))[:t]; order = order if right else (order[::-1] if len(order) > 1 else [(order[0] + 1) % n])
            for i in order: T('tile').nth(i).click()
            T('tiles-check').click()
        elif T('type-in').count(): T('dont-know').click()
        else: pg.locator('[data-testid^=opt-]' + ('[data-right]' if right else ':not([data-right])')).first.click()
        if T('test-next').count(): T('test-next').click()
    def walk(tag, wrong=(), most=260):
        seen, typed = set(), 0
        for k in range(most):
            if T('learn-done').count(): return k
            sig = J("()=>{const m=document.querySelector('.ln-run main > [data-testid]');return (m?.dataset.testid||'?')+'.'+(m?.dataset.k||'')}")
            if sig not in seen: seen.add(sig); w(260); S(f'{tag}_{len(seen)}')
            w(270)
            if T('step-q').count() and not T('tell').count():
                answer(k not in wrong); w(50)
                if k in wrong or k == 3: w(200); S(f'{tag}_a{k}')
            else: T('run-next').last.click(); w(50)
        ok(False, f'{tag} never ends')
    def paper(tag, n, right):
        for k in range(n + 2):
            if not T('test-run').count(): return k
            if k in (0, 9): w(200); S(f'{tag}{k}')
            at = "()=>document.querySelector('[data-testid=test-run]')?.dataset.n??'end'"; w(220); q = J(at); answer(right(k))
            for _ in range(60):
                if J(at) != q: break
                w(30)
    # a device with voices that speak; window.__dumb = it refuses from now on
    pg.add_init_script('''(()=>{const l=['en-US','ja-JP','zh-CN','ko-KR'].map((x)=>({name:'V '+x,lang:x}));const s=new EventTarget();s.getVoices=()=>l;s.cancel=()=>{};s.resume=()=>{};s.speak=(u)=>{setTimeout(()=>{if(window.__dumb){u.onerror?.({error:'synthesis-failed'});return}u.onstart?.({});setTimeout(()=>u.onend?.({}),30)},10)};Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}})()''')
    pg.goto('http://127.0.0.1:4173/#habits'); pg.reload(); w(2500); J("t=>{document.documentElement.dataset.theme=t}", TH); T('habit-vocab').first.click(); w(1500); S('langs'); T(f'pick-{LG}').click(); w(1800); S('start')
    # placement first: somebody who knows half of it
    T('start-test').click(); w(900); S('place_ear'); ok(T('place-hear').is_enabled(), 'he hears it'); T('place-hear').click(); w(500); S('place'); k = 0
    while T('test-run').count() and k < 24: answer(k % 2 == 0); k += 1; w(520)
    ok(T('place-result').count() == 1 and k <= 20, f'the placement ends in {k}'); S('place_end'); T('place-pick').click(); w(500); S('levels'); T('learn-back').click(); w(300)
    if T('start-page').count() == 0: T('learn-back').click(); w(300)
    # he cannot listen now: what is to be heard is shown, the ear is not measured
    T('start-test').click(); w(900); T('place-hear').click(); w(500); k = 0
    while T('test-run').count() and not T('no-ear').count() and k < 6: answer(True); k += 1; w(520)
    ok(T('no-ear').count() == 1, 'a way out of listening'); T('no-ear').click() if T('no-ear').count() else None; w(400); k = 0
    while T('test-run').count() and k < 24: ok(T('step-q').get_attribute('data-k') != 'listen', 'the ear is still asked'); answer(True); k += 1; w(520)
    S('place_quiet'); ok('ฟัง' in T('place-result').inner_text() and T('place-result').locator('.ln-side').count() == 3, 'three sides measured'); T('place-pick').click(); w(300); T('learn-back').click(); w(300)
    if T('start-page').count() == 0: T('learn-back').click(); w(300)
    T('start-zero').click(); w(700); print('first five minutes', walk('zero', (3,))); S('zero_done'); T('done-ok').click(); w(700); S('home'); ok(T('sound-on').count() == 1, 'the way back to listening'); T('sound-on').click(); w(200)
    T('learn-go').click(); w(600); n = int(T('learn-run').get_attribute('data-n')); w(300); [T('run-next').last.click() or w(300) for _ in range(1) if T('run-next').count()]; pos = T('learn-run').get_attribute('data-i'); ok(J("()=>document.activeElement.closest('.ln')&&document.getElementById('root').inert"), 'the keyboard stays in the window'); T('run-x').focus(); pg.keyboard.press('Enter'); w(500); ok(T('learn-home').count() == 1, 'Enter on the pause button pauses'); S('left'); T('learn-go').click(); w(500); ok(pos is None or T('learn-run').get_attribute('data-i') == pos, 'the sitting goes on where he left it'); print('a day', n, 'steps', walk('day', (6, 12))); S('day_done'); T('done-ok').click(); w(700); S('home2')
    # the book of mistakes, a story, the switches
    T('go-stories').click(); w(900); S('stories'); x = pg.locator('[data-testid^=story-]:not([data-testid=story-line])'); ok(x.count() == 16, f'sixteen stories {x.count()}')
    if x.count(): x.first.click(); w(700); S('story'); T('story-line').first.click(); w(150); print('story', walk('story')); T('done-ok').click(); w(500)
    if T('learn-set').count() == 0: T('learn-back').click(); w(400)
    T('learn-set').click(); w(400); S('settings')
    for k in ('thai', 'ruby', 'mean'):
        if T(f'sw-{k}').count(): T(f'sw-{k}').click(); w(80)
    T('min-3').click(); w(200); S('settings2'); T('learn-back').click(); w(400); S('home3')
    # the exam: too many wrong, repair, then right
    T('exam-1').first.click(); w(1200); S('exam_door'); T('exam-go').click(); w(500); paper('exam', 32, lambda i: i % 3 != 0); ok(T('exam-result').count() == 1 and not T('exam-result').get_attribute('data-ok'), 'not passed'); S('exam_no'); T('exam-see').click(); w(200); S('exam_see'); T('exam-fix').click(); w(700); print('repair', walk('fix')); T('done-ok').click(); w(600)
    T('exam-1').first.click(); w(900); T('exam-go').click(); w(400); answer(True); w(300); T('test-x').click(); w(400); T('exam-1').first.click(); w(600); ok(T('exam-resume').count() == 1, 'the exam waits for him'); T('exam-resume').click(); w(400); paper('exb', 32, lambda i: True); ok(T('exam-result').locator('.ln-side').count() == 4, 'four sides measured'); S('exam_yes'); res = T('exam-result'); print('exam right:', res.get_attribute('data-ok'), res.inner_text().split('\n')[1]); T('exam-next').click() if T('exam-next').count() else None; w(700); S('home4')
    if T('learn-home').count() == 0: T('learn-back').click(); w(400)
    # the phone stops speaking in the middle of a paper: the ear leaves it, it is never scored by reading
    T('sec-2').click() if not T('exam-2').count() and T('sec-2').count() else None; w(300)
    if T('exam-2').count():
        T('exam-2').first.click(); w(900); T('exam-go').click(); w(300)
        for _ in range(3): answer(True); w(330)
        T('test-x').click(); w(300); J('()=>{window.__dumb=1}'); T('exam-2').first.click(); w(700); T('exam-resume').click(); w(300); J('()=>0'); k = 0
        kd = lambda: J("()=>document.querySelector('[data-testid=test-run] [data-testid=step-q]')?.dataset.k||'end'")
        while kd() not in ('end', 'listen') and k < 32: answer(True); w(330); k += 1
        w(700); n2 = T('test-run').locator('small').first.inner_text() if T('test-run').count() else ''; ok(kd() != 'listen', 'the ear is asked though nothing is heard'); 
        while T('test-run').count() and k < 40: answer(True); w(330); k += 1
        ok(T('exam-result').locator('.ln-side').count() == 3, f'three sides measured {n2}'); S('exam_deaf'); pg.locator('button:has-text("กลับหน้าเรียน")').last.click(); w(500)
    else: ok(False, 'no exam of the second step')
    T('go-free').click(); w(1200); S('free', scan=False)
    # the phone's back button: a step back inside, then out, and the habits page stands as before
    pg.go_back(); w(500); ok(T('learn-home').count() == 1, 'back: from the free practice to the home of the language'); T('learn-set').click(); w(300); pg.go_back(); w(500); ok(T('learn-home').count() == 1, 'back: from the settings'); pg.go_back(); w(700); ok(T('learn').count() == 0 and '#habits' in pg.url, 'back: out of the place'); S('out', scan=False)
    T('habit-vocab').first.click(); w(900); ok(T('learn-home').count() == 1, 'it opens again at home'); T('learn-back').click(); w(600); ok(T('learn').count() == 0 and not J("()=>history.state?.learn"), 'closed by the cross: nothing is left in the history'); b.close()
C.show(out); print(f'languages {W}x{H} {LG} {TH}: {len(shots)} screens, {len(out)} hard to read, {len(bad)} wrong', er[:3]); print(' '.join(shots)); sys.exit(1 if out or bad or er else 0)
