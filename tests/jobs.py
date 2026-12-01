# Available loads show as dots on both maps; tapping one with a truck selected opens that truck's dispatch review.
import asyncio, json, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = ROOT.joinpath('dist', 'long-haul.html').as_uri()
JS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.js').read_bytes()
CSS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.css').read_bytes()
STYLE = json.dumps({"version": 8, "sources": {}, "layers": [{"id": "bg", "type": "background", "paint": {"background-color": "#2b2f33"}}]})
async def run(b, real):
    ctx = await b.new_context(viewport={'width': 360, 'height': 780}, color_scheme='dark')
    async def handle(route):
        u = route.request.url
        if not real: return await route.abort()
        if u.endswith('maplibre-gl.js'): await route.fulfill(body=JS, content_type='application/javascript')
        elif u.endswith('maplibre-gl.css'): await route.fulfill(body=CSS, content_type='text/css')
        elif 'openfreemap' in u: await route.fulfill(body=STYLE, content_type='application/json', headers={'access-control-allow-origin': '*'})
        else: await route.abort()
    await ctx.route('https://**/*', handle)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
    await pg.click('#playbtn')
    await pg.click('#tabs button[data-tab=map]'); await pg.wait_for_timeout(2500)
    name = 'real' if real else 'svg'
    if not real:
        await pg.click('[data-act=closenote]')
        print(name, 'job dots', await pg.locator('#map circle.job').count())
    # select truck 1 and zoom around Houston
    await pg.locator('.rmtruck' if real else '#map g circle.tk').first.click(force=True); await pg.wait_for_timeout(300)
    if real:
        for _ in range(3): await pg.click('#zin'); await pg.wait_for_timeout(500)
    else:
        await pg.evaluate("(()=>{const t=__longhaul.G.trucks[0];__longhaul.focus(t._x,t._y,40)})()"); await pg.wait_for_timeout(1300)
    await pg.screenshot(path=f'/tmp/jobs-{name}.png')
    if not real:  # tap a load dot near Houston with T-01 selected -> T-01's dispatch review
        dots = pg.locator('#map circle.job'); n = await dots.count(); hit = None
        tks = [await x.bounding_box() for x in await pg.locator('#map circle.tk').all()]
        for i in range(n):  # a visible dot at least 30 px from any truck marker
            bb = await dots.nth(i).bounding_box()
            if bb and 150 < bb['y'] < 600 and 20 < bb['x'] < 290 and all(abs(bb['x'] - t['x']) + abs(bb['y'] - t['y']) > 30 for t in tks if t): hit = bb; break
        await pg.mouse.click(hit['x'] + hit['width'] / 2, hit['y'] + hit['height'] / 2); await pg.wait_for_timeout(300)
        print(name, 'tap dot ->', (await pg.locator('#modal h2, .modal h2').first.inner_text()))
        await pg.click('[data-act=closemodal]')
    # tap the job dot nearest the screen center-ish via the debug position of a nearby Houston load
    await pg.click('#jobsbtn'); await pg.wait_for_timeout(1200); print(name, 'btn ->', await pg.locator('#jobsbtn').inner_text())
    await pg.click('#jobsbtn'); await pg.wait_for_timeout(1200); print(name, 'btn ->', await pg.locator('#jobsbtn').inner_text())
    await pg.click('#jobsbtn'); await pg.wait_for_timeout(1200); print(name, 'btn ->', await pg.locator('#jobsbtn').inner_text())
    print(' ', '\n'.join(errs) or 'no errors'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        await run(b, True); await run(b, False); await b.close()
asyncio.run(main())
