"""Smoke test on an iPhone-sized screen: create a hero, check layout, tabs and the clock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parent.parent/'hollow-crown2.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[]
    g.on('pageerror',lambda e:errors.append(str(e)));g.add_init_script("document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>document.querySelectorAll('#m details:not([open])').forEach(d=>d.open=true)).observe(document.body,{childList:true,subtree:true}))");g.on('dialog',lambda x:x.accept());g.add_init_script("localStorage.setItem('hc_dice','off')");g.goto(url);g.add_style_tag(content='#n{display:flex!important}#sheet:not([hidden]){display:grid!important}#bar{display:none!important}')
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
    g.evaluate("S.fight=null;S.dead=0;S.hp=S.max;S.at='Emberford';draft={};draw()")
    g.evaluate("S.log=[]")

    for t in ['I look around','steal a purse','dance wildly','go to Port Gilden']:

        g.get_by_label('What do you do?').fill(t);g.get_by_role('button',name='Do it').click()

    assert g.evaluate("S.log.length===4"),'typed DM actions were not recorded'

    assert g.locator('#top svg').count()>=1,'DM scene art missing'
    def do(t):
        if g.evaluate("tab!=='Story'"): g.locator('#n button',has_text='Story').click()
        g.get_by_label('What do you do?').fill(t);g.get_by_role('button',name='Do it').click()
    g.evaluate("draft={};S.fight=null;S.food=3;S.water=3;S.hp=S.max=200;draw()")
    for t in ['arcana','history','insight','medicine','perform a song','intimidate the guard','forage','eat','drink water','make camp','what can i do','check my inventory']: do(t)
    for t in ['dash','disengage','grapple it','hide','help','ready','search','attack','dodge']:
        g.evaluate("S.hp=200;S.dead=0;if(!S.fight){draft={};fight('ogre','')}");do(t)
    def tap(t): g.locator('#list button',has_text=t).first.click()
    g.evaluate("S.fight=null;S.dead=0;S.hp=200;S.at='Emberford';S.side=null;S.tales=[];tab='Story';draft={};draw()")
    for t in ['Speak with Rosa','about the town','troubling','Offer your help','about the town','Say goodbye','Look for work','Accept']: tap(t)
    g.evaluate("A.forEach((x,i)=>S.st[i]=60)")
    for t in ['Side quest','Question','Study','Sneak past','Side quest','whole truth']: tap(t)
    assert g.evaluate('S.side===null'),'work quest stuck'
    for t in ['Night Visitor','Promise','Question','Study','Cover your lantern','Go in directly','Calm','Night Visitor','Tell everyone']: tap(t)
    assert g.evaluate('S.tales.includes(0)'),'side story stuck'
    for t in ['talk to Rosa','ask about the old king','say goodbye']:
        g.get_by_label('What do you do?').fill(t);g.get_by_role('button',name='Do it').click()
    assert g.evaluate("S.talk['Rosa the innkeeper'].asked.includes(1)"),'typed talk failed'
    g.evaluate("S.fight=null;S.dead=0;S.hp=200;S.party=[];S.pal='';S.met={};S.at='Greyhall';tab='Story';draft={};A.forEach((x,i)=>S.st[i]=60);draw()")
    g.evaluate("S.met.Brannoc={stage:0,day:0};S.at='Emberford';travel('Greyhall');S.fight=null;S.at='Greyhall';S.met.Brannoc.day=0;S.lastAt='';draft={};travel('Greyhall');draw()")
    g.evaluate("draw()")
    for t in ['Heave','protect']:
        if t=='protect': g.evaluate("advanceWorldTime(3*1440,'');S.hp=200;S.fight=null;S.lastAt='';draft={};travel('Greyhall');draw()")
        g.locator('#list button',has_text=t).first.click()
    assert g.evaluate("S.party.length===1&&S.pal==='Brannoc'"),'recruit failed'
    g.locator('#n button',has_text='More').click();g.locator('#sheet button',has_text='Party').click()
    g.locator('#m button',has_text='Talk with Brannoc').click()
    g.evaluate("S.fight=null;S.dead=0;S.hp=200;S.food=S.water=20;S.at=S.lastAt='Emberford';draft={};tab='Map';draw()")
    g.screenshot(path='/tmp/world.png')
    g.locator('.pix button',has_text='Emberford').click();g.screenshot(path='/tmp/local.png')
    g.evaluate("S.at=S.lastAt='Aeralis';draw()");g.screenshot(path='/tmp/sky.png')
    g.locator('.pix button',has_text='World map').click();g.evaluate("S.at=S.lastAt='Emberford';S.poi=[];draw()")
    g.locator('.pix button',has_text='?').first.click()
    assert g.evaluate("S.poi.length===1"),'point of interest failed'
    g.locator('.pix button',has_text='Mirewood').click()
    assert g.evaluate("S.at==='Mirewood'||!!draft.scene"),'map travel failed'
    g.evaluate("S.fight=null;S.dead=0;S.hp=200;S.at=S.lastAt='Emberford';S.rel={};S.city={};tab='Story';draft={};draw()")
    g.locator('#list button',has_text='Speak with Rosa').click()
    for t in ['gift','Insult']: g.locator('#list button',has_text=t).click()
    assert g.locator('#top canvas').count()==11 and g.evaluate("S.rel['Rosa the innkeeper']===-1"),'portrait or reputation failed'
    g.locator('#top').click();g.screenshot(path='/tmp/talk.png')
    g.evaluate("S.fight=null;S.dead=0;S.hp=300;S.max=300;S.lv=1;S.at=S.lastAt='Mirewood';S.shards=[];S.puz={};tab='Story';draft={};draw()")
    g.locator('#list button',has_text='crown shard').click();g.locator('#list button',has_text='Leave and learn').click()
    g.evaluate("A.forEach((x,i)=>S.st[i]=60);S.at=S.lastAt='Emberford';draft={};const w=['Emberford','Mirewood','Greyhall','Saltmarrow','Port Gilden','Khaz Morun','Sylvaneth','Aeralis'].filter(x=>x!='Mirewood');S.at=S.lastAt=w[8%7];draw()")
    g.locator('#list button',has_text='Seek a clue').click()
    assert g.evaluate("S.puz.sMirewood.clues.length===1"),'clue not found'
    g.evaluate("S.fight=null;draft={};S.at='Mirewood';fight('orc','t:15')")
    assert g.evaluate("S.fight&&S.fight.over===4"),'scaling failed'
    h=b.new_page(viewport={'width':390,'height':844});h.on('pageerror',lambda e:errors.append(str(e)));h.goto(url);h.evaluate('localStorage.clear()');h.reload()
    h.locator('select',has=h.locator('option[value=Wizard],option:text-is("Wizard")')).first.select_option('Artificer')
    assert h.evaluate("Object.keys(RACES).length>=20"),'too few races'
    h.locator('select',has=h.locator('option:text-is("Tabaxi")')).select_option('Half-Elf');h.get_by_label('Half-Elf +1 bonus').first.select_option('INT')
    h.get_by_label('Subclass (gained').select_option('Armorer')
    h.get_by_label('Background').select_option('Sage');h.get_by_role('button',name='Use standard array').click();h.get_by_role('button',name='Begin adventure').click()
    assert h.evaluate("S.cls==='Artificer'&&S.sheet.sub==='Armorer'&&S.st[3]>=11&&slots()[0]===2"),'creator choices lost'
    assert h.evaluate("S.sheet.bg==='Sage'&&S.skills.includes('Arcana')"),'sheet details not saved'
    h.locator('#list button',has_text='Ask what spooked').click()
    h.evaluate('draft={};draw()')
    h.get_by_label('What do you do?').fill('roll perception');h.get_by_role('button',name='Do it').click()
    h.get_by_role('button',name='Roll the die').click();h.wait_for_timeout(900);h.screenshot(path='/tmp/dice.png')
    h.get_by_role('button',name='Continue').click();h.screenshot(path='/tmp/layout.png')
    h.get_by_role('button',name='Open menu').click();h.wait_for_timeout(300);h.evaluate('window.print=()=>{}')
    h.locator('#side button',has_text='Print character').click()
    assert 'Passive Perception' in h.locator('#print').inner_html(),'sheet empty'
    b.close()
    assert not errors,errors
print('PASS')
