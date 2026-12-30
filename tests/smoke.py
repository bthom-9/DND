"""Smoke test on an iPhone-sized screen: create a hero, check layout, tabs and the clock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parent.parent/'hollow-crown2.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[]
    g.on('pageerror',lambda e:errors.append(str(e)));g.on('dialog',lambda x:x.accept());g.goto(url)
    g.get_by_role('button',name='Roll stats').click();g.get_by_role('button',name='Begin adventure').click()
    assert g.locator('#top').count()==1 and g.locator('#list button').count()>2,'story layout missing'
    for tab in ['Town','Pack','Map','Story']:
        g.locator('#n button',has_text=tab).click()
    for tab in ['Hero','Journal','Save','Supplies','Quests','Settings']:
        g.locator('#n button',has_text='More').click();g.locator('#sheet button',has_text=tab).click()
    assert g.evaluate('document.documentElement.scrollWidth<=390'),'sideways scroll'
    assert g.evaluate('(()=>{const d=S.day;S.food=0;S.water=0;S.hp=999;advanceWorldTime(20*1440,"");return S.day-d===20&&S.hp===999-100})()'),'daily supplies wrong'
    g.locator('#n button',has_text='Story').click();g.screenshot(path='/tmp/shot.png')
    g.evaluate("S.hp=S.max=200;S.gold=500;S.at='Emberford';S.time.elapsed=S.time.elapsed-S.time.minute+600;S.time.minute=600;draw()")
    g.locator('#n button',has_text='Town').click();g.locator('#m button',has_text='Buy Oak shield').click()
    g.locator('#n button',has_text='Pack').click();g.locator('#m button',has_text='Equip').click()
    assert g.evaluate("S.worn.shield==='shield'"),'equip failed'
    g.evaluate("advanceWorldTime(30*1440,'');draw();fight('ogre','')")
    g.locator('#n button',has_text='Story').click()
    for n in ['Guard','Fall back','Study','Shove','Guard']:
        if g.evaluate('!!S.fight'): g.locator('#list button',has_text=n).first.click()
    b.close()
    assert not errors,errors
print('PASS')
