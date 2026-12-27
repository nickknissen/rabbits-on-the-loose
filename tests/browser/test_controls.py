"""Playing: levels, carrots, controls and digging."""

import pytest
from conftest import load, visit
from playwright.sync_api import expect

# Marks every grid cell the rabbit can walk to from the cage without jumping.
FLOOD = """
function flood() {
    const seen = new Uint8Array(floors.length), queue = [cell(home)];
    seen[queue[0]] = 1;
    for (let head=0; head<queue.length; head++) {
        const i = queue[head];
        for (const step of [1,-1,columns,-columns]) {
            const next = i+step;
            if (seen[next] || !(floors[next]<=floors[i]+.04)) continue;
            seen[next] = 1;
            queue.push(next);
        }
    }
    return seen;
}
"""


def test_rabbit_hunt(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    stages = page.locator("#missions button")
    expect(stages).to_have_count(12)
    expect(stages.nth(1)).to_be_disabled()
    expect(stages.nth(5)).to_be_disabled()
    expect(stages.nth(6)).to_be_disabled()
    expect(stages.nth(7)).to_contain_text("Kirkens kat")
    stages.first.click()
    expect(page.locator("#power")).to_contain_text("Vejviser")
    expect(page.locator("#wayfinder")).to_be_hidden()
    page.locator("#power").click()
    expect(page.locator("#wayfinder")).to_be_visible()
    expect(page.locator("#count")).to_have_text("0 / 3")
    expect(page.locator("#power")).to_be_disabled()
    page.get_by_role("button", name="Kort", exact=True).click()
    expect(page.locator("#board .nearest")).to_have_count(1)

    carrots = page.get_by_role("img", name="Gulerod")
    expect(carrots).to_have_count(3)
    for left in (2, 1, 0):
        page.evaluate("position = targets[0].point.slice()")
        expect(carrots).to_have_count(left)
    expect(page.get_by_role("img", name="Hop hjem")).to_be_visible()
    page.evaluate("position = home.slice()")
    expect(page.locator("#congrats")).to_contain_text("Snefnug er hjemme")
    expect(page.locator("#awards")).to_have_text("★★★")
    page.reload()
    page.get_by_role("button", name="Snefnug").click()
    expect(stages.first).to_contain_text("Bedste")
    expect(stages.first.locator(".stars")).to_have_text("★★★")
    expect(stages.nth(1)).to_contain_text("Spil")
    expect(stages.nth(1)).to_be_enabled()
    page.get_by_role("button", name="Skift kanin").click()
    page.get_by_role("button", name="Stormy").click()
    expect(stages.first).not_to_contain_text("Bedste")
    stages.nth(1).click()
    expect(page.locator("#power")).to_contain_text("Spurt")
    page.keyboard.press("f")
    expect(page.locator("#wayfinder")).to_be_hidden()
    expect(page.locator("#board .nearest")).to_have_count(0)
    expect(page.locator("#power")).to_be_disabled()
    expect(page.locator("#count")).to_have_text("0 / 3")


def test_a_locked_level_shows_which_one_to_play(shared_game):
    page = shared_game
    page.locator(".choice").last.click()
    stages = page.locator("#missions button")
    following = page.locator("#missions .next")
    expect(following).to_have_count(1)
    expect(following).to_contain_text("I haven")
    expect(following.locator(".stormy")).to_be_visible()
    expect(following).to_be_focused()
    # A child taps it all the same.
    stages.nth(4).click(force=True)
    expect(page.locator("#levels")).to_be_visible()
    expect(following).to_be_focused()
    expect(following).to_have_class("next called")
    # Another world is chosen here, and its levels take their place.
    page.locator("#styles button[value=moon]").click()
    expect(page.locator("#styles button[value=moon]")).to_be_focused()
    expect(following).to_contain_text("De første hop")


@pytest.mark.parametrize("viewport", [(1280, 800), (1024, 768), (768, 1024), (390, 844), (844, 390)])
def test_every_level_is_on_the_screen_at_once(shared_game, viewport):
    page = shared_game
    width, height = viewport
    page.set_viewport_size({"width": width, "height": height})
    page.locator(".choice").first.click()
    for style in ("regular", "manga", "medieval", "moon"):
        page.locator(f"#styles button[value={style}]").click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), style
        assert page.evaluate("[...document.querySelectorAll('#missions button')].every(b => b.scrollWidth <= b.clientWidth+8)"), style
        last = page.locator("#missions button").last.bounding_box()
        assert last["y"] + last["height"] <= height, style


def test_raised_carrots_take_a_hop(shared_game):
    page = shared_game
    visit(page, "moon")
    result = page.evaluate(
        """() => {
            rabbit = 'Snefnug';
            startMission(0);
            cancelAnimationFrame(frame);
            const [u,v,up] = targets[0].point, counts = [], ready = game.dataset.ready;
            game.dataset.ready = '3d';
            position = [u,v];
            for (elevation of [0,up]) {
                collect();
                counts.push(collected);
            }
            game.dataset.ready = 'map';
            position = targets[0].point.slice(0,2);
            elevation = 0;
            collect();
            game.dataset.ready = ready;
            return [...counts,collected];
        }"""
    )
    assert result == [0, 1, 2]


def test_carrots_are_shared_within_a_style(shared_game):
    page = shared_game
    visit(page, "manga")
    taken = page.evaluate(
        """() => {
            rabbit = 'Snefnug';
            startMission(0);
            cancelAnimationFrame(frame);
            return ['moon','manga'].map(style => {
                shareProgress([{name:'Barn',found:[],style,level:0,taken:[0]}]);
                return collected;
            });
        }"""
    )
    assert taken == [0, 1]


def test_map_taps_move_nothing(shared_game):
    page = shared_game
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").first.click()
    page.locator("#map-toggle").click()
    board = page.locator("#board")
    size = board.bounding_box()
    at = {"x": size["width"] * 0.3, "y": size["height"] * 0.3}
    board.click(position=at)
    board.dispatch_event("pointerdown", {"pointerType": "touch"})
    board.dispatch_event(
        "click", {"clientX": size["x"] + at["x"], "clientY": size["y"] + at["y"], "detail": 1}
    )
    page.wait_for_timeout(300)
    assert page.evaluate("position === home && !started")


def test_phone_controls(page, url):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Stormy").click()
    page.locator("#missions button").first.click()
    stick = page.locator("#stick")
    expect(page.locator("#jump")).to_be_visible()
    # In 3D the stick starts under a thumb anywhere on the left half.
    page.mouse.move(100, 450)
    page.mouse.down()
    rect = stick.bounding_box()
    assert abs(rect["x"] + rect["width"] / 2 - 100) < 2
    assert abs(rect["y"] + rect["height"] / 2 - 450) < 2
    page.mouse.move(100, 400)
    page.wait_for_function("stickY < 0 && position !== home")
    page.mouse.up()
    page.wait_for_function("stickX === 0 && stickY === 0")
    assert stick.bounding_box()["y"] > 600
    # A tap on the look side chooses no destination.
    page.evaluate(
        "cancelAnimationFrame(frame); position = home; frame = requestAnimationFrame(tick)"
    )
    page.mouse.click(300, 450)
    page.wait_for_timeout(300)
    assert page.evaluate("position === home")
    page.locator("#map-toggle").click()

    expect(stick).to_be_visible()
    expect(page.locator("#power")).to_have_text("Spurt")
    rect = stick.bounding_box()
    x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 25, y)
    page.wait_for_function("position[0] > home[0] + 0.1")
    page.locator("#power").dispatch_event(
        "pointerdown", {"pointerType": "touch", "isPrimary": False, "pointerId": 2}
    )
    expect(page.locator("#power")).to_be_disabled()
    assert page.evaluate("stickX > 0")
    page.mouse.up()
    page.wait_for_function("stickX === 0 && stickY === 0")

    page.set_viewport_size({"width": 568, "height": 320})
    rect = stick.bounding_box()
    board = page.locator("#board").bounding_box()
    assert rect["x"] + rect["width"] <= board["x"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_desktop_movement(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Stormy").click()
    page.locator("#missions button").first.click()
    page.wait_for_function("world.stage.camera.position.y > 0")
    camera_x = page.evaluate("world.stage.camera.position.x")
    page.keyboard.down("d")
    page.wait_for_function("x => Math.abs(world.stage.camera.position.x - x) > .05", arg=camera_x)
    page.keyboard.up("d")
    assert page.evaluate("position === home")

    # With the right button held, the same key strafes instead of turning.
    page.mouse.move(400, 300)
    height = page.evaluate("world.stage.camera.position.y")
    page.mouse.wheel(0, 200)
    page.wait_for_function("y => world.stage.camera.position.y > y", arg=height)
    page.mouse.down(button="right")
    page.mouse.move(440, 300)
    page.keyboard.down("d")
    page.wait_for_function("position !== home")
    page.keyboard.up("d")

    # The mouse turns the camera but never moves the rabbit.
    before = page.evaluate("position")
    page.mouse.down(button="left")
    page.wait_for_timeout(500)
    page.mouse.up(button="left")
    page.mouse.up(button="right")
    page.mouse.click(440, 400)
    yaw = page.evaluate("world.cameraYaw")
    page.mouse.down()
    assert page.locator("#world").evaluate("el => getComputedStyle(el).cursor") == "none"
    page.mouse.move(540, 400, steps=3)
    page.mouse.up()
    assert page.locator("#world").evaluate("el => getComputedStyle(el).cursor") != "none"
    page.wait_for_timeout(500)
    assert page.evaluate("world.cameraYaw") != yaw
    assert page.evaluate("position") == before

    # Neither does a tap on a touch screen.
    tap = {"pointerType": "touch", "pointerId": 9, "clientX": 440, "clientY": 400}
    page.evaluate("canvas.setPointerCapture = () => {}")
    page.locator("#world").dispatch_event("pointerdown", tap)
    page.locator("#world").dispatch_event("pointerup", tap)
    page.wait_for_timeout(300)
    assert page.evaluate("position") == before

    # Two fingers moving apart bring the camera closer, and the one left down keeps looking around.
    world = page.locator("#world")
    second = {**tap, "pointerId": 10, "clientX": 540}
    height = page.evaluate("world.stage.camera.position.y")
    world.dispatch_event("pointerdown", tap)
    world.dispatch_event("pointerdown", second)
    world.dispatch_event("pointermove", {**second, "clientX": 740})
    page.wait_for_function("y => world.stage.camera.position.y < y", arg=height)
    yaw = page.evaluate("world.cameraYaw")
    world.dispatch_event("pointerup", tap)
    world.dispatch_event("pointermove", {**second, "clientX": 640})
    assert page.evaluate("world.cameraYaw") != yaw
    world.dispatch_event("pointerup", second)
    assert page.evaluate("position") == before

    page.keyboard.down("w")
    page.keyboard.press("m")
    expect(page.locator("#board")).to_be_visible()
    assert page.evaluate("!held.size")
    page.keyboard.up("w")
    page.keyboard.press("m")
    expect(page.locator("#world")).to_be_visible()


def test_camera_toggle(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").first.click()
    button = page.locator("#perspective")
    expect(button).to_contain_text("1. person")
    page.wait_for_function("world.stage.camera.position.y > 0")
    behind = page.evaluate("world.stage.camera.position.toArray()")
    page.keyboard.press("v")
    expect(button).to_contain_text("3. person")
    at_eye = """() => {
        const {x,y,z} = world.stage.camera.position;
        return x === position[0] && z === position[1] && y > 0 && y < .5;
    }"""
    page.wait_for_function(at_eye)
    page.keyboard.press("m")
    expect(button).to_be_hidden()
    page.keyboard.press("m")
    page.wait_for_function(at_eye)
    button.click()
    page.wait_for_function("world.stage.camera.position.y > .5")
    assert page.evaluate("world.stage.camera.position.toArray()") == pytest.approx(behind)


@pytest.mark.parametrize("viewport", [{"width": 390, "height": 844}, {"width": 844, "height": 390}])
def test_timer_next_to_carrots(shared_game, viewport):
    page = shared_game
    page.set_viewport_size(viewport)
    page.get_by_role("button", name="Snefnug").click()
    assert "Stjernetid" not in page.locator("#missions").inner_text()
    page.locator("#missions button").first.click()
    counter, timer = page.locator("#count"), page.locator("#stats")
    expect(counter).to_have_text("0 / 3")
    expect(timer).to_have_text("0,0 s")
    count_box, time_box = counter.bounding_box(), timer.bounding_box()
    assert abs(count_box["y"] - time_box["y"]) < 2
    assert (
        time_box["x"] < count_box["x"] and count_box["x"] + count_box["width"] <= viewport["width"]
    )
    assert "Styr selv" not in page.locator("#game header").inner_text()


def test_vertical_pickups_and_jump_clock(shared_game):
    page = shared_game
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").first.click()
    result = page.evaluate(
        """() => {
            cancelAnimationFrame(frame);
            takeOff();
            const clock = started;
            position = targets[0].point;
            elevation = 4;
            collect();
            const overhead = collected;
            elevation = .5;
            collect();
            return {clock,overhead,collected};
        }"""
    )
    assert result == {"clock": True, "overhead": 0, "collected": 1}


@pytest.mark.parametrize(
    "viewport", [{"width": 1280, "height": 800}, {"width": 390, "height": 844}]
)
def test_fullscreen_toggle(page, url, viewport):
    page.set_viewport_size(viewport)
    page.goto(url)
    load(page)
    if not page.evaluate("document.fullscreenEnabled"):
        pytest.skip("This browser has no full screen")
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").first.click()
    button = page.locator("#fullscreen")
    expect(button).to_have_attribute("aria-label", "Fuld skærm")
    box, back = button.bounding_box(), page.locator("#pause").bounding_box()
    assert box["y"] >= back["y"] + back["height"] and box["x"] >= 0
    button.click()
    page.wait_for_function("document.fullscreenElement === document.documentElement")
    expect(button).to_have_attribute("aria-pressed", "true")
    expect(button).to_have_attribute("aria-label", "Forlad fuld skærm")
    page.get_by_role("button", name="Pause").click()
    page.get_by_role("button", name="Alle baner").click()
    assert page.evaluate("!!document.fullscreenElement")
    page.locator("#missions button").first.click()
    button.click()
    page.wait_for_function("!document.fullscreenElement")
    expect(button).to_have_attribute("aria-pressed", "false")


def test_fullscreen_key(page, url):
    page.goto(url)
    load(page)
    if not page.evaluate("document.fullscreenEnabled"):
        pytest.skip("This browser has no full screen")
    button = page.locator("#fullscreen")
    expect(button).to_have_attribute("aria-keyshortcuts", "H")
    page.evaluate(
        """() => {
            window.presses = 0;
            fullscreen.addEventListener('click', () => presses++);
        }"""
    )
    page.keyboard.press("h")
    page.get_by_role("button", name="Snefnug").click()
    page.keyboard.press("h")
    page.locator("#missions button").first.click()
    for modifier in ("ctrlKey", "altKey", "metaKey", "repeat"):
        page.evaluate(
            """modifier => canvas.dispatchEvent(
                new KeyboardEvent('keydown',{code:'KeyH',bubbles:true,[modifier]:true}))""",
            modifier,
        )
    assert page.evaluate("presses") == 0
    page.keyboard.press("h")
    page.wait_for_function("document.fullscreenElement === document.documentElement")
    expect(button).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("h")
    page.wait_for_function("!document.fullscreenElement")
    expect(button).to_have_attribute("aria-pressed", "false")

    # The button is hidden where the browser has no full screen, and then the key does nothing.
    page.evaluate("fullscreen.hidden = true")
    page.keyboard.press("h")
    assert page.evaluate("presses") == 2


@pytest.mark.parametrize("style", ["regular", "medieval"])
def test_digging_on_exploration(page, url, style):
    page.goto(url)
    load(page)
    visit(page, style)
    page.get_by_role("button", name="Snefnug").click()
    expect(page.locator("#finds-count")).to_have_text("Fund 0 / 30")
    page.get_by_role("button", name="Gå på opdagelse").click()
    goal, toast, dig = page.locator("#goal"), page.locator("#discovery"), page.locator("#dig")
    expect(goal).to_have_text("Fund 0 / 30")
    expect(page.locator("#tally")).not_to_be_visible()
    expect(dig).to_be_hidden()
    assert page.evaluate(
        "() => {"
        + FLOOD
        + """
            const seen = flood();
            const sandy = p => playFloors[cell(p)]>.1 && playFloors[cell(p)]<.26
                && floors[cell(p)]===playFloors[cell(p)];
            return sandy(sandbox) && buried.filter(find => atHome(find.point)).every(find => find.sand
                ? sandy(find.point) : walkable[cell(find.point)] && seen[cell(find.point)]);
        }"""
    )
    # Seven at home and five in town.
    mounds = page.locator("#board .mound")
    expect(mounds).to_have_count(12)

    page.evaluate(
        "position = finds[0].point.slice(); elevation = floors[cell(position)]; velocity = 0"
    )
    # Snefnug digs with a scoop fewer than Stormy: one in the sand and two in a mound.
    expect(dig).to_be_visible()
    dig.click()
    expect(toast).to_contain_text("Du fandt en guldmønt")
    expect(goal).to_have_text("Fund 1 / 30")
    page.evaluate("digReady = 0")
    dig.click()
    expect(toast).to_contain_text("Kun sand her")

    page.evaluate("position = finds[3].point.slice(); elevation = velocity = 0")
    for _ in range(2):
        expect(dig).to_be_visible()
        page.evaluate("digReady = 0")
        page.keyboard.press("g")
    expect(toast).to_contain_text("Du fandt et gemt æble")
    expect(mounds).to_have_count(11)
    expect(dig).to_be_hidden()
    assert page.evaluate("elapsed") == 0

    page.reload()
    page.get_by_role("button", name="Stormy").click()
    expect(page.locator("#finds-count")).to_have_text("Fund 2 / 30")
    expect(page.get_by_role("img", name="en guldmønt")).to_have_text("🪙")
    expect(page.locator("#finds .missing")).to_have_count(28)


def test_flying_where_the_host_allows_it(page, url):
    page.route(
        "**/host.js",
        lambda route: route.fulfill(
            content_type="text/javascript",
            body="globalThis.rabbitHost = {account:'guest',flight:true};",
        ),
    )
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    page.get_by_role("button", name="Gå på opdagelse").click()
    page.locator("#world").focus()
    # Both presses in one go: software WebGL draws so slowly that two real key presses arrive seconds apart.
    double_jump = """() => {
        for (let i=0; i<2; i++) canvas.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
    }"""
    page.evaluate(double_jump)
    expect(page.locator("#flight")).to_be_visible()
    page.wait_for_function("flying && elevation > 8")
    page.keyboard.down("KeyR")
    page.wait_for_function("elevation > 11")
    page.keyboard.up("KeyR")
    page.evaluate(double_jump)
    expect(page.locator("#flight")).to_be_hidden()
    assert page.evaluate("!flying")
