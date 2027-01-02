"""What players who meet see of each other's cars, with a stand-in for a site's joinParty in party.js."""

from pathlib import Path

import pytest
from conftest import SKIP_DRAWING, load, watch
from playwright.sync_api import expect
from test_car import begin, beside
from test_game import OWN_CLOCK

PARTY = (Path(__file__).parent / "party.js").read_text()

# The other player's rabbit and cars as they are drawn. The player's own cars are those that stand where `cars` says.
# `seat` is where the rabbit sits in the car it is in: how far to the left, up and ahead.
SEEN = """() => {
    const {actors} = world.stage, guest = actors.children.find(part => part.name === 'guest');
    const drawn = actors.children.filter(part => ['truck','jeep'].includes(part.name) && part.visible);
    for (const it of cars) drawn.splice(drawn.findIndex(part => part.name === it.name
        && Math.hypot(part.position.x-it.at[0],part.position.z-it.at[1]) < .001),1);
    const within = part => guest && part.worldToLocal(guest.position.clone()).toArray();
    const ridden = drawn.find(part => guest && Math.hypot(...within(part)) < .4);
    return {
        rabbit:!!guest,
        cars:drawn.map(({name,position:{x,z},rotation}) => ({name,at:[x,z],facing:rotation.y})),
        ridden:ridden?.name,
        seat:ridden && within(ridden),
    };
}"""
# The same of the player's own rabbit.
OWN_SEAT = """() => {
    const {actors} = world.stage, rabbit = actors.children.find(part => part.userData.life && part.visible);
    const ridden = actors.children.find(part => part.name === car.name && part.visible
        && Math.hypot(part.position.x-car.at[0],part.position.z-car.at[1]) < .001);
    return ridden.worldToLocal(rabbit.position.clone()).toArray();
}"""
# Whether the car at a place and the way it faces is the only one of its name, with the rabbit in it.
DRIVEN = f"""([name,[x,z],facing]) => {{
    const seen = ({SEEN})(), [it,...more] = seen.cars.filter(it => it.name === name);
    return seen.ridden === name && !more.length && Math.hypot(it.at[0]-x,it.at[1]-z) < .01 && Math.cos(it.facing-facing) > .999;
}}"""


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


def drive(page, name):
    """Gets into a car, drives it a little while turning, and stops. Gives its name, where it is and which way it faces."""
    beside(page, name)
    page.keyboard.press("b")
    start = page.evaluate("car.at")
    page.keyboard.down("w")
    page.keyboard.down("a")
    page.wait_for_function("([x,z]) => Math.hypot(car.at[0]-x,car.at[1]-z) > 1", arg=start)
    page.keyboard.up("a")
    page.keyboard.up("w")
    page.wait_for_function("!car.speed && !car.steer")
    return page.evaluate("[car.name,car.at,car.facing]")


@pytest.mark.parametrize("style", ["regular", "manga", "medieval", "moon"])
def test_a_friend_is_seen_in_the_car_it_drives(friends, style):
    freja, storm = friends
    freja.evaluate("id => document.querySelector('#styles [value=' + id + ']').click()", style)
    begin(freja)
    begin(storm)
    freja.wait_for_function(f"({SEEN})().rabbit")
    # The cars it has not touched stand where the player's own do.
    assert freja.evaluate(SEEN)["cars"] == []

    truck = drive(storm, "truck")
    freja.wait_for_function(DRIVEN, arg=truck)
    assert freja.evaluate(SEEN)["seat"] == pytest.approx(storm.evaluate(OWN_SEAT), abs=0.01)
    # It is built from the look of the style Freja plays in, and Storm still plays in the ordinary one.
    assert freja.evaluate("styleId") == style and storm.evaluate("styleId") == "regular"

    # Out of the truck, it stays where it was left, with the rabbit beside it.
    storm.keyboard.press("b")
    freja.wait_for_function(f"(() => {{ const seen = ({SEEN})(); return seen.cars.length === 1 && !seen.ridden; }})()")
    assert freja.evaluate(SEEN)["cars"][0]["at"] == pytest.approx(truck[1], abs=0.01)

    # It also stays when the jeep is the one that is driven.
    jeep = drive(storm, "jeep")
    freja.wait_for_function(DRIVEN, arg=jeep)
    seen = freja.evaluate(SEEN)
    assert seen["seat"] == pytest.approx(storm.evaluate(OWN_SEAT), abs=0.01)
    assert sorted(it["name"] for it in seen["cars"]) == ["jeep", "truck"]
    assert next(it for it in seen["cars"] if it["name"] == "truck")["at"] == pytest.approx(truck[1], abs=0.01)

    # On the map too.
    freja.keyboard.press("m")
    for name in ("truck", "jeep"):
        expect(freja.locator(f".peer-car[data-name={name}]")).to_be_visible()
    freja.keyboard.press("m")

    storm.evaluate("showLevels()")
    freja.wait_for_function(f"(() => {{ const seen = ({SEEN})(); return !seen.rabbit && !seen.cars.length; }})()")
    expect(freja.locator(".peer, .peer-car")).to_have_count(0)


# Draws the friend from what `others` of a site gives, as `tick` does.
HEAR = """sent => {
    const friend = {id:'friend',name:'Freja',point:[position[0]+1,position[1]],elevation:0,dark:true,...sent};
    pass(.05,.05,[{...friend,cars:carsHeard(friend.car)}]);
}"""


def test_a_friend_with_another_version_of_the_game(game):
    page = game
    begin(page)
    page.wait_for_function("world.stage.actors.children.some(part => part.name === 'truck' && part.visible)")
    page.evaluate(OWN_CLOCK)
    # An older one says nothing of a car, and a broken one may say anything.
    for sent in ({}, {"car": None}, {"car": True}, {"car": {"name": "truck", "at": [1], "facing": 0, "riding": True}}):
        page.evaluate(HEAR, sent)
        seen = page.evaluate(SEEN)
        assert seen["rabbit"] and seen["cars"] == [], sent
    # A newer one may have vehicles that this one has not. They are drawn as the truck, beside the real one.
    at = page.evaluate("[position[0]+1,position[1]]")
    parked = [{"name": "truck", "at": [at[0] + 2, at[1]], "facing": 0}]
    for name in ("rocket", "constructor", None):
        page.evaluate(HEAR, {"point": at, "car": {"name": name, "at": at, "facing": 1, "riding": True, "parked": parked}})
        seen = page.evaluate(SEEN)
        assert seen["ridden"] == "truck" and [it["name"] for it in seen["cars"]] == ["truck", "truck"], name
        assert min(abs(it["at"][0] - at[0]) for it in seen["cars"]) < 0.01, name


def test_a_friends_car_moves_evenly_between_what_is_heard(game):
    page = game
    begin(page)
    page.wait_for_function("world.stage.actors.children.some(part => part.name === 'truck' && part.visible)")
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
                    cars:carsHeard({{name:'truck',at,facing:3+i*.01,steer:0,riding:true}})}};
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
