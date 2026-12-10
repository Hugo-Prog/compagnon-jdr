import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8770', '--bind', '127.0.0.1'], cwd='prototype', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        errs=[]; pg=await b.new_page(viewport={'width': 1300, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8770/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('compagnon-proto-v2'));const c=s.chars[0];c.sub='custom';c.customSub={name:'Serment de vengeance',feats:[{lvl:3,name:"Vœu d'inimitié",text:'...'}],spells:[{lvl:3,id:'phbsplHuntersMar'}]};c.choices['phbpdnFightingSt@2']=['phbpdnBlessedWar'];c.cantripPicks={phbpdnBlessedWar:['phbsplGuidance00','phbsplSacredFlam']};localStorage.setItem('compagnon-proto-v2',JSON.stringify(s))}""")
        await pg.reload(); await pg.wait_for_timeout(1200); await pg.click('[data-act=open]'); await pg.wait_for_timeout(200)
        txt=lambda sel: pg.evaluate(f"(document.querySelector({sel!r})||{{}}).textContent")
        async def dlgbtn(label):
            await pg.locator('#dlgA button', has_text=label).first.click(); await pg.wait_for_timeout(150)
        print('spells', await pg.evaluate("[...document.querySelectorAll('.spl .spn')].map(e=>e.textContent).join(', ')"))
        await pg.click('[data-act=spell][data-k=phbsplHuntersMar]'); await dlgbtn('Lancer (emplacement niv. 1)'); await pg.wait_for_timeout(200)
        print('HM toast', await txt('#toast .d'), '| dlg', await txt('#dlgT'), await txt('#dlgA'))
        await pg.keyboard.press('Escape')
        print('dmg btn', await txt('[data-act=dmg-atk]'), '| fx', await txt('.fxl'))
        await pg.click('[data-act=dmg-atk]'); await pg.wait_for_timeout(100); print('dmg roll', await txt('#toast .d'))
        await pg.click('[data-act=spell][data-k=phbsplGuidance00]'); await dlgbtn('Lancer'); print('guid dlg', await txt('#dlgT'), (await txt('#dlgB'))[:160])
        await pg.select_option('#castV', label='Persuasion +1d4'); await dlgbtn('Lancer'); await pg.wait_for_timeout(200)
        print('after guid', await txt('#toast .d'), '| conc', await txt('.conc span'), '| persuasion', await txt('[data-r="skill:per"]'), '| prc', await txt('[data-r="skill:prc"]'))
        await pg.click('[data-act=spell][data-k=phbsplSacredFlam]'); await dlgbtn('Lancer'); print('flame', await txt('#dlgB'), await txt('#dlgA'))
        await dlgbtn('Fermer')
        # vœu d'inimitié perso
        await pg.click('[data-act=cinfo]'); await dlgbtn('Créer un effet'); await pg.select_option('#ceAtkM','1'); await pg.select_option('#ceCost','u:phbpdnChannelDiv'); await dlgbtn('Activer'); await pg.wait_for_timeout(200)
        print('vow', await txt('#toast .d'), '| atk', await txt('[data-r="atk:0"]'))
        await pg.click('[data-act=cinfo]'); print('cinfo btns', await txt('#dlgA')); await pg.keyboard.press('Escape')
        print('errors', errs)
        await pg.screenshot(path='prototype/tests/captures/desk_vengeance.png')
        await b.close()
    srv.terminate()
asyncio.run(main())
