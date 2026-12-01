# Book all three Houston box trucks on Houston pickups: on the street map each should sit at its own shipper,
# not stacked on one highway junction; PU marker sits at the truck.
import asyncio, json, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = ROOT.joinpath('dist', 'long-haul.html').as_uri()
JS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.js').read_bytes()
CSS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.css').read_bytes()
STYLE = json.dumps({"version": 8, "sources": {}, "layers": [{"id": "bg", "type": "background", "paint": {"background-color": "#2b2f33"}}]})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 360, 'height': 780}, color_scheme='dark')
        async def handle(route):
            u = route.request.url
            if u.endswith('maplibre-gl.js'): await route.fulfill(body=JS, content_type='application/javascript')
            elif u.endswith('maplibre-gl.css'): await route.fulfill(body=CSS, content_type='text/css')
            elif 'openfreemap' in u: await route.fulfill(body=STYLE, content_type='application/json', headers={'access-control-allow-origin': '*'})
            else: await route.abort()
        await ctx.route('https://**/*', handle)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        await pg.click('#playbtn')  # pause so nothing moves
        for i in range(3):
            await pg.click('#tabs button[data-tab=fleet]'); await pg.wait_for_timeout(150)
            await pg.locator('[data-act=seltruck]').nth(i).click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(250)
            rows = pg.locator('.lbrow:not(.locked)'); n = await rows.count(); done = False
            for k in range(n):
                if (await rows.nth(k).locator('.dho b').inner_text()) == '0':
                    await rows.nth(k).click(); await pg.wait_for_timeout(200); await pg.click('[data-act=bookgo]'); await pg.click('#playbtn') if False else None; done = True; break
            print('truck', i + 1, 'booked local' if done else 'no local load')
        await pg.evaluate("__longhaul.G.speed=0")
        await pg.click('#tabs button[data-tab=map]'); await pg.wait_for_timeout(2500)
        print(await pg.evaluate("JSON.stringify(__longhaul.G.trucks.map(t=>[t.name,t.status,+t._x.toFixed(2),+t._y.toFixed(2)]))"))
        await pg.locator('.rmtruck').first.click(force=True); await pg.wait_for_timeout(200); await pg.click('[data-act=fittruck]'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='/tmp/sites.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
