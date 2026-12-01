import asyncio, json
from playwright.async_api import async_playwright
JS=open(''+str(__import__('pathlib').Path(__file__).resolve().parents[1])+'/node_modules/maplibre-gl/dist/maplibre-gl.js','rb').read()
CSS=open(''+str(__import__('pathlib').Path(__file__).resolve().parents[1])+'/node_modules/maplibre-gl/dist/maplibre-gl.css','rb').read()
STYLE=json.dumps({"version":8,"sources":{},"layers":[{"id":"bg","type":"background","paint":{"background-color":"#cfd8dc"}}]})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        ctx = await b.new_context(viewport={'width':390,'height':844})
        async def handle(route):
            u=route.request.url
            if u.endswith('maplibre-gl.js'): await route.fulfill(body=JS, content_type='application/javascript')
            elif u.endswith('maplibre-gl.css'): await route.fulfill(body=CSS, content_type='text/css')
            elif 'openfreemap' in u: await route.fulfill(body=STYLE, content_type='application/json', headers={'access-control-allow-origin':'*'})
            else: await route.abort()
        await ctx.route('https://**/*', handle)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
        await pg.goto(''+__import__('pathlib').Path(__file__).resolve().parents[1].joinpath('dist','long-haul.html').as_uri()+''); await pg.wait_for_timeout(500)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.wait_for_timeout(200)
        await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        await pg.click('#speedbtn'); await pg.click('#speedmenu [data-s="4"]'); await pg.wait_for_timeout(2000)
        await pg.click('#tabs button[data-tab=map]'); await pg.wait_for_timeout(3000)
        print('rm state', await pg.evaluate("document.getElementById('rmap') ? 'present' : 'none'"), 'markers', await pg.locator('.rmtruck').count())
        await pg.screenshot(path='/tmp/v15-rm.png')
        await pg.locator('.rmtruck').first.click(); await pg.wait_for_timeout(500)
        await pg.click('[data-act=fittruck]'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='/tmp/v15-rm-truck.png')
        print('stops', await pg.locator('.rmstop').count())
        print('\n'.join(errs[:8]) or 'no errors')
        await b.close()
asyncio.run(main())
