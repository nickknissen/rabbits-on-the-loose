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
    for _ in range(2):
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
    expect(page.locator("#progress")).to_contain_text("5 / 33 ★")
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
    expect(page.locator("#progress")).to_contain_text("7 / 33 ★")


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


START = "startMission(missions.findIndex(stage => stage.%s))"
# How many mounds or holes the 3D world shows.
MARKS = "(name => { let count = 0; world.stage.actors.traverse(part => { count += part.name === name; }); return count; })('%s')"


def test_a_buried_carrot_is_dug_up(game):
    page = game
    page.locator(".choice").first.click()
    page.evaluate(START % "buried")
    page.wait_for_function("cell(position) > 0")
    expect(page.locator("#goal")).to_have_text("Grav 5 gulerødder op")
    expect(page.locator(".target.buried")).to_have_count(5)
    mounds = page.evaluate(MARKS % "dig-mound")
    assert mounds >= 5

    # Standing on the mound takes nothing. Two scoops do, for Snefnug.
    page.evaluate(f"started = true; {NEXT_CARROT}")
    expect(page.locator("#dig")).to_be_visible()
    assert page.evaluate("collected") == 0
    holes = page.evaluate(MARKS % "dig-hole")
    page.evaluate("digReady = 0; scoop()")
    assert page.evaluate("collected") == 0
    page.evaluate("digReady = 0; scoop()")
    expect(page.locator("#count")).to_have_text("1 / 5")
    expect(page.locator(".target.buried")).to_have_count(4)
    assert page.evaluate(MARKS % "dig-mound") == mounds - 1
    assert page.evaluate(MARKS % "dig-hole") == holes + 1

    # Stormy needs a third, and waits longer between them.
    page.evaluate(f"rabbit = 'Stormy'; {NEXT_CARROT}")
    expect(page.locator("#dig")).to_be_visible()
    for _ in range(2):
        page.evaluate("digReady = 0; scoop()")
    assert page.evaluate("collected") == 1
    assert page.evaluate("digReady - performance.now()") > 400
    page.evaluate("digReady = 0; scoop()")
    expect(page.locator("#count")).to_have_text("2 / 5")
    page.evaluate(f"rabbit = 'Snefnug'; {NEXT_CARROT}")
    expect(page.locator("#dig")).to_be_visible()
    page.evaluate("digReady = 0; scoop()")
    assert 0 < page.evaluate("digReady - performance.now()") < 400


def test_a_night_level_is_dark_until_the_next_level(game):
    page = game
    page.locator(".choice").first.click()
    sky = "world.stage.scene.background.getHex()"
    day = page.evaluate(sky)
    page.evaluate(START % "night")
    page.wait_for_function("cell(position) > 0")
    expect(page.locator("#game.night")).to_be_visible()
    assert page.evaluate(sky) != day
    # The map shows a carrot only when the rabbit is near it.
    page.keyboard.press("m")
    expect(page.locator(".target.unseen")).to_have_count(6)
    page.evaluate("[u,v] = targets[0].point; position = [u+3,v]")
    expect(page.locator(".target.unseen")).to_have_count(5)

    page.evaluate("startMission(0)")
    expect(page.locator("#game.night")).to_have_count(0)
    assert page.evaluate(sky) == day


def test_the_other_rabbit_hides_and_is_found(game):
    page = game
    page.locator(".choice").first.click()
    page.evaluate(START % "hides")
    page.wait_for_function("cell(position) > 0")
    expect(page.locator("#goal")).to_have_text("Find Stormy!")
    expect(page.locator("#tally")).not_to_be_visible()
    assert page.evaluate("mission.hides.includes(hide)")

    # Half the way there it is warmer, and next to the place it is found.
    page.evaluate("started = true; position = [(position[0]+hide[0])/2,(position[1]+hide[1])/2]")
    page.wait_for_function("cell(position) > 0")
    expect(page.locator("#goal")).to_contain_text("Varmere!", timeout=10000)
    page.evaluate("position = [hide[0]+.5,hide[1]]; elevation = velocity = 0")
    expect(page.locator("#congrats")).to_have_text("Snefnug fandt Stormy!")
    assert page.evaluate("records[level].stars") == 1


def test_the_best_run_comes_back_as_a_ghost(game):
    page = game
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    assert page.evaluate("ghostNow().length") == 0
    page.evaluate("started = true")
    for carrot in range(3):
        page.evaluate(NEXT_CARROT)
        page.wait_for_function(f"collected === {carrot + 1}")
    page.evaluate("position = home.slice(); elevation = 0")
    expect(page.locator("#result")).to_be_visible()

    page.locator("#retry").click()
    assert page.evaluate("ghost.trace.length > 1 && ghost.time === records[0].Snefnug")
    assert page.evaluate("ghostNow().length") == 0
    page.evaluate("started = true")
    page.wait_for_function("ghostNow()[0]?.name.endsWith(' s')")
    expect(page.locator(".peer")).to_have_count(1)
    # The other rabbit has no best run of the level yet.
    page.evaluate("rabbit = 'Stormy'; startMission(0); started = true")
    page.wait_for_function("elapsed > 0")
    assert page.evaluate("ghostNow().length") == 0


# Stops the game's own clock, so `pass(seconds)` can draw the rabbit standing still for a while.
# It gives what the rabbit did on the way and how it holds its head, ears and paws at the end.
OWN_CLOCK = """() => {
    cancelAnimationFrame(frame);
    let now = performance.now();
    globalThis.pose = () => {
        const parts = [];
        world.stage.actors.children.find(body => body.visible && body.userData.life).traverse(part => {
            if (['head','ear','paw'].includes(part.name)) parts.push([part.name,...part.rotation.toArray().slice(0,3),...part.position]);
        });
        return parts;
    };
    globalThis.pass = (seconds, step = .05, others = []) => {
        const seen = new Set();
        for (let t=0; t<seconds-step/2; t+=step) {
            now += step*1000;
            world.direction(0,0,0,step,false);
            world.draw(now,position,rabbit === 'Stormy',[],false,elevation,floorAt(position),others);
            seen.add(world.antic);
        }
        return [...seen];
    };
}"""


def test_a_rabbit_left_alone_moves_its_ears_and_grooms_until_it_is_steered(game):
    page = game
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.evaluate(OWN_CLOCK)
    before = page.evaluate("[position,elevation,elapsed]")
    page.evaluate("pass(.1)")
    rest = page.evaluate("pose()")
    assert {part[0] for part in rest} == {"head", "ear", "paw"}
    assert "twitch" in page.evaluate("pass(5.5)")
    page.evaluate("pass(1.5)")
    assert page.evaluate("world.antic") == "groom"
    assert page.evaluate("pose()") != rest
    # Turning on the spot is enough to end it, in the same picture.
    page.evaluate("world.direction(0,0,1,.05,true); pass(.05)")
    assert page.evaluate("world.antic") is None
    assert page.evaluate("pose()") == rest
    # It is the time that counts, not the number of pictures.
    page.evaluate("pass(6.9,.1)")
    assert page.evaluate("world.antic") == "groom"
    page.evaluate("world.direction(0,-1,0,.05,false); pass(.05)")
    assert page.evaluate("world.antic") is None
    assert page.evaluate("[position,elevation,elapsed]") == before


def test_the_ghost_sits_still_while_the_other_rabbits_groom(game):
    page = game
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.evaluate(OWN_CLOCK)
    tilts = page.evaluate("""() => {
        const at = id => ({id,name:id,point:[position[0]+1,position[1]],elevation:0,dark:id === 'ghost'});
        pass(7.5,.05,[at('ghost'),at('hider')]);
        return world.stage.actors.children.filter(group => group.name === 'guest')
            .map(group => group.getObjectByName('head').rotation.x);
    }""")
    assert tilts[0] == 0 and tilts[1] > 0.1


def test_a_carrot_is_nibbled_on_the_way(game):
    page = game
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.evaluate(OWN_CLOCK)
    result = page.evaluate(f"""() => {{
        pass(.1);
        {NEXT_CARROT};
        const before = JSON.stringify([position,elevation,elapsed]);
        collect();
        pass(.2);
        const during = world.antic, tilt = pose()[0][1];
        const [x] = position, move = () => {{ moveRabbit(1,0,.05,.05); pass(.05); }};
        const same = JSON.stringify([position,elevation,elapsed]) === before;
        move();
        const moving = [world.antic,Math.abs(position[0]-x)>.04];
        pass(.6);
        return {{during,tilt,same,moving,after:world.antic}};
    }}""")
    assert result["during"] == "nibble" and result["tilt"] > 0.1
    assert result["same"] and result["moving"] == ["nibble", True]
    assert result["after"] is None


def test_the_rabbit_does_a_binky_behind_the_result(game):
    page = game
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    # The other rabbit is hidden by the first picture.
    page.wait_for_function("world.stage.actors.children.filter(body => body.userData.life && body.visible).length === 1")
    page.evaluate("elapsed = 12.34; spot = JSON.stringify([position,elevation]); finishMission()")
    page.wait_for_function("world.antic === 'binky'")
    expect(page.locator("#result")).to_have_class("screen finale")
    expect(page.locator("#world")).to_be_visible()
    expect(page.locator("#back")).to_be_hidden()
    assert page.evaluate("[elapsed,records[0].Snefnug]") == [12.3, 12.3]
    page.wait_for_function("world.antic !== 'binky'")
    assert page.evaluate("JSON.stringify([position,elevation]) === spot && elapsed === 12.3")
    page.locator("#retry").click()
    expect(page.locator("#result")).to_be_hidden()
    assert page.evaluate("world.antic") is None

    # A new level finished before its first picture has nothing to show, and the old jump does not go on in it.
    page.wait_for_function("elapsed === 0 && world.binky()")
    page.evaluate("finishMission(); startMission(0); finishMission()")
    expect(page.locator("#result")).to_have_class("screen")
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def test_reduced_motion_keeps_the_rabbit_still(game):
    page = game
    page.emulate_media(reduced_motion="reduce")
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.evaluate(OWN_CLOCK)
    assert page.evaluate("pass(7.5)") == [None]
    page.evaluate(f"{NEXT_CARROT}; collect()")
    assert page.evaluate("pass(.2)") == [None]
    page.evaluate("finishMission()")
    expect(page.locator("#result")).to_have_class("screen")
    expect(page.locator("#world")).to_be_hidden()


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
