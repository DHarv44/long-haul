# Slim header: phone (360 wide, dark) and desktop; speed menu and play/pause work.
import asyncio, pathlib
from playwright.async_api import async_playwright
URL = pathlib.Path(__file__).resolve().parents[1].joinpath('dist', 'long-haul.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, vp, scheme in [('phone', {'width': 360, 'height': 780}, 'dark'), ('desk', {'width': 1280, 'height': 800}, 'light')]:
            pg = await (await b.new_context(viewport=vp, color_scheme=scheme)).new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(400)
            await pg.click('[data-act=sp-view][data-v=new]'); await pg.check('input[value=yard]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
            await pg.locator('[data-act=seltruck]').first.click(); await pg.wait_for_timeout(200)
            print(name, 'header h', (await pg.locator('header').bounding_box())['height'])
            if name == 'phone':
                await pg.click('#speedbtn'); await pg.wait_for_timeout(150); await pg.screenshot(path=f'/tmp/hdr-{name}-menu.png')
                await pg.click('#speedmenu [data-s="4"]'); await pg.wait_for_timeout(1200)
                print(' speed', await pg.evaluate('__longhaul.G.speed'), 'menu hidden', await pg.locator('#speedmenu').is_hidden())
                await pg.click('#playbtn'); print(' paused', await pg.evaluate('__longhaul.G.speed'))
                await pg.click('#playbtn'); print(' resumed', await pg.evaluate('__longhaul.G.speed'))
            await pg.screenshot(path=f'/tmp/hdr-{name}.png')
            print(' ', '\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
