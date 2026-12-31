"""Browser regression for responsive scene, dungeon, and map presentation."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parent.parent / "hollow-crown2.html").as_uri()


def dismiss_dialogue(page):
    for _ in range(6):
        if not page.locator("[data-hc-mode='dialogue']").count():
            return
        choices = page.locator("#list button")
        if not choices.count():
            return
        choices.last.click()


def verify_viewport(browser, width, height):
    errors = []
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
    page.add_init_script("localStorage.clear(); localStorage.setItem('hc_dice', 'off')")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL, wait_until="load")

    page.locator("#m button", has_text="Roll stats").first.click()
    page.locator("#m button", has_text="Begin adventure").first.click()
    page.locator("#scene-layout").wait_for()
    assert page.locator("#top").is_visible(), "Narrative panel is not visible"
    assert page.locator("#list").is_visible(), "Action panel is not visible"

    page.evaluate("S.fight = null; S.dead = 0; draft.ask = null; draft.scene = ['A test encounter begins.', [['Take the left passage', () => {}], ['Hold position', () => {}]]]; draw()")
    state = page.evaluate("({ tab, hasScene: !!draft.scene, sceneIsArray: Array.isArray(draft.scene), sceneValue: draft.scene && draft.scene[0], storyOutputHasText: story().includes('A test encounter begins.'), fight: !!S.fight, dead: S.dead, ask: !!draft.ask, topExists: !!document.querySelector('#top'), topHasText: (document.querySelector('#top')?.innerText || '').includes('A test encounter begins.'), listHasText: (document.querySelector('#list')?.innerText || '').includes('A test encounter begins.'), encounterHasText: (document.querySelector('#encounter')?.innerText || '').includes('A test encounter begins.'), supportHasText: (document.querySelector('#support')?.innerText || '').includes('A test encounter begins.'), mainHasText: (document.querySelector('#m')?.innerText || '').includes('A test encounter begins.'), gridExists: !!document.querySelector('.hc-scene-grid'), legacyChoices: !!document.querySelector('#choices') })")
    assert state["topHasText"], f"Dialogue text missing from narrative panel: {state}"
    assert page.locator("#choices").count() == 0, "Legacy split wrapper must not override the scene grid"
    assert page.locator("#list button", has_text="Take the left passage").is_visible()
    assert page.locator("#list button", has_text="Hold position").is_visible()

    # Shared combat rules: initiative, independent action/bonus/reaction resources, and explicit turn end.
    page.evaluate("""
        window.__oldCombatD = window.d;
        window.__combatRolls = [20, 1, 10, 1, 1];
        window.d = (n) => n === 20 ? (window.__combatRolls.shift() || 10) : 1;
        draft.scene = null; draft.ask = null; tab = 'Story';
        S.fight = null; S.dead = 0; S.cls = 'Fighter'; S.lv = 5;
        S.st = [16, 16, 14, 10, 10, 10]; S.hp = 10; S.max = 20;
        S.potions = 1; S.wind = 1; S.used = [0, 0, 0, 0, 0];
        S.party = []; S.pal = ''; S.deathSaves = null;
        fight('wolf', ''); S.fight.hp = 100;
    """)
    assert page.locator("[data-hc-combat-rules]").is_visible(), "Shared combat rules panel is missing"
    page.evaluate("tab = 'Hero'; draw()")
    assert page.locator("[data-hc-combat-rules]").is_visible(), "Combat must remain the active scene when other tabs are requested"
    combat = page.evaluate("({ order: HC.combatRules.current(S).order.map(x => x.id), round: HC.combatRules.current(S).round })")
    assert combat["order"][0] == "hero", f"Initiative order was not established: {combat}"
    page.evaluate("turn('atk')")
    assert page.evaluate("HC.combatRules.current(S).resources.action === false && HC.combatRules.current(S).resources.bonusAction === true"), "Weapon attack must spend only the action"
    page.evaluate("turn('potion')")
    assert page.evaluate("S.potions === 1 && HC.combatRules.current(S).resources.action === false"), "An item cannot bypass an already spent action"
    page.evaluate("turn('wind')")
    assert page.evaluate("HC.combatRules.current(S).resources.bonusAction === false"), "Second Wind must spend the bonus action"
    page.evaluate("S.hp = S.max")
    page.evaluate("HC.combatRules.useReaction(S, 'brace'); save(); draw()")
    assert page.evaluate("HC.combatRules.current(S).resources.reaction === false"), "Reaction must be independently tracked"
    page.evaluate("HC.combatRules.endPlayerTurn(S); save(); draw()")
    next_turn = page.evaluate("({ round: HC.combatRules.current(S).round, action: HC.combatRules.current(S).resources.action, bonus: HC.combatRules.current(S).resources.bonusAction, reaction: HC.combatRules.current(S).resources.reaction })")
    assert next_turn == {"round": 2, "action": True, "bonus": True, "reaction": True}, f"Turn resources did not refresh correctly: {next_turn}"
    page.evaluate("S.hp = S.max - 1")
    page.evaluate("HC.combatRules.useHealingPotion(S, 'hero')")
    potion_state = page.evaluate("({potions:S.potions, actor:HC.combatRules.current(S).currentActor, action:HC.combatRules.current(S).resources.action, hp:S.hp, max:S.max, method:typeof HC.combatRules.useHealingPotion})")
    assert potion_state["potions"] == 0 and potion_state["action"] is False, f"Using a potion must consume the action: {potion_state}"
    spell_economy = page.evaluate("""
      (() => {
        const old = window.d; window.d = () => 20;
        S.fight = null; S.cls = 'Wizard'; S.lv = 5; S.st = [10, 14, 10, 16, 10, 10];
        S.used = [0, 0, 0, 0, 0]; S.hp = S.max; S.deathSaves = null;
        fight('wolf', ''); S.fight.hp = 100;
        turn('Fireball');
        const actionResult = { action: HC.combatRules.current(S).resources.action, level3SlotsUsed: S.used[2] };
        turn('Shield');
        const reactionResult = { reaction: HC.combatRules.current(S).resources.reaction, level1SlotsUsed: S.used[0], queued: HC.combatRules.current(S).reactionQueued };
        if (Array.isArray(S.items)) S.items = S.items.filter(x => x !== "Phoenix Feather");
        S.hp = 0; S.deathSaves = { successes: 0, failures: 0, stable: false };
        HC.combatRules.rollDeathSave(S);
        const deathResult = { hp: S.hp, deathSaves: S.deathSaves };
        S.fight = null; window.d = old; draw();
        return { actionResult, reactionResult, deathResult };
      })()
    """)
    assert spell_economy["actionResult"] == {"action": False, "level3SlotsUsed": 1}, f"Spell action/slot accounting failed: {spell_economy}"
    assert spell_economy["reactionResult"] == {"reaction": False, "level1SlotsUsed": 1, "queued": "shield"}, f"Shield reaction/slot accounting failed: {spell_economy}"
    assert spell_economy["deathResult"] == {"hp": 1, "deathSaves": None}, f"Natural 20 death save did not restore 1 HP: {spell_economy}"
    aliases = page.evaluate("""(() => {
      const old = window.d;
      const rolls = [20, 20, 20, 20, 20];
      window.d = (n) => n === 20 ? (rolls.shift() || 20) : 1;
      S.fight = null; S.cls = 'Wizard'; S.pal = '';
      fight('wolf', ''); S.fight.hp = 100;
      doAction('sprint', 'sprint');
      const sprint = { action: HC.combatRules.current(S).resources.action, movement: HC.combatRules.current(S).resources.movement };
      doAction('withdraw', 'withdraw');
      const withdraw = { action: HC.combatRules.current(S).resources.action, disengaged: !!S.fight.disengaged };
      S.fight = null; window.d = old; draw();
      return { sprint, withdraw };
    })()""")
    assert aliases["sprint"] == {"action": False, "movement": 60}, f"Sprint alias bypassed or mischarged the action economy: {aliases}"
    assert aliases["withdraw"] == {"action": False, "disengaged": False}, f"Withdraw alias bypassed the spent action: {aliases}"
    page.evaluate("S.fight = null; S.hp = S.max; S.dead = 0; S.buff = 0; S.deathSaves = null; window.d = window.__oldCombatD; delete window.__oldCombatD; draw()")

    companion = page.evaluate("""
      (() => {
        const old = window.d;
        window.d = () => 1;
        S.fight = null; S.cls = 'Fighter'; S.lv = 5; S.st = [16, 16, 14, 10, 10, 10];
        S.hp = 5; S.max = 20; S.pal = 'Brannoc'; S.party = [{name:'Brannoc'}]; S.used = [0, 0, 0, 0, 0];
        fight('wolf', ''); S.fight.hp = 100; turn('atk');
        const action = HC.combatRules.current(S).resources.action; HC.combatRules.endPlayerTurn(S);
        const result = { hp: S.hp, companion: S.pal, action };
        S.fight = null; S.pal = ''; S.party = []; S.hp = S.max; window.d = old; draw();
        return result;
      })()
    """)
    assert companion["hp"] > 5 and companion["companion"] == "Brannoc" and companion["action"] is False, f"Companion combat support was lost: {companion}"

    aliases = page.evaluate("""
      (() => {
        const old = window.d; window.d = () => 1;
        S.fight = null; S.hp = S.max; S.pal = ''; S.st = [16, 16, 14, 10, 10, 10];
        fight('wolf', ''); S.fight.hp = 100;
        doAction('sprint', 'sprint');
        const sprint = { action: HC.combatRules.current(S).resources.action, movement: HC.combatRules.current(S).resources.movement };
        HC.combatRules.endPlayerTurn(S);
        doAction('withdraw', 'withdraw');
        const withdraw = { action: HC.combatRules.current(S).resources.action, disengaged: !!S.fight.disengaged };
        S.fight = null; window.d = old; draw();
        return { sprint, withdraw };
      })()
    """)
    assert aliases["sprint"] == {"action": False, "movement": 60}, f"Sprint did not consume Dash action: {aliases}"
    assert aliases["withdraw"] == {"action": False, "disengaged": True}, f"Withdraw did not consume Disengage action: {aliases}"

    page.evaluate("draft = {}; HC.delve.start(S, { place: S.at, seed: 'ui-presentation-smoke', biome: 'sanctum' }); save(); draw()")
    dismiss_dialogue(page)
    # Force the scene adapter to recreate the composer if the legacy renderer omitted it.
    page.evaluate("document.querySelector('#m .hc-dm-composer')?.remove(); draw()")
    assert page.locator("[data-hc-mode='explore'] .hc-dm-composer").is_visible(), "Free-text DM composer must remain available while exploring a dungeon"
    page.locator("[data-hc-mode='explore'] .hc-dm-composer input").fill("I use arcana to inspect the runes")
    page.locator("[data-hc-mode='explore'] .hc-dm-composer button[type='submit']").click()
    assert page.evaluate("!!S.tried && Object.keys(S.tried).some(k => k.includes('|Arcana|'))"), "Typed dungeon exploration action did not reach the offline DM skill resolver"
    assert page.locator("[data-hc-mode='explore'] .hc-dm-composer").is_visible(), "Dungeon DM composer disappeared after a typed action"
    dungeon_banner = page.locator('#bar b').inner_text()
    assert dungeon_banner.startswith('Flooded Sanctum —'), f"Top banner must show dungeon and current room, not the town: {dungeon_banner}"
    assert 'Emberford' not in dungeon_banner, f"Surface town must disappear from the top banner while underground: {dungeon_banner}"
    assert page.locator('#top h2', has_text='Emberford').count() == 0, "Surface town must not remain as the dungeon scene heading"
    assert page.locator('#top p', has_text='You are in').count() == 0, "Surface location description must not remain in the dungeon scene"
    assert page.evaluate("!HC.delve.currentLocationLabel(S).includes(S.at)"), "Surface location is incorrectly shown as the current location while underground"
    dungeon_mode_state = page.evaluate("""({
      tab, active: !!(S.core && S.core.delve && S.core.delve.active),
      fight: !!S.fight, scene: Array.isArray(draft.scene), ask: !!draft.ask,
      mode: window.HC_SCENE_UI && window.HC_SCENE_UI.mode,
      screen: document.querySelector('[data-hc-mode]')?.getAttribute('data-hc-mode')
    })""")
    assert dungeon_mode_state["active"] and dungeon_mode_state["mode"] in ("explore", "dialogue"), f"Invalid underground scene mode: {dungeon_mode_state}"
    if dungeon_mode_state["mode"] == "dialogue":
        assert page.locator("[data-hc-mode='dialogue']").is_visible(), "Dungeon conversation must use the exclusive Dialogue screen"
        assert page.locator("#m [data-hc-delve]").count() == 0, "Dungeon map must not overlap Dialogue"
        assert page.locator("#bar button[aria-label='Open menu']").is_hidden(), "Navigation must be hidden during Dialogue"
    else:
        assert page.locator("#m [data-hc-delve]").is_visible(), "Active dungeon panel is missing from Explore"
        assert page.locator("#m [data-hc-delve-map]").is_visible(), "Dungeon map is missing from Explore"
        page.get_by_role("button", name="Open menu").click()
        assert page.locator("#side button", has_text="Town").count() == 0, "Town navigation must be unavailable while underground"
        page.locator("#side button", has_text="Close").click()
    underground_combat = page.evaluate("""(() => {
        const old = window.d, oldRandom = Math.random, oldBuff = S.buff;
        const initiativeRolls = [1, 20];
        Math.random = () => 0.5;
        S.st[1] = 18; S.buff = -10;
        const hpBefore = S.hp;
        HC.delve.startCombatEncounter(
          S,
          { kind: 'boss', foeName: 'Test delve foe', id: 'ui-test-room' },
          { roll: () => initiativeRolls.shift() || 20 }
        );
        const c = HC.combatRules.current(S);
        const enemy = HC.tactics && HC.tactics.unit(S, 'enemy:0');
        const hero = HC.tactics && HC.tactics.unit(S, 'hero');
        const distance = enemy && hero ? Math.max(Math.abs(enemy.x - hero.x), Math.abs(enemy.y - hero.y)) : Infinity;
        const result = {
          initialized: !!c,
          location: c && c.location.type,
          actor: c && c.currentActor,
          resources: c && c.resources,
          enemyAdvanced: distance < 9,
          enemyRemainedOutOfReach: distance > 1,
          enemyDamageNotAppliedOutOfReach: S.hp === hpBefore
        };
        S.fight = null;
        S.buff = oldBuff; window.d = old; Math.random = oldRandom;
        draw();
        return result;
      })()""")
    assert underground_combat["initialized"] and underground_combat["location"] == "dungeon", f"Dungeon encounters must initialize shared combat state: {underground_combat}"
    assert underground_combat["actor"] == "hero" and underground_combat["resources"]["action"], f"Dungeon initiative did not hand off to the shared hero turn: {underground_combat}"
    assert underground_combat["enemyAdvanced"] and underground_combat["enemyRemainedOutOfReach"] and underground_combat["enemyDamageNotAppliedOutOfReach"], f"Enemy-first dungeon initiative must advance tactically without an out-of-reach melee strike: {underground_combat}"
    dungeon_entry = page.evaluate("""
      (() => {
        S.fight = null;
        const delve = S.core.delve;
        const room = HC.delve.getNode(delve, delve.currentId);
        const original = { kind: room.kind, foeName: room.foeName, cleared: room.cleared, locked: room.locked };
        room.kind = 'skirmish'; room.foeName = 'Test Delve Foe'; room.cleared = false; room.locked = false;
        const result = HC.delve.resolveRoom(S, { launchFight: true });
        const combat = !!(result.combatStarted && S.fight && S.fight.combat);
        const location = combat && S.fight.combat.location.type;
        S.fight = null;
        Object.assign(room, original);
        draft = {};
        draw();
        return { combat, location };
      })()
    """)
    assert dungeon_entry == {"combat": True, "location": "dungeon"}, f"Direct dungeon encounter bypassed shared combat: {dungeon_entry}"
    multi_enemy = page.evaluate("""
      (() => {
        S.fight = null;
        fight(["wolf", "goblin"], "");
        const initial = { count: HC.combatRules.enemies(S).filter(e => !e.defeated).length,
          target: S.fight.targetEnemyId, actors: HC.combatRules.current(S).order.filter(a => a.id.startsWith("enemy:")).length };
        return initial;
      })()
    """)
    assert multi_enemy == {"count": 2, "target": "enemy:0", "actors": 2}, f"Multi-enemy dungeon encounter was not initialized: {multi_enemy}"
    assert page.locator(".hc-combat-targets button").count() == 2, "Combat screen must expose each living enemy as a target"
    page.locator(".hc-combat-targets button", has_text="Goblin").click()
    assert page.evaluate("S.fight.targetEnemyId") == "enemy:1", "Target selection did not update the selected enemy"
    page.evaluate("S.fight = null; save(); draw()")
    page.evaluate("tab = 'Map'; draw()")
    page.get_by_role("button", name="Open menu").click()
    assert page.locator("#side button", has_text="Town").count() == 0, "Town navigation must be unavailable while underground"
    page.locator("#side button", has_text="Close").click()

    page.get_by_role("button", name="Open menu").click()
    page.locator("#side button", has_text="Map").click()
    assert page.locator("[data-hc-delve-map]").is_visible(), "Map tab should show the active dungeon, not the surface map"
    assert page.locator(".pix canvas").count() == 0, "Surface world map must not present the entrance as the current location while underground"
    extraction = page.evaluate("""
      (() => {
        S.fight = null;
        const delve = S.core.delve;
        const entrance = HC.delve.getNode(delve, delve.currentId);
        // Keep this fixture at the extraction point after the combat-specific mutations.
        entrance.kind = 'entrance'; entrance.cleared = true; entrance.locked = false;
        const result = HC.delve.extract(S);
        save(); tab = 'Map'; draw();
        return result;
      })()
    """)
    assert extraction["ok"], f"Surface extraction failed after dungeon combat: {extraction}"
    page.locator(".pix canvas").wait_for()
    assert page.locator(".pix canvas").is_visible(), "World map canvas should return after extraction"
    assert "Emberford" in page.locator("#bar b").inner_text(), "HUD should return to the surface location after extraction"
    page.get_by_role("button", name="Open menu").click()
    assert page.locator("#side button", has_text="Town").is_visible(), "Town navigation should return after extraction"
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Horizontal overflow detected"
    assert not errors, errors
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    verify_viewport(browser, 390, 844)
    verify_viewport(browser, 1440, 900)
    browser.close()

print("PASS: responsive mobile/desktop scene, dialogue choices, dungeon map, and world map")
