# Load detail and dispatch review show shipper/receiver hours and appointment type; Company shows the yard location.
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
        print('fleet:', (await pg.locator('#view').inner_text())[:200].replace('\n', ' | '))
        await pg.locator('[data-act=seltruck]').first.click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(200)
        print('row:', (await pg.locator('.lbrow .c-pu').first.inner_text()))
        await pg.locator('.lbrow:not(.locked)').first.click(); await pg.wait_for_timeout(300)
        print('review:', (await pg.locator('.btl').inner_text()).replace('\n', ' | ')[:500])
        await pg.screenshot(path='/tmp/dock-review.png')
        await pg.click('[data-act=lbdetail]'); await pg.wait_for_timeout(200)
        print('detail:', (await pg.locator('table.kv').inner_text()).replace('\n', ' | ')[:400])
        await pg.click('[data-act=closemodal]'); await pg.click('#tabs button[data-tab=company]'); await pg.wait_for_timeout(200)
        print('terminals:', await pg.locator('.trow .muted.small').first.inner_text())
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
