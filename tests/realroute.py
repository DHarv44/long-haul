# Online: trucks and route lines follow the road path returned by the router (mocked Valhalla here: a dog-leg
# through a point 0.15 deg east of the straight line). Checks one request per second and the truck sits on it.
import asyncio, json, pathlib, urllib.parse, time
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = ROOT.joinpath('dist', 'long-haul.html').as_uri()
JS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.js').read_bytes()
CSS = ROOT.joinpath('node_modules/maplibre-gl/dist/maplibre-gl.css').read_bytes()
STYLE = json.dumps({"version": 8, "sources": {}, "layers": [{"id": "bg", "type": "background", "paint": {"background-color": "#2b2f33"}}]})
def enc(v):
    v = ~(v << 1) if v < 0 else v << 1; out = ''
    while v >= 0x20: out += chr((0x20 | (v & 0x1f)) + 63); v >>= 5
    return out + chr(v + 63)
def poly6(pts):
    s, pla, plo = '', 0, 0
    for la, lo in pts: a, o = round(la * 1e6), round(lo * 1e6); s += enc(a - pla) + enc(o - plo); pla, plo = a, o
    return s
calls = []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 360, 'height': 780}, color_scheme='dark')
        async def handle(route):
            u = route.request.url
            if u.endswith('maplibre-gl.js'): await route.fulfill(body=JS, content_type='application/javascript')
            elif u.endswith('maplibre-gl.css'): await route.fulfill(body=CSS, content_type='text/css')
            elif 'openfreemap' in u: await route.fulfill(body=STYLE, content_type='application/json', headers={'access-control-allow-origin': '*'})
            elif 'valhalla1.openstreetmap.de/route' in u:
                calls.append(time.time()); q = json.loads(urllib.parse.unquote(u.split('json=')[1])); a, z = q['locations']
                mid = ((a['lat'] + z['lat']) / 2, (a['lon'] + z['lon']) / 2 + 0.15)
                pts = [(a['lat'] + (mid[0] - a['lat']) * i / 20, a['lon'] + (mid[1] - a['lon']) * i / 20) for i in range(21)] + [(mid[0] + (z['lat'] - mid[0]) * i / 20, mid[1] + (z['lon'] - mid[1]) * i / 20) for i in range(1, 21)]
                await route.fulfill(body=json.dumps({'trip': {'legs': [{'shape': poly6(pts)}], 'summary': {}}}), content_type='application/json', headers={'access-control-allow-origin': '*'})
            else: await route.abort()
        await ctx.route('https://**/*', handle)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        await pg.click('#playbtn')
        for i in range(3):
            await pg.click('#tabs button[data-tab=fleet]'); await pg.wait_for_timeout(150)
            await pg.locator('[data-act=seltruck]').nth(i).click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(250)
            await pg.locator('.lbrow:not(.locked)').first.click(); await pg.wait_for_timeout(150); await pg.click('[data-act=bookgo]'); await pg.wait_for_timeout(150)
        await pg.evaluate("__longhaul.G.speed=0")
        # move each truck halfway down its current leg so position matters
        await pg.evaluate("__longhaul.G.trucks.forEach(t=>{if(t.route)t.route.pos=t.route.total/2})")
        await pg.click('#tabs button[data-tab=fleet]'); await pg.locator('[data-act=seltruck]').first.click(); await pg.wait_for_timeout(150)
        await pg.click('.vcta [data-act=showmap]'); await pg.wait_for_timeout(6000)
        print('router calls', len(calls), 'min gap s', round(min([b - a for a, b in zip(calls, calls[1:])] or [9]), 2))
        # is truck 1 on the dog-leg? its displayed point should be ~0.15 deg east of the straight-line midpoint
        res = await pg.evaluate("""(()=>{const t=__longhaul.G.trucks[0],r=t.route;if(!r)return 'no route';
          const p=window.__lhALB? null:null; return JSON.stringify({x:t._x,y:t._y,a:r.a,b:r.b});})()""")
        d = json.loads(res); mx, my = (d['a']['x'] + d['b']['x']) / 2, (d['a']['y'] + d['b']['y']) / 2
        print('truck offset from straight-line midpoint (map units, 0.15 deg ~ 0.5):', round(((d['x'] - mx) ** 2 + (d['y'] - my) ** 2) ** 0.5, 2))
        await pg.click('[data-act=fittruck]'); await pg.wait_for_timeout(1200); await pg.screenshot(path='/tmp/realroute.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
