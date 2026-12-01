# Start a 3-box-truck yard in Houston at night: the truck's Find loads should have plenty, some ready now.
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
        await pg.locator('[data-act=seltruck]').first.click(); await pg.click('.subtabs [data-tab=loads]'); await pg.wait_for_timeout(300)
        print('loads for T-01:', await pg.locator('.lbrow').count(), '· ready now tags:', await pg.locator('.lbrow .flag.ok').count())
        await pg.click('[data-act=lbtoggle]'); await pg.click('[data-act=lbset][data-k=day][data-v=now]'); await pg.wait_for_timeout(200)
        print('Ready now filter:', await pg.locator('.lbrow').count())
        await pg.click('[data-act=lbtoggle]'); await pg.wait_for_timeout(200)
        st = await pg.locator('.subtabs').bounding_box(); await pg.evaluate(f"document.getElementById('view').scrollTop={int(st['y'])}")
        await pg.screenshot(path='/tmp/houston.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
