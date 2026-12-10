import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8767', '--bind', '127.0.0.1'], cwd='prototype', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        errs=[]; pg = await b.new_page(viewport={'width': 390, 'height': 860}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8767/index.html'); await pg.wait_for_timeout(1500)
        await pg.click('[data-act=open]'); await pg.click('[data-act=hpmax]'); await pg.fill('#hpReal','57'); await pg.click('#dlgA [data-i="0"]'); await pg.wait_for_timeout(200)
        print(await pg.evaluate("document.getElementById('barHp').textContent"), errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
