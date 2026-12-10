import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8771', '--bind', '127.0.0.1'], cwd=__import__('os').path.join(__import__('os').path.dirname(__file__),'..'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
XML=__import__('os').path.join(__import__('os').path.dirname(__file__),'../../docs/exemples/aide-dd-guerrier-niveau1.xml')
PDF=__import__('sys').argv[1] if len(__import__('sys').argv)>1 else 'fiches-vierges/fiche-dnd2024.pdf'  # ta fiche vierge, jamais versionnée
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]; ctx=await b.new_context(viewport={'width': 1300, 'height': 900}, accept_downloads=True); pg=await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto('http://127.0.0.1:8771/index.html'); await pg.wait_for_timeout(1200)
        txt=lambda sel: pg.evaluate(f"(document.querySelector({sel!r})||{{}}).innerText")
        # --- import aide-dd
        async with pg.expect_file_chooser() as fc: await pg.click('[data-act=aidedd]')
        await (await fc.value).set_files(XML); await pg.wait_for_timeout(500)
        print('IMPORT DLG:', await txt('#dlgT'), '\n', await txt('#dlgB'))
        await pg.locator('#dlgA button').first.click(); await pg.wait_for_timeout(300)
        print('WIZARD h2:', (await txt('h2')), '| hint:', (await txt('.why')or'')[:120])
        imp=await pg.evaluate("(()=>{const st=JSON.parse(localStorage.getItem('compagnon-proto-v2'));const c=st.chars[st.chars.length-1];return JSON.stringify({name:c.name,cls:c.cls,lvl:c.level,base:c.base,bonus:[c.bonusMode,c.bgBonus],sp:c.spChoices,ch:c.choices,cp:c.cantripPicks,inv:c.inventory.map(i=>i.name+(i.eq?'*':'')),cf:c.customFeats.map(f=>f.name),hp:c.hp,notes:c.notes,coins:c.coins})})()")
        print('IMPORTED:', imp)
        await pg.screenshot(path='captures/import_wizard.png')
        # --- print with sample paladin
        await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.locator('[data-act=list]').count(): await pg.locator('[data-act=list]').first.click(); await pg.wait_for_timeout(200)
        await pg.locator('[data-act=open]').first.click(); await pg.wait_for_timeout(300)
        await pg.click('[data-act=print]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#blankFile', PDF); await pg.wait_for_timeout(500)
        print('blank state:', await txt('#blankState'))
        async with pg.expect_download() as dl:
            await pg.locator('#dlgA button', has_text='Créer le PDF rempli').click()
        d=await dl.value; await d.save_as('fiche-remplie-test.pdf'); print('download', d.suggested_filename)
        # second paladin variant: imported fighter
        await pg.keyboard.press('Escape')
        print('errors', errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
