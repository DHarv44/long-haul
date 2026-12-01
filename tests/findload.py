# Truck page -> Find loads -> tap a load should open that truck's dispatch review directly.
import asyncio, pathlib
from playwright.async_api import async_playwright
URL = pathlib.Path(__file__).resolve().parents[1].joinpath('dist', 'long-haul.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width': 390, 'height': 844})).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        await pg.locator('[data-act=seltruck]').first.click(); await pg.wait_for_timeout(200)
        await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(200)
        rows = pg.locator('.lbrow:not(.locked)'); print('rows', await rows.count())
        await rows.first.click(); await pg.wait_for_timeout(300)
        h = await pg.locator('.modal h2, #modal h2').first.inner_text(); print('modal:', h)
        await pg.screenshot(path='/tmp/findload.png')
        await pg.click('[data-act=lbdetail]'); await pg.wait_for_timeout(200)
        print('detail trucks section:', await pg.locator('text=Your trucks that can take it').count())
        await pg.locator('[data-act=book]').first.click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=bookgo]'); await pg.wait_for_timeout(300)
        print('after dispatch:', (await pg.locator('#view').inner_text())[:120].replace('\n', ' | '))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
