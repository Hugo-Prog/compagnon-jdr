import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd='prototype', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL='http://127.0.0.1:8765/index.html'
async def txt(pg, sel): return (await pg.locator(sel).first.inner_text()).strip()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        errors=[]
        pg = await b.new_page(viewport={'width': 390, 'height': 860})
        pg.on('pageerror', lambda e: errors.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errors.append('console:'+m.text) if m.type=='error' and 'fonts' not in m.text and 'ERR_TUNNEL' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='prototype/tests/captures/v2-list.png')
        await pg.click('[data-act=open]'); await pg.wait_for_timeout(400)
        vals = await pg.evaluate("""()=>({ac:document.querySelector('[data-act=acinfo] .v').textContent, hp:document.getElementById('barHp').textContent,
          stats:[...document.querySelectorAll('.stats .v')].map(e=>e.textContent), str:document.querySelector('.ab .m').textContent,
          res:[...document.querySelectorAll('.res .rn')].map(e=>e.textContent.trim()), pool:[...document.querySelectorAll('.pool b')].map(e=>e.textContent),
          atk:[...document.querySelectorAll('.atk')].map(e=>e.innerText.replace(/\\n/g,' ')), mg:[...document.querySelectorAll('.mg .v')].map(e=>e.textContent),
          slots:[...document.querySelectorAll('.slot')].map(e=>e.innerText+':'+e.querySelectorAll('.pip.on').length+'/'+e.querySelectorAll('.pip').length),
          spells:[...document.querySelectorAll('.spl .spn')].map(e=>e.textContent), feats:document.querySelectorAll('.fl').length, sub:document.querySelector('.head .sub').textContent})""")
        for k,v in vals.items(): print(k, v)
        await pg.screenshot(path='prototype/tests/captures/v2-sheet.png')
        await pg.screenshot(path='prototype/tests/captures/v2-sheet-full.png', full_page=True)
        # détail d'un sort
        await pg.click('.spl button >> text=Bénédiction'); await pg.wait_for_timeout(300)
        print('dlg:', (await txt(pg,'#dlgT')), '|', (await txt(pg,'#dlgB'))[:200].replace('\n',' '))
        await pg.screenshot(path='prototype/tests/captures/v2-spell.png')
        await pg.click('#dlgA button >> nth=0'); await pg.wait_for_timeout(300); await pg.click('#dlgA button >> nth=0'); await pg.wait_for_timeout(300)
        print('slots after cast:', await pg.evaluate("[...document.querySelectorAll('.slot')].map(e=>e.querySelectorAll('.pip.on').length)"))
        # aptitude
        await pg.click('.fl >> text=Imposition des mains'); await pg.wait_for_timeout(200)
        print('feat dlg:', await txt(pg,'#dlgT'), '|', (await txt(pg,'#dlgB'))[:120].replace('\n',' '))
        await pg.keyboard.press('Escape')
        # imposition des mains
        await pg.fill('.pool input', '5'); await pg.click('[data-act=pool-use]'); await pg.wait_for_timeout(200)
        print('pool:', await pg.evaluate("[...document.querySelectorAll('.pool b')].map(e=>e.textContent)"))
        # repos long
        await pg.click('[data-act=rest-long]'); await pg.click('#dlgA [data-i="0"]'); await pg.wait_for_timeout(300)
        print('after LR:', await pg.evaluate("document.getElementById('barHp').textContent"), await pg.evaluate("[...document.querySelectorAll('.pool b')].map(e=>e.textContent)"))
        # level up 6 -> 7
        await pg.click('[data-act=levelup] >> nth=0'); await pg.wait_for_timeout(200)
        print('lvlup dlg:', (await txt(pg,'#dlgB')).replace('\n',' | '))
        await pg.click('#dlgA [data-i="1"]'); await pg.wait_for_timeout(400)
        print('after lvlup view:', await pg.evaluate("document.querySelector('.wz h2')?document.querySelector('.wz h2').textContent:'sheet'"), await pg.evaluate("document.getElementById('navmsg')?document.getElementById('navmsg').textContent:''"))
        await pg.screenshot(path='prototype/tests/captures/v2-lvl-spells.png')
        # prepare one more spell
        await pg.locator('input[data-act=prep]:not(:checked):not(:disabled)').first.click(); await pg.wait_for_timeout(200)
        print('nav after prep:', await pg.evaluate("document.getElementById('navmsg').textContent"))
        await pg.click('[data-act=wsave]'); await pg.wait_for_timeout(300)
        print('sub after save:', await txt(pg,'.head .sub'), await pg.evaluate("document.getElementById('barHp').textContent"))
        # nouveau personnage
        await pg.click('[data-act=list]'); await pg.click('[data-act=new]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=pick-class][data-v=paladin]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='prototype/tests/captures/v2-wz-class.png', full_page=True)
        await pg.click('#nextBtn'); await pg.wait_for_timeout(100)
        print('step:', await txt(pg,'.wz h2'))
        await pg.click('[data-act=pick-bg][data-v=custom]'); await pg.wait_for_timeout(100)
        await pg.fill('input[data-bind="customBg.name"]','Artisan')
        for ab in ['str','dex','int']: await pg.click(f'input[data-act=cbg-ab][data-v={ab}]')
        await pg.select_option('select[data-bind="customBg.skills.0"]','inv'); await pg.select_option('select[data-bind="customBg.skills.1"]','per')
        await pg.select_option('select[data-bind="customBg.feat"]','phbftAlert000000')
        print('bg nav:', await pg.evaluate("document.getElementById('navmsg').textContent"))
        await pg.click('#nextBtn'); await pg.wait_for_timeout(100)
        await pg.click('[data-act=pick-sp][data-v=phbspElf00000000]'); await pg.wait_for_timeout(100)
        await pg.click('input[data-act=sp-skill][data-v=prc]'); await pg.click('[data-act=sp-item][data-v=phbsptHighElfLin]'); await pg.wait_for_timeout(100)
        print('sp nav:', await pg.evaluate("document.getElementById('navmsg').textContent"))
        await pg.screenshot(path='prototype/tests/captures/v2-wz-species.png', full_page=True)
        await pg.click('#nextBtn'); await pg.click('[data-act=suggest]'); await pg.select_option('select[data-act=b2]','str'); await pg.select_option('select[data-act=b1]','dex'); await pg.wait_for_timeout(100)
        print('ab nav:', await pg.evaluate("document.getElementById('navmsg').textContent"), await pg.evaluate("[...document.querySelectorAll('.abtab td.tot')].map(e=>e.textContent)"))
        await pg.screenshot(path='prototype/tests/captures/v2-wz-abil.png', full_page=True)
        await pg.click('#nextBtn'); await pg.wait_for_timeout(100)
        print('skills disabled:', await pg.evaluate("[...document.querySelectorAll('input[data-act=skill]:disabled')].map(e=>e.dataset.v)"))
        await pg.click('input[data-act=skill][data-v=ath]'); await pg.click('input[data-act=skill][data-v=rel]')
        await pg.click('#nextBtn'); await pg.wait_for_timeout(100)
        print('step:', await txt(pg,'.wz h2'))
        await pg.click('[data-act=eqc][data-v="0"]'); await pg.click('[data-act=eqb][data-v=gold]'); await pg.click('#nextBtn'); await pg.wait_for_timeout(100)
        print('step:', await txt(pg,'.wz h2'), await pg.evaluate("document.getElementById('navmsg').textContent"))
        boxes = pg.locator('input[data-act=prep]:not(:disabled)')
        await boxes.nth(0).click(); await boxes.nth(1).click(); await pg.wait_for_timeout(100)
        print('spell nav:', await pg.evaluate("document.getElementById('navmsg').textContent"))
        await pg.click('#nextBtn'); await pg.fill('input[data-bind=name]','Test Vengeance'); await pg.wait_for_timeout(100)
        await pg.screenshot(path='prototype/tests/captures/v2-wz-final.png', full_page=True)
        await pg.click('[data-act=wfinish]'); await pg.wait_for_timeout(300)
        print('new sheet:', await txt(pg,'.head h1'), '|', await txt(pg,'.head .sub'), '|', await pg.evaluate("document.getElementById('barHp').textContent"), await pg.evaluate("document.querySelector('[data-act=acinfo] .v').textContent"))
        # custom subclass flow at level 3 via edit
        await pg.click('[data-act=edit]'); await pg.click('[data-act=lvl][data-d="1"]'); await pg.click('[data-act=lvl][data-d="1"]'); await pg.wait_for_timeout(100)
        print('edit steps:', await pg.evaluate("[...document.querySelectorAll('.st')].map(e=>e.textContent)"))
        print('errors:', errors)
        await b.close()
    srv.terminate()
asyncio.run(main())
