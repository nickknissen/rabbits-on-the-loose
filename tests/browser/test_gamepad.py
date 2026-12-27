"""Playing with a gamepad. `navigator.getGamepads` is replaced, since no browser can be given a real one here."""

import pytest
from playwright.sync_api import expect

XBOX = "045e-028e-Microsoft X-Box 360 pad"
SN30 = "8Bitdo SNES30 GamePad (Vendor: 2dc8 Product: 2840)"

# What the page saw is waited for in frames, since drawing the world in software takes long.
STUB = """([id,mapping,axes]) => {
    window.pad = {id,mapping,index:0,connected:true,axes,buttons:Array.from({length:17},() => ({pressed:false,value:0}))};
    navigator.getGamepads = () => [window.pad];
    window.frames = async (count = 4) => { for (let i=0; i<count; i++) await new Promise(requestAnimationFrame); };
    window.press = async (...list) => {
        for (const down of [true,false]) {
            for (const i of list) pad.buttons[i] = {pressed:down,value:Number(down)};
            await frames();
        }
    };
    window.tilt = async (values) => { for (const [i,value] of Object.entries(values)) pad.axes[i] = value; await frames(); };
    window.dispatchEvent(new Event('gamepadconnected'));
}"""


@pytest.fixture
def plug(shared_game):
    page = shared_game

    def connect(id=XBOX, mapping="standard", axes=(0, 0, 0, 0)):
        page.evaluate(STUB, [id, mapping, list(axes)])
        page.evaluate("frames()")

    yield connect
    page.evaluate("async () => { navigator.getGamepads = () => []; if (window.frames instanceof Function) await frames(); }")


def play(page, rabbit="Snefnug"):
    page.evaluate("name => { rabbit = name; menu.hidden = true; startMission(null,exploration); }", rabbit)


def test_standard_pad_plays(shared_game, plug):
    page = shared_game
    play(page)
    plug()
    page.evaluate("press(16); press(6)")
    page.evaluate("async () => { pad.buttons[12] = {pressed:true,value:1}; await frames(8); }")
    assert page.evaluate("stickX === 0 && stickY === -1 && started")
    assert page.evaluate("Math.hypot(position[0]-home[0],position[1]-home[1])") > 0.05
    page.evaluate("async () => { pad.buttons[12] = {pressed:false,value:0}; await tilt({0:.5}); }")
    assert 0.3 < page.evaluate("stickX") < 0.5
    page.evaluate("tilt({0:0})")
    assert page.evaluate("stickX === 0 && stickY === 0")

    assert page.evaluate(
        """async () => {
            let hops = 0;
            const landed = onTakeOff;
            onTakeOff = () => { hops++; landed(); };
            await press(0);
            onTakeOff = landed;
            return hops;
        }"""
    ) == 1

    page.evaluate("press(2)")
    assert page.evaluate("powerLeft > 0")

    # R2 is the power too.
    page.evaluate("async () => { powerLeft = recharge = 0; await press(7); }")
    assert page.evaluate("powerLeft > 0")

    page.evaluate("press(8)")
    assert page.evaluate("canvas.hidden")
    page.evaluate("press(8)")
    assert page.evaluate("!canvas.hidden")
    page.evaluate("press(3)")
    expect(page.locator("#perspective")).to_contain_text("3. person")
    page.evaluate("press(3)")


def test_right_stick_moves_the_camera(shared_game, plug):
    page = shared_game
    play(page)
    plug()
    page.evaluate("press(6)")
    expect(page.locator("#controls .pad-hint")).to_contain_text("Kig")
    for _ in ("3. person", "1. person"):
        yaw, pitch, at = page.evaluate("[world.cameraYaw,world.cameraPitch,position]")
        page.evaluate("tilt({2:1})")
        page.evaluate("tilt({2:0})")
        turned = page.evaluate("world.cameraYaw")
        assert turned < yaw
        assert page.evaluate("world.cameraPitch") == pitch
        page.evaluate("tilt({3:1})")
        page.evaluate("tilt({3:0})")
        assert page.evaluate("world.cameraPitch") > pitch
        assert page.evaluate("world.cameraYaw") == turned
        assert page.evaluate("position") == at
        page.evaluate("press(3)")


def test_small_pad_turns_with_its_shoulder_buttons(shared_game, plug):
    page = shared_game
    play(page)
    plug(SN30, "", [0, 0])
    page.evaluate("press(6)")
    expect(page.locator("#controls .pad-hint")).to_contain_text("Drej")
    page.evaluate("async () => { pad.buttons[7] = {pressed:true,value:1}; await frames(); }")
    assert page.evaluate("held.has('KeyD')")
    page.evaluate("async () => { pad.buttons[7] = {pressed:false,value:0}; await frames(); }")
    assert page.evaluate("held.size === 0")


@pytest.mark.parametrize("button", [1, 5])
def test_pad_digs(shared_game, plug, button):
    page = shared_game
    play(page)
    plug()
    page.evaluate("press(16); press(6)")
    page.evaluate("async () => { position = sandbox.slice(0,2); elevation = floorAt(position); await frames(); }")
    page.evaluate("async button => { await frames(); discovery.hidden = true; await press(button); }", button)
    expect(page.locator("#discovery")).to_be_visible()


def test_d_pad_on_axes_and_nintendo_order(shared_game, plug):
    page = shared_game
    play(page, "Stormy")
    plug(SN30, "", [0, 0])
    page.evaluate("tilt({0:1})")
    page.evaluate("tilt({0:-1})")
    assert page.evaluate("stickX === -1 && stickY === 0")
    page.evaluate("tilt({0:0})")
    page.evaluate("press(4)")
    assert page.evaluate("powerLeft > 0")


def test_d_pad_on_a_hat_axis(shared_game, plug):
    page = shared_game
    play(page)
    plug(SN30, "", [0] * 9 + [9 / 7])
    page.evaluate("tilt({9:1/7})")
    assert page.evaluate("stickX === 0 && stickY === 1")
    page.evaluate("tilt({9:9/7})")
    assert page.evaluate("stickX === 0 && stickY === 0")


def test_menus_from_start_to_a_level_and_back(shared_game, plug):
    page = shared_game
    plug()
    focused = "document.activeElement.getAttribute('aria-label') || document.activeElement.textContent"
    # The first press only wakes the pad and shows where the focus is.
    page.evaluate("press(0)")
    assert page.evaluate(focused) == "Snefnug"
    expect(page.locator("body > .pad-hint")).to_contain_text("Vælg")
    assert page.evaluate("getComputedStyle(document.activeElement).outlineWidth") == "5px"
    page.evaluate("press(0)")
    expect(page.locator("#levels")).to_be_visible()
    # The worlds are above the levels.
    page.evaluate("press(12)")
    page.evaluate("press(15)")
    page.evaluate("press(0)")
    assert page.evaluate("styleId") != "regular"
    page.evaluate("press(13)")
    assert page.evaluate("document.activeElement.parentElement.id") == "missions"
    # Select is the way back wherever a button points back.
    page.evaluate("press(8)")
    expect(page.locator("#menu")).to_be_visible()
    page.evaluate("press(1)")
    expect(page.locator("#levels")).to_be_visible()
    assert page.evaluate("document.activeElement.parentElement.id") == "missions"
    page.evaluate("press(9)")
    expect(page.locator("#game")).to_be_visible()
    expect(page.locator("#controls .pad-hint")).to_contain_text("Hop")

    # Start opens the pause menu and closes it again, and the way out is not the first choice in it.
    page.evaluate("press(9)")
    assert page.evaluate("paused.open && document.activeElement.id") == "play-on"
    page.evaluate("press(8)")
    assert page.evaluate("paused.open")
    page.evaluate("press(9)")
    page.wait_for_function("!paused.open && document.activeElement === canvas && !game.hidden")
    page.evaluate("press(9)")
    page.evaluate("press(13)")
    page.evaluate("press(13)")
    assert page.evaluate("document.activeElement.id") == "leave"
    # A press just after the level went away is not a choice.
    page.wait_for_timeout(500)
    page.evaluate("press(0)")
    expect(page.locator("#levels")).to_be_visible()


def test_a_new_menu_needs_nothing_here(shared_game, plug):
    page = shared_game
    plug()
    page.evaluate(
        """async () => {
            await press(0);
            const box = document.createElement('div');
            box.id = 'later';
            box.innerHTML = '<button onclick="window.chosen=1">Et</button><br><button onclick="window.chosen=2">To</button>';
            box.setAttribute('aria-modal','true');
            menu.append(box);
            await frames();
            document.querySelector('#later button').focus();
            await press(13);
            await press(0);
            box.remove();
        }"""
    )
    assert page.evaluate("chosen") == 2


def test_unplugged_in_a_level(shared_game, plug):
    page = shared_game
    play(page)
    plug(SN30, "", [0, 0])
    page.evaluate("press(16); press(6)")
    page.evaluate("async () => { pad.buttons[7] = {pressed:true,value:1}; await tilt({0:1}); }")
    assert page.evaluate("stickX === 1 && held.has('KeyD')")
    page.evaluate("async () => { navigator.getGamepads = () => [null]; await frames(); }")
    assert page.evaluate("stickX === 0 && held.size === 0 && !document.documentElement.classList.contains('pad')")
    expect(page.locator("#controls .pad-hint")).to_be_hidden()
    # It comes back.
    page.evaluate("async () => { navigator.getGamepads = () => [pad]; dispatchEvent(new Event('gamepadconnected')); await tilt({0:-1}); }")
    assert page.evaluate("stickX") == -1


def test_keyboard_beside_a_pad(shared_game, plug):
    page = shared_game
    play(page)
    plug()
    page.evaluate("press(6)")
    page.keyboard.down("KeyD")
    page.evaluate("frames()")
    assert page.evaluate("held.has('KeyD')")
    expect(page.locator("#controls .pad-hint")).to_be_hidden()
    expect(page.locator("#help")).to_be_visible()
    page.keyboard.up("KeyD")
    assert page.evaluate("held.size === 0")


def test_nothing_without_a_pad(game):
    page = game
    page.evaluate("async () => { for (let i=0; i<5; i++) await new Promise(requestAnimationFrame); }")
    assert page.evaluate("document.querySelectorAll('.pad-hint').length") == 0
    assert page.evaluate("document.activeElement === document.body")
