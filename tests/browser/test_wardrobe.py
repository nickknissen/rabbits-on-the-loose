"""The purse and the wardrobe: earning carrots, buying, wearing and what is saved."""

import pytest
from conftest import load
from playwright.sync_api import expect

# What hangs on the player's own two rabbits in the 3D world.
WORN = """() => world.stage.actors.children.filter(body => body.getObjectByName('skull')).slice(0,2).map(body =>
    [body.getObjectByName('skull'),body.getObjectByName('torso')].flatMap(part => part.children.map(child => child.name)))"""


def test_carrots_from_a_level_buy_a_hat_that_is_worn_and_kept(game):
    page = game
    page.locator(".choice").first.click()
    expect(page.locator("#dress-up")).to_contain_text("0")
    # A level pays its carrots every time.
    for total in (3, 6):
        page.evaluate("startMission(0); elapsed = 20; finishMission()")
        expect(page.locator("#pay")).to_contain_text(f"+3 · Du har {total}")
    page.locator("#all-levels").click()
    page.locator("#dress-up").click()
    expect(page.locator("#wardrobe-title")).to_have_text("Snefnugs garderobe")
    clothes = page.locator("#clothes button")
    expect(clothes).to_have_count(8)
    expect(page.locator("#clothes button:enabled")).to_have_count(1)
    assert page.evaluate(WORN) == [[], []]

    hat = page.locator("#clothes [value=party]")
    hat.click()
    expect(page.locator("#purse")).to_contain_text("1")
    expect(hat).to_have_attribute("aria-pressed", "true")
    expect(hat).to_contain_text("Tag af")
    assert page.evaluate(WORN) == [["hat"], []]
    hat.click()
    expect(hat).to_contain_text("Tag på")
    assert page.evaluate(WORN) == [[], []]
    hat.click()

    page.reload()
    load(page)
    assert page.evaluate("closet.carrots") == 1
    assert page.evaluate(WORN) == [["hat"], []]
    # A costume is changed under the hat, and the crown makes way for it.
    crown = "world.stage.actors.children.map(body => body.getObjectByName('crest')?.visible).filter(on => on !== undefined)"
    page.locator("#styles button[value=medieval]").click()
    assert page.evaluate(WORN) == [["hat"], []]
    assert page.evaluate(crown) == [False, True]
    # The hat is theirs to share, but Stormy has not put it on.
    page.locator(".choice").last.click()
    page.locator("#dress-up").click()
    expect(page.locator("#wardrobe-title")).to_have_text("Stormys garderobe")
    expect(hat).to_contain_text("Tag på")
    page.locator("#dressed").click()
    expect(page.locator("#levels")).to_be_visible()


def test_levels_from_before_the_purse_fill_it_and_keep_their_records(page, url):
    old = "[{stars:1,Snefnug:50},{stars:1,Stormy:30}]"
    page.add_init_script(f"localStorage.getItem('rabbit-hunt-v1-guest') || localStorage.setItem('rabbit-hunt-v1-guest',JSON.stringify({old}))")
    page.goto(url)
    load(page)
    assert page.evaluate("[closet.carrots,records[0].Snefnug,records[1].Stormy]") == [6, 50, 30]
    page.evaluate("rabbit = 'Stormy'; startMission(0); elapsed = 20; finishMission()")
    page.reload()
    load(page)
    assert page.evaluate("[closet.carrots,records[0].Snefnug,records[0].Stormy]") == [9, 50, 20]


def test_the_other_rabbit_hides_in_its_own_clothes(game):
    page = game
    page.evaluate("""closet.carrots = 100; buyWearable(closet,'rainbow'); toggleWearable(closet,'Stormy','rainbow');
        dressRabbits(); rabbit = 'Snefnug'; menu.hidden = true; startMission(missions.findIndex(stage => stage.hides))""")
    page.wait_for_function("""() => world.stage.actors.children.some(part => part.name === 'guest'
        && part.getObjectByName('torso').children.some(child => child.name === 'scarf'))""")


@pytest.mark.parametrize("viewport", [(1280, 800), (390, 844), (844, 390), (568, 320)])
def test_the_wardrobe_fits_the_screen(shared_game, viewport):
    page = shared_game
    width, height = viewport
    page.set_viewport_size({"width": width, "height": height})
    page.locator(".choice").first.click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#dress-up").click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("[...document.querySelectorAll('#clothes button')].every(b => b.scrollWidth <= b.clientWidth)")
    if width > 600 or height > 600:
        assert page.evaluate("document.documentElement.scrollHeight <= innerHeight")
    page.locator("#dressed").click()
