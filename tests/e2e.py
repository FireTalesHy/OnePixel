"""Test de bout en bout : charge le jeu, génère, parcourt chaque onglet, fusionne, vérifie qu'il n'y a pas d'erreur JS."""
import sys, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8093/play/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/op'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1200, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errors.append(m.text))
    def dismiss(page):
        for _ in range(4):
            if not page.is_visible('#reveal'): return
            page.click('#reveal'); page.wait_for_timeout(500)
    pg.goto(URL); pg.wait_for_selector('#btn-gen')
    pg.screenshot(path=f'{OUT}/v2-empty.png')
    for i in range(20):
        pg.click('#btn-gen', force=True); pg.wait_for_timeout(1300)
        dismiss(pg)
        if i == 3: pg.screenshot(path=f'{OUT}/v2-gen.png')
    pg.evaluate("window.scrollTo(0, 900)"); pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/v2-below.png'); pg.evaluate("window.scrollTo(0,0)")
    pg.evaluate("() => { const g = window.__onepixel.game; g.s.credits = 1e6; for (let i = 0; i < 12; i++) g.add({ id: 'p' + (i % 3 ? 2 : 9) + '-' + (1000 + i).toString(36), effect: 'none', anomaly: '' }); window.__onepixel.render(); }")
    for t in ['col', 'fuse', 'pick', 'shop', 'profile', 'lb']:
        pg.click(f'.tabs [data-tab={t}]'); pg.wait_for_timeout(700)
        pg.screenshot(path=f'{OUT}/v2-{t}.png')
    pg.click('.tabs [data-tab=col]'); pg.wait_for_timeout(300)
    pg.click('#grid .card'); pg.wait_for_selector('.dialog')
    pg.click('#fav'); pg.wait_for_timeout(200); pg.click('#sc'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{OUT}/v2-detail.png')
    pg.keyboard.press('Escape')
    pg.click('.tabs [data-tab=fuse]'); pg.wait_for_timeout(300)
    pg.click('.sugg'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{OUT}/v2-fuse-ready.png')
    pg.click('#go'); pg.wait_for_timeout(1700); pg.screenshot(path=f'{OUT}/v2-fuse-anim.png')
    pg.wait_for_timeout(1800); pg.screenshot(path=f'{OUT}/v2-fuse-done.png')
    dismiss(pg)
    fus = pg.evaluate("window.__onepixel.game.s.stats.fusions")
    pg.click('.tabs [data-tab=pick]'); pg.wait_for_timeout(200); pg.click('.pick .btn.gold'); pg.wait_for_timeout(2800)
    picked = pg.evaluate("window.__onepixel.game.s.pick")
    pg.click('.tabs [data-tab=shop]'); pg.wait_for_timeout(200); pg.click('.upg .btn.primary'); pg.wait_for_timeout(200)
    pg.click('.tabs [data-tab=gen]')
    state = pg.evaluate("() => { const s = window.__onepixel.game.s; return { gens: s.stats.gens, inv: s.inv.length, badges: s.badges.length, fusions: s.stats.fusions } }")
    pg.reload(); pg.wait_for_selector('#btn-gen')
    after = pg.evaluate("() => window.__onepixel.game.s.stats.gens")
    m = b.new_page(viewport={'width': 390, 'height': 800}, is_mobile=True)
    m.on('pageerror', lambda e: errors.append('mobile: ' + str(e)))
    m.goto(URL); m.wait_for_selector('#btn-gen'); m.click('#btn-gen', force=True); m.wait_for_timeout(1500)
    dismiss(m)
    m.screenshot(path=f'{OUT}/v2-mobile.png')
    b.close()
print(json.dumps(state), 'sauvegarde:', after, 'fusions:', fus, 'pioche:', picked)
print('ERREURS:', errors if errors else 0)
sys.exit(1 if errors or after != state['gens'] or fus < 1 or picked < 1 else 0)
