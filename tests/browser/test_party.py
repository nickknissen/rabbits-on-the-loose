"""What players who meet see of each other's cars, with a stand-in for a site's joinParty in party.js."""

from pathlib import Path

import pytest
from conftest import SKIP_DRAWING, load, watch
from playwright.sync_api import expect
from test_car import NEAR, begin
from test_game import OWN_CLOCK

PARTY = (Path(__file__).parent / "party.js").read_text()

# The other player's rabbit and cars as they are drawn: every car but the player's own, which is the one at `car.at`.
SEEN = """() => {
    const {actors} = world.stage, guest = actors.children.find(part => part.name === 'guest');
    const own = car && actors.children.find(part => part.name === 'car' && part.visible
        && Math.hypot(part.position.x-car.at[0],part.position.z-car.at[1]) < .001);
    const cars = actors.children.filter(part => part.name === 'car' && part.visible && part !== own);
    return {
        rabbit:guest && guest.position.toArray(),
        cars:cars.map(({position:{x,y,z},rotation}) => ({at:[x,z],y,facing:rotation.y})),
        seated:!!guest && cars.some(part => part.position.distanceTo(guest.position) < .4),
    };
}"""


@pytest.fixture
def friends(browser, url):
    context = browser.new_context()
    context.add_init_script(SKIP_DRAWING)
    context.route("**/host.js", lambda route: route.fulfill(content_type="text/javascript", body=PARTY))
    pages, problems = [], []
    for name in ("Freja", "Storm"):
        page = context.new_page()
        problems.append(watch(page))
        page.goto(f"{url}?name={name}")
        load(page)
        pages.append(page)
    yield pages
    assert problems == [[], []]
    context.close()


@pytest.mark.parametrize("style", ["manga", "medieval", "moon"])
def test_a_friend_is_seen_in_its_car(friends, style):
    freja, storm = friends
    freja.evaluate("id => document.querySelector('#styles [value=' + id + ']').click()", style)
    begin(freja)
    begin(storm)
    freja.wait_for_function(f"({SEEN})().rabbit")
    # The car it has not touched stands where the player's own does.
    assert freja.evaluate(SEEN)["cars"] == []

    storm.evaluate(NEAR)
    storm.keyboard.press("b")
    freja.wait_for_function(f"({SEEN})().seated")
    start = storm.evaluate("car.at")
    storm.keyboard.down("w")
    storm.keyboard.down("a")
    storm.wait_for_function("([x,z]) => Math.hypot(car.at[0]-x,car.at[1]-z) > 1", arg=start)
    storm.keyboard.up("a")
    storm.keyboard.up("w")
    storm.wait_for_function("!car.speed && !car.steer")
    at, facing = storm.evaluate("[car.at,car.facing]")
    there = f"""([[x,z],facing]) => {{
        const {{cars:[seen,...more],seated}} = ({SEEN})();
        return seen && !more.length && seated && Math.hypot(seen.at[0]-x,seen.at[1]-z) < .01
            && Math.cos(seen.facing-facing) > .999;
    }}"""
    freja.wait_for_function(there, arg=[at, facing])
    # It is built from the look of the style Freja plays in, and Storm still plays in the ordinary one.
    assert freja.evaluate("styleId") == style and storm.evaluate("styleId") == "regular"

    # On the map too.
    freja.keyboard.press("m")
    expect(freja.locator(".peer-car")).to_be_visible()
    freja.keyboard.press("m")

    # Out of the car, it stays where it was left, with the rabbit beside it.
    storm.keyboard.press("b")
    freja.wait_for_function(f"(() => {{ const seen = ({SEEN})(); return seen.cars.length === 1 && !seen.seated; }})()")
    assert freja.evaluate(SEEN)["cars"][0]["at"] == pytest.approx(at, abs=0.01)
    storm.evaluate("showLevels()")
    freja.wait_for_function(f"(() => {{ const seen = ({SEEN})(); return !seen.rabbit && !seen.cars.length; }})()")
    expect(freja.locator(".peer, .peer-car")).to_have_count(0)


# Draws the friend from what `others` of a site gives, as `tick` does.
HEAR = """sent => {
    const friend = {id:'friend',name:'Freja',point:[position[0]+1,position[1]],elevation:0,dark:true,...sent};
    pass(.05,.05,[{...friend,car:carHeard(friend.car)}]);
}"""


def test_a_friend_with_another_version_of_the_game(game):
    page = game
    begin(page)
    page.wait_for_function("world.stage.actors.children.some(part => part.name === 'car' && part.visible)")
    page.evaluate(OWN_CLOCK)
    # An older one says nothing of a car, and a broken one may say anything.
    for sent in ({}, {"car": None}, {"car": True}, {"car": {"name": "truck", "at": [1], "facing": 0, "riding": True}}):
        page.evaluate(HEAR, sent)
        seen = page.evaluate(SEEN)
        assert seen["rabbit"] and seen["cars"] == [], sent
    # A newer one may have vehicles that this one has not.
    for name in ("truck", "rocket", "constructor", None):
        at = page.evaluate("[position[0]+1,position[1]]")
        page.evaluate(HEAR, {"point": at, "car": {"name": name, "at": at, "facing": 1, "riding": True}})
        seen = page.evaluate(SEEN)
        assert seen["seated"] and len(seen["cars"]) == 1, name


def test_a_friends_car_moves_evenly_between_what_is_heard(game):
    page = game
    begin(page)
    page.wait_for_function("world.stage.actors.children.some(part => part.name === 'car' && part.visible)")
    page.evaluate(OWN_CLOCK)
    # Sixty pictures a second, with word of a car at 8 units a second after every third to sixth, turning through south.
    steps = page.evaluate(f"""() => {{
        const seen = {SEEN}, [x,z] = position, steps = [];
        let sent, last, due = 0;
        for (let i=0; i<120; i++) {{
            if (i === due) {{
                due += [3,5,4,6][i%4];
                const at = [x+1+i*8/60,z+1];
                sent = {{id:'friend',name:'Freja',point:at,elevation:0,dark:true,
                    car:carHeard({{name:'truck',at,facing:3+i*.01,steer:0,riding:true}})}};
            }}
            pass(1/60,1/60,[sent]);
            const [now] = seen().cars;
            if (last) steps.push([now.at[0]-last.at[0],now.facing-last.facing]);
            last = now;
        }}
        return steps.slice(30);
    }}""")
    assert all(0.04 < ahead < 0.3 and 0 < turned < 0.03 for ahead, turned in steps), steps


def test_the_ghost_has_no_car(game):
    page = game
    begin(page)
    page.evaluate("ghost = {time:9,trace:[[...position,0],[position[0]+1,position[1],0]]}")
    page.wait_for_function(f"({SEEN})().rabbit")
    assert page.evaluate(SEEN)["cars"] == []
    expect(page.locator(".peer")).to_have_count(1)
    expect(page.locator(".peer-car")).to_be_hidden()
