"""Exclusive scene-mode regression: Explore, Dialogue, and Combat never overlap."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parent.parent / "hollow-crown2.html").as_uri()


def dismiss_dialogue(page):
    # The last response is the safe exit/decline option in the authored scene choices.
    for _ in range(6):
        if not page.locator("[data-hc-mode='dialogue']").count():
            return
        choices = page.locator("#list button")
        if not choices.count():
            return
        choices.last.click()


def run_viewport(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
    errors = []
    page.add_init_script("localStorage.clear(); localStorage.setItem('hc_dice', 'off')")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL, wait_until="load")
    page.locator("#m button", has_text="Roll stats").first.click()
    page.locator("#m button", has_text="Begin adventure").first.click()
    # The adventure may open with an in-world conversation; finish it before testing Explore.
    dismiss_dialogue(page)
    assert page.locator("[data-hc-mode='explore']").is_visible()
    assert page.locator("#list", has_text="Where do you want to go?").is_visible()
    assert page.locator(".hc-dm-composer input[aria-label='What do you do?']").is_visible(), "Free-text DM composer must be available while exploring"
    page.locator(".hc-dm-composer input").fill("I investigate the nearby tracks")
    page.locator(".hc-dm-composer button[type='submit']").click()
    assert page.evaluate("!!S.tried && Object.keys(S.tried).some(k => k.includes('|Investigation|'))"), "Typed exploration action did not reach the offline DM skill resolver"
    assert page.locator(".hc-dm-composer").is_visible(), "DM composer disappeared after an exploration action"
    assert page.locator("#list button", has_text="Inn & tavern").is_visible()
    assert page.locator("#list button", has_text="Market").is_visible()
    assert page.locator("#list button", has_text="Town square").is_visible()
    assert page.locator("#bar b").inner_text().startswith("Emberford"), "Top banner must show the current surface location"
    assert page.locator("#list button", has_text="Speak with").count() == 0
    assert page.locator("#list button", has_text="Look for work").count() == 0
    assert page.locator("[data-hc-delve-cta]").count() == 0, "Undiscovered dungeons must not offer an entry prompt"
    assert page.locator("#list button", has_text="Discovered entrance").count() == 0

    # A dungeon entrance becomes available only after a successful local search.
    page.locator("#list button", has_text="Outskirts").click()
    assert page.locator("#list button", has_text="Search for a hidden entrance").is_visible()
    page.evaluate("window.__oldRandom = Math.random; Math.random = () => 0.999")
    page.locator("#list button", has_text="Search for a hidden entrance").click()
    page.evaluate("Math.random = window.__oldRandom; delete window.__oldRandom")
    assert page.evaluate("HC.delve.isEntranceDiscovered(S, S.at)"), "Successful search did not persist dungeon discovery"
    page.locator("#list button", has_text="Back to areas").click()
    page.locator("#list button", has_text="Discovered entrance").click()
    assert page.locator("#list button", has_text="Enter discovered dungeon").is_visible()
    page.locator("#list button", has_text="Back to areas").click()

    # The inn only exposes inn-related actions.
    page.locator("#list button", has_text="Inn & tavern").click()
    assert page.locator("#bar b").inner_text().startswith("Emberford — Inn & Tavern"), "Top banner must show the selected local interior"
    assert page.locator("#list button", has_text="Rest at the inn").is_visible()
    assert page.locator("#list button", has_text="Look for work").count() == 0
    assert page.locator("#list button", has_text="Buy healing potion").count() == 0
    page.locator("#list button", has_text="Back to areas").click()

    # People, local stories, and quests appear only after selecting the town square.
    page.evaluate("S.at = 'Emberford'; S.side = null; draft = {}; tab = 'Story'; draw()")
    page.locator("#list button", has_text="Town square").click()
    assert page.locator("#bar b").inner_text().startswith("Emberford — Town Square"), "Town-square context must be reflected in the top banner"
    assert page.locator("#list button", has_text="Look for work").is_visible()
    assert page.locator("#list button", has_text="Rest at the inn").count() == 0
    page.locator("#list button", has_text="Look for work").click()

    assert page.locator("[data-hc-mode='dialogue']").is_visible()
    assert page.locator(".hc-dm-composer input[aria-label='What do you do?']").is_visible(), "Free-text DM composer must remain available during dialogue"
    page.evaluate("delete S.tried[S.at + '|Persuasion|' + S.day]")
    page.locator(".hc-dm-composer input").fill("I try to persuade them to trust me")
    page.locator(".hc-dm-composer button[type='submit']").click()
    print("DIALOGUE_STATE_DIAG", page.evaluate("""({ fight: !!S.fight, place: S.at, day: S.day, triedKeys: Object.keys(S.tried || {}), lastLog: (S.log || []).slice(-3), dispatch: window.__hcLastTypedActionResult })"""))
    print("DIALOGUE_ACTION_DIAG", page.evaluate("""(() => { const before = { dispatch: window.__hcLastTypedActionResult, resolverHasPersuasion: window.doAction.toString().includes("persua"), fight: !!S.fight, day: S.day }; const direct = window.doAction("i try to persuade them to trust me", "I try to persuade them to trust me"); return { before, direct, tried: Object.keys(S.tried || {}).filter(k => k.includes("|Persuasion|")).length }; })()"""))
    assert page.evaluate("!!S.tried && Object.keys(S.tried).some(k => k.includes('|Persuasion|'))"), "Typed dialogue action did not reach the offline DM skill resolver"
    assert page.locator(".hc-dm-composer").is_visible(), "DM composer disappeared during dialogue"
    assert page.locator(".hc-dialogue-portrait").is_visible()
    assert page.locator(".hc-dialogue-text").is_visible()
    assert page.locator("#bar b").inner_text().startswith("Emberford — Town Square"), "Dialogue must preserve its originating location context"
    assert page.locator("#list button", has_text="Ask what happened").is_visible()
    assert page.locator("#list button", has_text="Inn & tavern").count() == 0
    assert page.locator("#list button", has_text="Look for work").count() == 0

    # A conversation that escalates to violence switches to a clean combat-only screen.
    page.evaluate("S.hp = S.max = 200; S.fight = null; fight('bandit', '');")
    assert page.locator("[data-hc-mode='combat']").is_visible()
    assert page.locator(".hc-dm-composer input[aria-label='What do you do?']").is_visible(), "Free-text DM composer must remain available during combat"
    page.locator(".hc-dm-composer input").fill("I attack the bandit")
    page.locator(".hc-dm-composer button[type='submit']").click()
    assert page.evaluate("HC.combatRules.current(S).resources.action === false"), "Typed combat action did not resolve through the shared combat action economy"
    assert page.locator(".hc-dm-composer").is_visible(), "DM composer disappeared during combat"
    assert page.locator("[data-hc-combat-rules]").is_visible()
    assert page.locator("#list button", has_text="Attack with weapon").is_visible()
    assert page.locator(".hc-area-grid").count() == 0
    assert page.locator(".hc-dialogue-portrait").count() == 0
    assert page.locator("#list button", has_text="Inn & tavern").count() == 0

    page.evaluate("S.fight = null; draft.scene = null; draft.npc = null; draw()")
    post_combat_mode = page.evaluate("window.HC_SCENE_UI.mode")
    assert post_combat_mode in ("explore", "dialogue"), f"Combat resolution left an invalid mode: {post_combat_mode}"
    if post_combat_mode == "dialogue":
        assert page.locator("[data-hc-mode='dialogue']").is_visible()
        assert page.locator(".hc-area-grid").count() == 0
        assert page.locator("[data-hc-mode='combat']").count() == 0
    else:
        assert page.locator("[data-hc-mode='explore']").is_visible()
        assert page.locator("#list").is_visible()
        assert page.locator("#list button", has_text="Back to areas").count() or page.locator("#list", has_text="Where do you want to go?").count()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Horizontal overflow"
    assert not errors, errors
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    run_viewport(browser, 390, 844)
    run_viewport(browser, 1440, 900)
    browser.close()

print("PASS: exclusive Explore, Dialogue, and Combat screens on mobile and desktop")
