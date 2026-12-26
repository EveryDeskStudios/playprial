# Three real browser "phones" against the real server, with bad connections, a sleeping server and no signal at all.
#   pip install playwright && playwright install chromium      then: python3 test/phones_test.py
import atexit, codecs, json, os, socket, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT, LINE = 8131, 8132; URL = f'http://localhost:{PORT}/'
def server():
    p = subprocess.Popen(['node', 'server/server.js'], cwd=HERE, env={**os.environ, 'PORT': str(PORT), 'PACE': '.35'}, stdout=subprocess.PIPE, text=True); atexit.register(p.kill); assert 'running' in p.stdout.readline(), 'the port is in use'; return p
class Line:                                               # a phone line that can be cut, or go silent, on demand
    def __init__(s):
        s.pairs, s.up = [], True; s.l = socket.socket(); s.l.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.l.bind(('127.0.0.1', LINE)); s.l.listen(50); threading.Thread(target=s.serve, daemon=True).start()
    def serve(s):
        while True:
            a, _ = s.l.accept()
            if not s.up: a.close(); continue
            try: b = socket.create_connection(('127.0.0.1', PORT))
            except OSError: a.close(); continue
            pair = {'a': a, 'b': b, 'mute': False}; s.pairs.append(pair)
            for x, y in ((a, b), (b, a)): threading.Thread(target=s.pump, args=(x, y, pair), daemon=True).start()
    def pump(s, x, y, pair):
        try:
            while (d := x.recv(65536)):
                if not pair['mute']: y.sendall(d)
        except OSError: pass
        if not pair['mute']:
            for k in (x, y):
                try: k.close()
                except OSError: pass
    def cut(s):
        s.up = False
        for p in s.pairs:
            for k in (p['a'], p['b']):
                try: k.shutdown(socket.SHUT_RDWR)
                except OSError: pass
        s.pairs = []
    def mute(s):
        for p in s.pairs: p['mute'] = True
        s.pairs = []
RUDE = codecs.decode('CRAVF', 'rot13'); checks = []
def ok(name, cond, extra=''): checks.append((name, bool(cond))); print('ok  ' if cond else 'FAIL', name, extra, flush=True)
V = 'window.prial.view'
def until(pg, js, timeout=15000):                         # polls from outside: the page's own security policy forbids eval inside it
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            if pg.evaluate(js): return
        except Exception as e:
            if 'navigation' not in str(e) and 'destroyed' not in str(e): raise
        time.sleep(.05)
    raise TimeoutError(js)
def play(pages, secs):
    n = [0] * len(pages); end = time.time() + secs
    while time.time() < end:
        for i, pg in enumerate(pages):
            if pg.evaluate(f'!!{V}?.L'):
                b = (pg.query_selector('button:text-is("Look")') if n[i] % 3 == 0 else None) or pg.query_selector('button:has-text("See,")') or pg.query_selector('#acts .main')
                try: b.click(timeout=2000); n[i] += 1
                except Exception: pass
        time.sleep(.15)
    return n
srv, line = server(), Line()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
    def phone(url, wait=True):
        c = b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=.6, has_touch=True, is_mobile=True, user_agent=UA, reduced_motion='reduce', permissions=['clipboard-read', 'clipboard-write']); pg = c.new_page(); pg.bad = []
        pg.on('pageerror', lambda e: pg.bad.append(str(e))); pg.on('console', lambda m: pg.bad.append(m.text) if m.type == 'error' and 'ERR_CONNECTION' not in m.text and 'WebSocket connection' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.goto(url); until(pg, 'window.prial?.scene && document.getElementById("load").hidden', timeout=60000); return pg
    ann = phone(URL); cdp = ann.context.new_cdp_session(ann)
    ann.click('#goPeople'); ann.click('text=Open a table'); ok('a name is asked for', ann.is_visible('text=Type a name so your friends'))
    ann.fill('#nick', RUDE.lower().replace('e', '3')); ann.click('text=Open a table'); ok('a rude name is refused', ann.is_visible('text=isn’t allowed at the table') and ann.input_value('#nick') == ''); ann.screenshot(path='/tmp/s/rude.png')
    ann.fill('#nick', 'Ann'); ann.click('text=Open a table'); ann.wait_for_selector('text=Deal the cards', timeout=15000)
    code = ann.inner_text('#sheet h2').split()[-1]; link = ann.inner_text('.link'); ok('the lobby shows a link to send', link == URL + '#' + code, link); ann.screenshot(path='/tmp/s/host_lobby.png')
    bob = phone(link); bob.wait_for_selector('text=Join table ' + code); bob.screenshot(path='/tmp/s/invite.png'); bob.fill('#nick', 'Bob'); bob.click('text=Sit down'); bob.wait_for_selector('text=Waiting for the host')
    cy = phone(f'http://localhost:{LINE}/'); cy.click('#goPeople'); cy.fill('#nick', 'Cy'); cy.fill('#code', code.lower()); cy.click('.pair >> text=Join'); cy.wait_for_selector('text=Waiting for the host')
    until(ann, 'document.querySelectorAll("#sheet .ppl .av").length === 3'); ann.click('text=Deal the cards'); three = [ann, bob, cy]; n = play(three, 14); ok('all three are playing', all(x > 0 for x in n), n)
    names = bob.evaluate(f'{V}.P.filter(p => !p.x).map(p => p.n)'); ok('friends see each other by name', sorted(names) == ['Ann', 'Bob', 'Cy'], names)
    ok('nobody is sent anyone else’s cards', all(pg.evaluate(f'{V}.P.every(p => !("cards" in p))') for pg in three))
    seat = bob.evaluate(V + '.me'); bob.reload(); bob.wait_for_selector('text=You were sitting at this table', timeout=60000); bob.click('text=Go back to the table'); until(bob, f'!!{V}', timeout=15000); ok('a reload keeps your seat', bob.evaluate(V + '.me') == seat)
    seat = cy.evaluate(V + '.me'); line.cut(); until(cy, 'document.getElementById("tally").textContent.includes("Reconnecting")', timeout=15000); time.sleep(5); line.up = True; time.sleep(6); play(three, 4); ok('a dropped line keeps your seat', cy.evaluate(f'{V}.me') == seat and not cy.evaluate(f'({V}.off || []).includes({V}.me)'))
    line.mute(); cy.evaluate(f'{V}.stale = true'); play([ann, bob], 26); ok('a line that goes silent is redialled', cy.evaluate(f'{V}.me') == seat and not cy.evaluate(f'{V}.stale'))   # a fresh view can only come over a new line
    dup = bob.context.new_page(); dup.goto(URL); dup.wait_for_selector('text=You were sitting at this table', timeout=60000); dup.click('text=Go back to the table'); bob.wait_for_selector('text=in another window', timeout=15000); until(dup, f'!!{V}', timeout=15000); ok('one seat, one window: no tug of war', True); dup.click('#menu'); ok('the invite link is in the menu too', dup.is_visible('.link')); dup.click('text=Leave the table'); time.sleep(1)
    ok('leaving frees the seat', 'Bob' not in ann.evaluate(f'{V}.P.filter(p => !p.g).map(p => p.n)')); ok('leaving clears the link', dup.evaluate('location.hash') == '')
    cheat = '([code, name]) => new Promise(r => { const w = new WebSocket(location.origin.replace("http", "ws")); w.onopen = () => w.send(JSON.stringify({ t: "join", code, name })); w.onmessage = e => { const m = JSON.parse(e.data); if (m.t === "view") { r(m.v.P.map(p => p.n)); w.send(JSON.stringify({ t: "leave" })); } }; })'
    seen = dup.evaluate(cheat, [code, RUDE]); ok('a rude name sent straight to the server becomes Guest', 'Guest' in seen and RUDE not in seen, seen)
    dup.click('#who'); dup.fill('#name', RUDE); dup.click('#sheet .main'); ok('and cannot be picked on the name screen', dup.is_visible('text=isn’t allowed at the table')); dup.screenshot(path='/tmp/s/rude2.png'); dup.click('.x'); ok('closing it keeps the old name', dup.inner_text('#who b') == 'Bob')
    dup.evaluate('n => localStorage.setItem("prial.me", JSON.stringify({ name: n, av: 7 }))', RUDE); dup.reload(); until(dup, 'window.prial?.scene && document.getElementById("load").hidden', timeout=60000); ok('one saved earlier is dropped', dup.inner_text('#who b') == 'You')
    # install and offline
    e = cdp.send('Page.getAppManifest'); ok('install details are valid', not e['errors'] and 'Prial' in e['data'], e['errors']); e = cdp.send('Page.getInstallabilityErrors'); ok('Chrome would offer to install it', not e['installabilityErrors'], e['installabilityErrors'])
    dan = phone(URL); dan.evaluate('navigator.serviceWorker.ready.then(() => 1)'); dan.evaluate('() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.asked = 1; }; dispatchEvent(e); }'); ok('an install button appears', dan.is_visible('#install')); dan.screenshot(path='/tmp/s/install.png'); dan.click('#install'); ok('and opens Chrome’s own prompt', dan.evaluate('window.asked') == 1 and not dan.is_visible('#install'))
    time.sleep(1); srv.kill(); srv.wait(); until(ann, 'document.getElementById("tally").textContent.includes("Reconnecting")', timeout=20000)
    dan.reload(); until(dan, 'window.prial?.scene && document.getElementById("load").hidden', timeout=60000); dan.click('#goBots'); dan.click('text=Sit down'); until(dan, f'!!{V}?.L', timeout=60000); ok('practice works with no signal', True); dan.click('#menu'); dan.click('text=Leave the table')
    dan.click('#goPeople'); dan.fill('#nick', 'Dan'); dan.click('text=Open a table'); dan.wait_for_selector('text=Waking the game server', timeout=15000); ok('a sleeping server is waited for', True); dan.screenshot(path='/tmp/s/waking.png'); time.sleep(4); srv = server(); dan.wait_for_selector('text=Deal the cards', timeout=30000); ok('and the table opens when it wakes', True)
    ann.wait_for_selector('text=no longer open', timeout=30000); ok('a table lost to a restart is explained', True)
    bad = [x for pg in (ann, bob, cy, dan, dup) for x in getattr(pg, 'bad', [])]; ok('no errors on any phone', not bad, bad[:3]); b.close()
srv.kill(); failed = [n for n, c in checks if not c]; print(f'{len(checks) - len(failed)} of {len(checks)} passed'); sys.exit(bool(failed))
