import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':800})
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(''+__import__('pathlib').Path(__file__).resolve().parents[1].joinpath('dist','long-haul.html').as_uri()+''); await pg.wait_for_timeout(500)
        await pg.click('[data-act=sp-view][data-v=new]'); await pg.wait_for_timeout(200)
        await pg.check('input[value=loan]'); await pg.click('[data-act=startgame]'); await pg.wait_for_timeout(300)
        # buy a used truck with financing from fleet market
        await pg.click('#tabs button[data-tab=market]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=buy][data-f="1"] >> nth=1'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/i-1.png', full_page=False)
        # book first load in list
        n = await pg.locator('[data-act=book]').count(); print('book buttons', n)
        await pg.click('.vcta [data-act=tt]'); await pg.wait_for_timeout(300)
        await pg.locator('.lbrow:not(.locked)').first.click(); await pg.wait_for_timeout(300); await pg.click('.sheet [data-act=book]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=bookgo]'); await pg.wait_for_timeout(400)
        await pg.click('#speeds button[data-s="4"]'); await pg.wait_for_timeout(3000)
        await pg.screenshot(path='/tmp/i-2.png')
        # file authority + open terminal via city tap
        await pg.click('#tabs button[data-tab=company]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=authority]'); await pg.wait_for_timeout(300)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('longhaul.save.v1')||'null')")
        # force a save and reload to test away catch-up: rewind wall clock 3 hours
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        await pg.wait_for_timeout(16000)
        await pg.evaluate("(()=>{const ix=JSON.parse(localStorage.getItem('longhaul.index.v1'));const k='longhaul.slot.'+ix[0].id;const s=JSON.parse(localStorage.getItem(k));s.wall-=3*3600e3;s.speed=1;localStorage.setItem(k,JSON.stringify(s));})()")
        await pg.evaluate("window.onpagehide=null")
        await pg.goto('about:blank'); 
        await pg.evaluate("1")
        pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        # pagehide on first page saved over our edit; re-edit then load
        await pg2.goto(''+__import__('pathlib').Path(__file__).resolve().parents[1].joinpath('dist','long-haul.html').as_uri()+''); await pg2.wait_for_timeout(800)
        await pg2.click('[data-act=sp-continue]'); await pg2.wait_for_timeout(800)
        await pg2.screenshot(path='/tmp/i-3.png')
        print('authority', await pg2.evaluate("1"))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
