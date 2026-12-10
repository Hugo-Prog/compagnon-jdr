import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8768', '--bind', '127.0.0.1'], cwd='prototype', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        errs=[]; pg = await b.new_page(viewport={'width': 1300, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto('http://127.0.0.1:8768/index.html'); await pg.wait_for_timeout(1500)
        await pg.click('[data-act=open]'); await pg.wait_for_timeout(200)
        ac=lambda: pg.evaluate("document.querySelector('[data-act=acinfo] .v').textContent")
        txt=lambda sel: pg.evaluate(f"(document.querySelector({sel!r})||{{}}).textContent")
        async def dlgbtn(label):
            await pg.locator('#dlgA button', has_text=label).first.click(); await pg.wait_for_timeout(150)
        print('AC start', await ac(), '| CHA save', await txt('[data-r="save:cha"]'), '| HP', await txt('#barHp'))
        # Bouclier de la foi
        await pg.click('[data-act=spell][data-k=phbsplShieldofFa]'); await dlgbtn('Lancer (emplacement niv. 1)')
        print('dlg title', await txt('#dlgT'), '| seg', await txt('#dlgB .seg'))
        await dlgbtn('Lancer'); await pg.wait_for_timeout(200)
        print('AC after SoF', await ac(), '| toast', await txt('#toast .d'))
        print('effects', await txt('.fxl'))
        # Bénédiction (concentration remplace)
        await pg.click('[data-act=spell][data-k=phbsplBless00000]'); await dlgbtn('Lancer (emplacement niv. 1)')
        print('warn', await txt('#dlgB .note.warn')); await dlgbtn('Lancer'); await pg.wait_for_timeout(200)
        print('AC after Bless', await ac(), '| CHA save', await txt('[data-r="save:cha"]'), '| atk', await txt('[data-r="atk:0"]'), '| conc', await txt('.conc span'))
        # Aide niveau 2 sur moi
        await pg.click('[data-act=spell][data-k=phbsplAid0000000]'); await dlgbtn('Lancer (emplacement niv. 2)'); await dlgbtn('Lancer'); await pg.wait_for_timeout(200)
        print('HP after Aid', await txt('#barHp'))
        # Arme sacrée
        await pg.click('[data-act=info][data-k=phbpdnSacredWeap]'); print('feat btns', await txt('#dlgA'))
        await dlgbtn('Activer'); await pg.wait_for_timeout(200)
        print('atk after Sacred', await txt('[data-r="atk:0"]'), '| toast', await txt('#toast .d'))
        # Empoisonné
        await pg.click('[data-act=cond][data-v="Empoisonné"]'); await pg.wait_for_timeout(150)
        print('atk poisoned', await txt('[data-r="atk:0"]'), '| STR check', await txt('[data-r="check:str"]'), '| ath', await txt('[data-r="skill:ath"]'))
        await pg.screenshot(path='prototype/tests/captures/desk_fx.png', full_page=False)
        # roll attack: check detail
        await pg.click('[data-r="atk:0"]'); await pg.wait_for_timeout(100); print('roll', await txt('#toast .d'))
        # dégâts 9 → concentration
        await pg.fill('#amt','9'); await pg.click('[data-act=hp-dmg]'); await pg.wait_for_timeout(200)
        print('conc dlg', await txt('#dlgT'), '|', await txt('#dlgB'))
        await dlgbtn('Ratée'); await pg.wait_for_timeout(150)
        print('after fail conc', await txt('.conc span'), '| CHA save', await txt('[data-r="save:cha"]'))
        # round suivant x3
        for _ in range(3): await pg.click('[data-act=fx-round]'); await pg.wait_for_timeout(80)
        print('effects after rounds', await txt('.fxl'))
        # effet perso
        await pg.click('[data-act=fx-new]'); await pg.fill('#ceName',"Vœu d'hostilité"); await pg.select_option('#ceAtkM','1'); await pg.select_option('#ceCost','u:phbpdnChannelDiv')
        await dlgbtn('Activer'); await pg.wait_for_timeout(200)
        print('custom', await txt('#toast .d'), '| atk', await txt('[data-r="atk:0"]'), '| lib', await txt('[data-act=fx-lib]'))
        await pg.click('[data-act=cond][data-v="Empoisonné"]'); await pg.wait_for_timeout(150)
        print('atk unpoisoned', await txt('[data-r="atk:0"]'))
        # Cure wounds roll dialog
        await pg.click('[data-act=spell][data-k=phbsplCureWounds]'); await dlgbtn('Lancer (emplacement niv. 2)'); print('cure dlg', await txt('#dlgT'), '|', await txt('#dlgA'))
        await dlgbtn('Sur moi'); print('heal toast', await txt('#toast .d'), await txt('#barHp')); await dlgbtn('Fermer')
        # Divine smite
        await pg.click('[data-act=spell][data-k=phbsplDivineSmit]'); await dlgbtn('Lancer gratuitement'); print('smite dlg', await txt('#dlgA')); await dlgbtn('Fermer')
        # long rest
        await pg.click('[data-act=rest-long]'); await dlgbtn('Faire le repos long'); await pg.wait_for_timeout(200)
        print('after LR', await ac(), await txt('#barHp'), '| fx', await txt('.fxl'), '| empty', await txt('.card .empty'))
        print('ERRORS', errs)
        m=await b.new_page(viewport={'width': 390, 'height': 860}); await m.goto('http://127.0.0.1:8768/index.html'); await m.wait_for_timeout(1200)
        await m.click('[data-act=open]'); await m.wait_for_timeout(200)
        await m.click('[data-act=spell][data-k=phbsplShieldofFa]'); await m.locator('#dlgA button', has_text='Lancer (emplacement niv. 1)').first.click(); await m.wait_for_timeout(150); await m.screenshot(path='prototype/tests/captures/phone_cast.png')
        await m.locator('#dlgA button', has_text='Lancer').first.click(); await m.wait_for_timeout(200)
        await m.click('[data-act=cond][data-v="Entravé"]'); await m.wait_for_timeout(300)
        await m.evaluate("window.scrollTo(0,0)"); await m.screenshot(path='prototype/tests/captures/phone_fx.png', full_page=True)
        await b.close()
    srv.terminate()
asyncio.run(main())
