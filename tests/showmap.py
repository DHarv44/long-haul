# Truck page "Show on map" zooms in on the truck (street level on the real map), truck above the map card.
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
    await pg.locator('[data-act=seltruck]').nth(1).click(); await pg.wait_for_timeout(200)
    await pg.click('.vcta [data-act=showmap]'); await pg.wait_for_timeout(3500)
    name = 'real' if real else 'svg'
    if real:
        bb = await pg.locator('.rmtruck.sel').bounding_box(); card = await pg.locator('#mapcard').bounding_box()
        print(name, 'selected truck at', round(bb['x']), round(bb['y']), '· card top', round(card['y']), '· above card:', bb['y'] + bb['height'] < card['y'])
    else:
        vb = await pg.evaluate("document.getElementById('map').getAttribute('viewBox')"); print(name, 'viewBox', vb)
    await pg.screenshot(path=f'/tmp/showmap-{name}.png')
    print(' ', '\n'.join(errs) or 'no errors'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        await run(b, True); await run(b, False); await b.close()
asyncio.run(main())
