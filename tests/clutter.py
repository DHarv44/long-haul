# Busy truck selected at regional zoom: no load dots, no other trucks' pins, no legend, no PU pin on top of
# the truck; compact card. Then with nothing selected: other trucks' pins come back.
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
        await pg.click('#playbtn')
        for i in range(3):  # book each truck on a Houston pickup
            await pg.click('#tabs button[data-tab=fleet]'); await pg.wait_for_timeout(150)
            await pg.locator('[data-act=seltruck]').nth(i).click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(250)
            rows = pg.locator('.lbrow:not(.locked)')
            for k in range(await rows.count()):
                if (await rows.nth(k).locator('.dho b').inner_text()) == '0': await rows.nth(k).click(); break
            await pg.wait_for_timeout(150); await pg.click('[data-act=bookgo]'); await pg.wait_for_timeout(150)
        await pg.evaluate("__longhaul.G.speed=0")
        await pg.click('#tabs button[data-tab=fleet]'); await pg.locator('[data-act=seltruck]').first.click(); await pg.wait_for_timeout(150)
        await pg.click('.vcta [data-act=showmap]'); await pg.wait_for_timeout(2500)
        await pg.click('[data-act=fittruck]'); await pg.wait_for_timeout(1500)
        vis = lambda s: pg.locator(s).evaluate_all("els=>els.filter(e=>e.offsetParent!==null&&!e.hidden).length")
        print('selected busy: pins', await vis('.rmpin'), 'stops', await pg.locator('.rmstop').count(), 'legend shown', await pg.locator('#joblegend').is_visible(), 'card h', round((await pg.locator('#mapcard').bounding_box())['height']))
        await pg.screenshot(path='/tmp/clutter-selected.png')
        await pg.click('[data-act=closecard]'); await pg.wait_for_timeout(800)
        print('nothing selected: pins', await vis('.rmpin'))
        await pg.screenshot(path='/tmp/clutter-none.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
