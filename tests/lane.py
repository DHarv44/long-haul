# Book a load and look at the delivery end: the lane line should follow the highway into the receiver,
# not run to the city's center node and cut back across town.
import asyncio, pathlib
from playwright.async_api import async_playwright
URL = pathlib.Path(__file__).resolve().parents[1].joinpath('dist', 'long-haul.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width': 360, 'height': 780}, color_scheme='dark')).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        await pg.click('#playbtn')
        await pg.locator('[data-act=seltruck]').first.click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(250)
        rows = pg.locator('.lbrow:not(.locked)')
        for k in range(await rows.count()):
            if (await rows.nth(k).locator('.dho b').inner_text()) == '0': await rows.nth(k).click(); break
        await pg.wait_for_timeout(200); await pg.click('[data-act=bookgo]'); await pg.wait_for_timeout(200)
        await pg.evaluate("__longhaul.G.speed=0")
        await pg.click('[data-act=showmap]'); await pg.wait_for_timeout(600); await pg.click('[data-act=closenote]')
        await pg.screenshot(path='/tmp/lane-whole.png')
        info = await pg.evaluate("(()=>{const G=__longhaul.G,D=__longhaul.D,t=G.trucks[0],L=G.loads.find(l=>l.id===t.job.loadId);return {o:D.nodes[L.o].c.label,d:D.nodes[L.d].c.label,dx:D.nodes[L.d].x,dy:D.nodes[L.d].y,status:t.status,route:t.route&&+t.route.total.toFixed(1)}})()")
        print(info)
        await pg.evaluate(f"__longhaul.focus({info['dx']},{info['dy']},14)"); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/lane-dest.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
