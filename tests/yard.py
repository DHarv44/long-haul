# Three trucks parked at the Houston yard: real map and built-in map should show them in a row at the yard.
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
    await pg.click('#tabs button[data-tab=map]'); await pg.wait_for_timeout(2500)
    if real:
        await pg.evaluate("RM.map.jumpTo({center:[-95.37,29.76],zoom:8})") if False else None
        await pg.click('#zin'); await pg.click('#zin'); await pg.click('#zin'); await pg.wait_for_timeout(1500)
        boxes = [await pg.locator('.rmtruck').nth(i).bounding_box() for i in range(3)]
        yard = await pg.locator('.rmterm').bounding_box()
        print('real: truck centers', [(round(x['x'] + x['width'] / 2), round(x['y'] + x['height'] / 2)) for x in boxes], 'yard', (round(yard['x'] + yard['width'] / 2), round(yard['y'])))
        await pg.locator('.rmtruck').nth(1).click(); await pg.wait_for_timeout(300)
        print('  tap truck 2 ->', (await pg.locator('#mapcard').inner_text())[:20].replace('\n', ' '))
        await pg.click('[data-act=fittruck]'); await pg.wait_for_timeout(1200)
    else:
        await pg.click('[data-act=closenote]')
        await pg.evaluate("(()=>{const t=__longhaul.G.trucks[0];__longhaul.focus(t._x,t._y,60)})()"); await pg.wait_for_timeout(500)
    await pg.screenshot(path=f'/tmp/yard-{"real" if real else "svg"}.png')
    print(' ', '\n'.join(errs) or 'no errors'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        await run(b, True); await run(b, False); await b.close()
asyncio.run(main())
