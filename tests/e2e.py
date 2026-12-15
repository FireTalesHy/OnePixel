"""Test de bout en bout : charge le jeu, génère, parcourt chaque onglet, vérifie qu'il n'y a pas d'erreur JS."""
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
    for i in range(25):
        pg.click('#btn-gen', force=True); pg.wait_for_timeout(1250)
        dismiss(pg)
    pg.screenshot(path=f'{OUT}/gen.png')
    # donne de quoi tout tester : crédits, pixels, recettes
    pg.evaluate("""() => { const g = window.__onepixel.game; g.s.credits = 1e6;
      for (const [i, id] of Object.keys(g.s.pixels).entries()) g.s.pixels[id].n += 60;
      g.s.frags.city = 5000; g.afterChange(); window.__onepixel.render(); }""")
    for t in ['col', 'fuse', 'worlds', 'events', 'shop', 'profile', 'lb']:
        pg.click(f'.tabs [data-tab={t}]'); pg.wait_for_timeout(900)
        pg.screenshot(path=f'{OUT}/{t}.png')
    # collection : ouvrir une fiche, évoluer, vitrine
    pg.click('.tabs [data-tab=col]'); pg.wait_for_timeout(300)
    pg.click('.card:not(.locked)'); pg.wait_for_selector('.dialog')
    if pg.is_enabled('#evolve'): pg.click('#evolve'); pg.wait_for_timeout(300)
    pg.click('#sc'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{OUT}/detail.png')
    pg.keyboard.press('Escape')
    # atelier : acheter
    pg.click('.tabs [data-tab=shop]'); pg.wait_for_timeout(200)
    pg.click('.upg .btn.primary'); pg.wait_for_timeout(200)
    # fusion : 3 ingrédients rouges si possible
    pg.click('.tabs [data-tab=fuse]'); pg.wait_for_timeout(300)
    print('cartes', pg.locator('#inv .card').count(), 'compatibles', pg.locator('#inv .card:not(.off)').count())
    for _ in range(3):
        if pg.locator('#inv .card:not(.off)').count(): pg.locator('#inv .card:not(.off)').first.click(); pg.wait_for_timeout(150)
    print('grisés après sélection', pg.locator('#inv .card.off').count())
    pg.screenshot(path=f'{OUT}/fuse2.png')
    pg.click('#go'); pg.wait_for_timeout(3500)
    pg.screenshot(path=f'{OUT}/fuse-anim.png')
    dismiss(pg)
    # reveal forcée d'un transcendant
    pg.evaluate("""() => { const g = window.__onepixel.game; const sp = Object.values(g.s.pixels); }""")
    pg.click('.tabs [data-tab=gen]')
    state = pg.evaluate("() => { const s = window.__onepixel.game.s; return { gens: s.stats.gens, uniq: Object.keys(s.pixels).length, badges: s.badges.length, up: s.upgrades } }")
    pg.reload(); pg.wait_for_selector('#btn-gen')
    after = pg.evaluate("() => window.__onepixel.game.s.stats.gens")
    m = b.new_page(viewport={'width': 390, 'height': 800}, is_mobile=True)
    m.on('pageerror', lambda e: errors.append('mobile: ' + str(e)))
    m.goto(URL); m.wait_for_selector('#btn-gen'); m.click('#btn-gen', force=True); m.wait_for_timeout(1300)
    dismiss(m)
    m.screenshot(path=f'{OUT}/mobile.png')
    m.click('.tabs [data-tab=col]'); m.wait_for_timeout(300); m.screenshot(path=f'{OUT}/mobile-col.png')
    b.close()
print(json.dumps(state), 'sauvegarde:', after)
print('ERREURS:', errors if errors else 0)
sys.exit(1 if errors or after != state['gens'] else 0)
