"""The car a rabbit gets into: with the keyboard, a finger and a gamepad, and in a level that is saved."""

import pytest
from conftest import load
from playwright.sync_api import expect
from test_gamepad import STUB, play, plug  # noqa: F401

NEAR = "position = byCar(.1,-.6); elevation = floorAt(position)"


def beside(page):
    page.evaluate(NEAR)
    expect(page.locator("#ride")).to_be_visible()


@pytest.mark.parametrize("style", ["regular", "manga", "medieval", "moon"])
def test_driving_with_the_keyboard(shared_game, style):
    page = shared_game
    page.evaluate("id => { if (id !== styleId) document.querySelector('#styles [value=' + id + ']').click(); }", style)
    play(page, "Stormy")
    expect(page.locator("#ride")).to_be_hidden()
    # It is drawn in the look of the style, and only there.
    drawn = "world.stage.actors.children.filter(part => part.name === 'car' && part.visible).length"
    page.wait_for_function(f"{drawn} === 1")
    beside(page)
    expect(page.locator("#ride")).to_contain_text("Kør")
    page.keyboard.press("b")
    expect(page.locator("#ride")).to_contain_text("Stå af")
    expect(page.locator("#jump")).to_have_text("Dyt!")
    # The sprint is for running, and the car does not hop.
    expect(page.locator("#power")).to_be_disabled()
    page.keyboard.press("f")
    page.keyboard.press("Space")
    assert page.evaluate("[car.riding,powerLeft,velocity]") == [True, 0, 0]

    x, z, facing = page.evaluate("[...car.at,car.facing]")
    page.keyboard.down("w")
    page.keyboard.down("a")
    page.wait_for_function("([x,z]) => Math.hypot(car.at[0]-x,car.at[1]-z) > 1", arg=[x, z])
    assert page.evaluate("car.facing") > facing
    page.keyboard.up("a")
    page.keyboard.up("w")
    # The rabbit sits in the car, and the wheels have turned.
    assert page.evaluate(
        """() => {
            const {actors} = world.stage, car = actors.children.find(part => part.name === 'car' && part.visible);
            const rabbit = actors.children.find(part => part.userData.life && part.visible);
            return rabbit.position.distanceTo(car.position);
        }"""
    ) < 0.4
    assert page.evaluate("car.rolled > .9 && position[0] === car.at[0] && !held.size")
    page.wait_for_function("!car.speed")
    page.keyboard.press("b")
    assert page.evaluate("!car.riding && !inCar(position) && walkable[cell(position)] === 1")
    expect(page.locator("#jump")).to_contain_text("Hop")
    page.evaluate("showLevels()")


def test_a_finger_and_the_map(shared_game):
    page = shared_game
    play(page)
    beside(page)
    page.locator("#ride").click()
    at = page.evaluate("car.at")
    page.evaluate("stickX = 0; stickY = -1")
    page.wait_for_function("([x,z]) => Math.hypot(car.at[0]-x,car.at[1]-z) > 1", arg=at)
    page.evaluate("releaseStick()")
    page.keyboard.press("m")
    expect(page.locator("#car")).to_be_visible()
    # On the map an arrow is the way to go, wherever the car points.
    west = page.evaluate("car.at[0]")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("x => car.at[0] > x+1", arg=west)
    page.keyboard.up("ArrowRight")
    page.locator("#ride").click()
    assert page.evaluate("!car.riding")


@pytest.mark.parametrize("viewport", [(390, 844), (740, 360), (820, 1180)])
def test_the_button_has_room_on_a_touch_screen(browser, url, viewport):
    context = browser.new_context(has_touch=True, viewport={"width": viewport[0], "height": viewport[1]})
    page = context.new_page()
    page.goto(url)
    load(page)
    play(page)
    page.evaluate(NEAR)
    box = page.locator("#ride").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= viewport[0] and box["y"] >= 0
    others = [page.locator(name).bounding_box() for name in ("#jump", "#power", "#perspective", "#map-toggle", "#stick", "#pause")]
    for other in others:
        apart = (
            box["x"] + box["width"] <= other["x"] or other["x"] + other["width"] <= box["x"]
            or box["y"] + box["height"] <= other["y"] or other["y"] + other["height"] <= box["y"]
        )
        assert apart, (box, other)
    page.locator("#ride").tap()
    assert page.evaluate("car.riding")
    context.close()


@pytest.mark.parametrize("button", [1, 5])
def test_a_gamepad_gets_in_drives_and_gets_out(shared_game, plug, button):  # noqa: F811
    page = shared_game
    play(page)
    plug()
    page.evaluate("press(16); press(6)")
    beside(page)
    hint = page.locator("#controls .pad-hint")
    expect(hint).to_contain_text("Kør")
    page.evaluate("button => press(button)", button)
    assert page.evaluate("car.riding")
    expect(hint).to_contain_text("Stå af")
    expect(hint).to_contain_text("Dyt")
    at = page.evaluate("car.at")
    page.evaluate("tilt({1:-1})")
    page.wait_for_function("([x,z]) => Math.hypot(car.at[0]-x,car.at[1]-z) > .5", arg=at)
    page.evaluate("tilt({1:0})")
    page.evaluate("button => press(button)", button)
    assert page.evaluate("!car.riding")


def begin(page, level=0):
    page.evaluate("level => { rabbit = 'Snefnug'; menu.hidden = true; startMission(level); started = true; }", level)


def test_carrots_are_picked_up_from_the_car_but_home_is_on_foot(game):
    page = game
    begin(page)
    beside(page)
    page.keyboard.press("b")
    for count in (1, 2, 3):
        page.evaluate("car.at = targets[0].point.slice(0,2)")
        page.wait_for_function(f"collected === {count}")
    page.evaluate("car.at = [home[0]-3,home[1]]")
    expect(page.locator("#discovery")).to_contain_text("Stå af")
    # Even if the car were in the cage.
    page.evaluate("async () => { car.at = home.slice(); for (let i=0; i<5; i++) await new Promise(requestAnimationFrame); }")
    assert page.evaluate("!game.hidden")
    page.evaluate("car.riding = false; car.at = [home[0]-3,home[1]]; position = home.slice(); elevation = 0")
    expect(page.locator("#congrats")).to_contain_text("er hjemme")


def test_a_saved_level_knows_where_the_car_is(game):
    page = game
    begin(page)
    beside(page)
    page.keyboard.press("b")
    page.evaluate("car.at = [car.at[0]-4,car.at[1]-2]; car.facing = 1; elapsed = 12")
    page.wait_for_function("savedAt >= 12 && footing.position[0] === car.at[0]")
    at = page.evaluate("car.at")
    page.evaluate("saveRun()")
    page.reload()
    load(page)
    page.locator("#menu .resume").click()
    assert page.evaluate("[car.riding,car.facing,car.at,position]") == [True, 1, at, at]
    expect(page.locator("#ride")).to_contain_text("Stå af")

    # Parked, it stays where it was left.
    page.keyboard.press("b")
    page.evaluate("saveRun(); showLevels()")
    page.locator("#levels .resume").click()
    assert page.evaluate("[car.riding,car.at]") == [False, at]

    # A level from before there was a car goes on with the car in its place, and a broken one is left out.
    for change, kept in (("delete run.car", True), ("run.car = {at:[1],facing:0}", False), ("run.car = {at:[1,2]}", False)):
        page.evaluate(
            """change => {
                if (!game.hidden) showLevels();
                window.good ??= localStorage.getItem(runKey);
                const run = JSON.parse(good);
                new Function('run',change)(run);
                localStorage.setItem(runKey,JSON.stringify(run));
            }""",
            change,
        )
        assert page.evaluate("!!savedRun()") == kept, change
        if kept:
            page.evaluate("continueRun()")
            assert page.evaluate("[car.at,car.riding]") == [page.evaluate("rabbitHome.car.slice(0,2)"), False]


def test_no_car_in_town_or_in_a_race(shared_game):
    page = shared_game
    for kind in ("race", "chasers", "hides", "start"):
        page.evaluate("kind => { rabbit = 'Snefnug'; menu.hidden = true; startMission(missions.findIndex(stage => stage[kind])); }", kind)
        assert page.evaluate("car === null")
        expect(page.locator("#car")).to_be_hidden()
        page.evaluate("showLevels()")
