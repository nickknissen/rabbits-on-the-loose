"""The game on its own, and inside another site."""

import pytest
from conftest import load
from playwright.sync_api import expect

# The width and height of the map's picture, once it has loaded.
PICTURE = """async () => {
    const picture = new Image();
    picture.src = getComputedStyle(board).backgroundImage.slice(5,-2);
    await picture.decode();
    return [picture.width,picture.height];
}"""


@pytest.mark.parametrize("style", ["regular", "manga", "medieval", "moon"])
def test_a_level_can_be_played(game, style):
    game.locator(f"#styles button[value={style}]").click()
    width, height = game.evaluate(PICTURE)
    assert abs(width / height - game.evaluate("globalThis.eval('width/depth')")) < 0.001
    game.locator(".choice").first.click()
    game.locator("#missions button").first.click()
    for count in (1, 2, 3):
        # The raised ones on the moon are caught in the air.
        game.evaluate("[u,v,up=0] = targets[0].point; position = [u,v]; elevation = up")
        game.wait_for_function(f"collected === {count}")
    game.evaluate("position = home.slice(); elevation = 0")
    expect(game.locator("#congrats")).to_contain_text("er hjemme")
    game.reload()
    load(game)
    assert game.evaluate("[styleId,Object.keys(records).length]") == [style, 1]


def test_the_map_follows_the_rabbit_into_town(game):
    game.locator(".choice").first.click()
    game.locator("#explore").click()
    game.evaluate("position = inTown(-6,127)")
    game.wait_for_function("board.dataset.map === 'town' && cell(position)")
    assert game.evaluate(PICTURE)[0] > 0


def test_the_game_alone_has_no_exit_party_or_flight(game):
    expect(game.locator("#exit")).to_be_hidden()
    expect(game.locator("#crowd")).to_be_hidden()
    assert game.evaluate("[flightAllowed,!!party]") == [False, False]


HOST = """
globalThis.rabbitHost = {
    account:'7',
    exit:{href:'/apps',label:'Alle programmer'},
    flight:true,
    joinParty:async (onArrive, onPresence) => {
        onPresence(['Freja']);
        return {share(state) { globalThis.shared = state; }, others:() => []};
    },
};
"""


def test_a_site_can_bring_its_own_host(page, url):
    page.route("**/host.js", lambda route: route.fulfill(content_type="text/javascript", body=HOST))
    page.goto(url)
    load(page)
    expect(page.locator("#exit")).to_have_text("Alle programmer")
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.wait_for_function("globalThis.shared?.style === 'regular'")
    expect(page.locator("#crowd")).to_have_attribute("aria-label", "Freja er forbundet")
    assert page.evaluate("[flightAllowed,storageKey('regular')]") == [True, "rabbit-hunt-v1-7"]


def test_the_town_has_places_to_find_and_things_to_dig_up(game):
    game.locator("#styles button[value=manga]").click()
    game.locator(".choice").first.click()
    expect(game.locator("#finds hr + span")).to_have_attribute("aria-label", "Ikke fundet endnu")
    game.locator("#explore").click()
    goal, toast = game.locator("#goal"), game.locator("#discovery")
    expect(goal).to_have_text("Fund 0 / 30")
    # Just inside the reach of the flagpole, and the style has its own name for the school.
    game.evaluate("[u,v] = places[0].place; position = [u+2.9,v]")
    expect(toast).to_have_text("Kaninen træner med ninjaerne! 🥷")
    expect(goal).to_have_text("Fund 1 / 30")

    game.evaluate("position = finds.find(find => find.key === 'chalk').point.slice(); elevation = velocity = 0")
    for _ in range(3):
        expect(game.locator("#dig")).to_be_visible()
        game.evaluate("digReady = 0")
        game.keyboard.press("g")
    expect(toast).to_contain_text("Du fandt et stykke farvekridt")
    expect(goal).to_have_text("Fund 2 / 30")
    game.locator("#back").click()
    expect(game.get_by_role("img", name="ninjaskolens flagstang")).to_have_text("🥷")


def test_a_faster_time_gives_more_stars_and_an_old_save_gets_its_own(page, url):
    # From before there were three stars: a slow time, a fast one and a round joined late, which left no time.
    old = "[{stars:1,Snefnug:500},{stars:1,Snefnug:500,Stormy:3},{stars:1}]"
    page.add_init_script(f"localStorage.getItem('rabbit-hunt-v1-guest') || localStorage.setItem('rabbit-hunt-v1-guest',JSON.stringify({old}))")
    page.goto(url)
    load(page)
    page.locator(".choice").first.click()
    stages = page.locator("#missions button")
    expect(stages.nth(0).locator(".stars")).to_have_text("★☆☆")
    expect(stages.nth(1).locator(".stars")).to_have_text("★★★")
    expect(stages.nth(2).locator(".stars")).to_have_text("★☆☆")
    expect(page.locator("#progress")).to_contain_text("5 / 24 ★")
    three, two = page.evaluate("parTimes(missions[0],home)")
    expect(stages.nth(0)).to_contain_text(f"★★ på højst {two} s")
    assert page.evaluate("duration()") == 5

    page.evaluate(f"startMission(0); elapsed = {two}; finishMission()")
    expect(page.locator("#awards")).to_have_text("★★☆")
    expect(page.locator("#record")).to_contain_text(f"★★★ på højst {three} s")
    page.evaluate(f"startMission(0); elapsed = {three}; finishMission()")
    expect(page.locator("#awards")).to_have_text("★★★")
    # A slower round afterwards shows what it earned, and takes nothing away.
    page.evaluate("startMission(0); elapsed = 500; finishMission()")
    expect(page.locator("#awards")).to_have_text("★☆☆")
    page.locator("#all-levels").click()
    expect(stages.nth(0).locator(".stars")).to_have_text("★★★")
    expect(page.locator("#progress")).to_contain_text("7 / 24 ★")


# Counts the notes the page starts, since nothing in a test can listen.
COUNT_NOTES = """
window.notes = 0;
const {createOscillator} = AudioContext.prototype;
AudioContext.prototype.createOscillator = function() {
    window.notes++;
    return createOscillator.call(this);
};
"""
NEXT_CARROT = "[u,v,up=0] = targets[0].point; position = [u,v]; elevation = up"


def test_a_chaser_sends_a_caught_rabbit_back_to_its_last_carrot(game):
    page = game
    page.locator(".choice").first.click()
    page.evaluate("startMission(missions.findIndex(stage => stage.chasers))")
    page.wait_for_function("cell(position) > 0")
    expect(page.locator(".chaser")).to_have_count(1)
    expect(page.locator(".chaser")).to_have_text("🐈")

    # The cat dozes while the rabbit takes a carrot out of its sight.
    page.evaluate(f"started = true; {NEXT_CARROT}")
    page.wait_for_function("collected === 1")
    assert page.evaluate("chasers[0].mood") == "rest"
    page.evaluate("spot = position; position = [chasers[0].at[0]+2,chasers[0].at[1]]")
    expect(page.locator("#discovery")).to_contain_text("Katten har set dig")
    expect(page.locator(".chaser")).to_have_class("chaser awake")

    expect(page.locator("#discovery")).to_contain_text("Katten fangede dig! Tilbage til den sidste gulerod.")
    assert page.evaluate("Math.hypot(position[0]-spot[0],position[1]-spot[1]) < .1 && collected === 1")
    assert page.evaluate("chasers[0].mood") == "back"

    # No cat is left on the map of a level without one.
    page.evaluate("startMission(0)")
    expect(page.locator(".chaser")).to_have_count(0)


def test_a_carrot_is_heard_until_the_sound_is_turned_off(page, url):
    page.add_init_script(COUNT_NOTES)
    page.goto(url)
    load(page)
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.evaluate(NEXT_CARROT)
    page.wait_for_function("collected === 1 && notes > 0")

    page.locator("#mute").click()
    expect(page.locator("#mute")).to_have_attribute("aria-pressed", "false")
    page.evaluate(f"quiet = notes; {NEXT_CARROT}")
    page.wait_for_function("collected === 2")
    assert page.evaluate("notes === quiet")

    page.reload()
    load(page)
    expect(page.locator("#mute")).to_have_attribute("aria-pressed", "false")
