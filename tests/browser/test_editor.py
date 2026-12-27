"""The world editor, at ?editor."""

import json
import math
from urllib.parse import parse_qs, urlparse

import pytest
from conftest import SKIP_DRAWING

API = "https://api.dataforsyningen.dk/rest/skraafoto_api/v2"
# Not where the town is.
MIDDLE = [500000, 6200000, 10]


# In the open, in front of the village hall.
SQUARE = (-5, 14)


def open_editor(page, url, query=""):
    page.goto(url + "?editor" + query)
    page.wait_for_selector("#pane", timeout=60000)
    arrive(page)


def arrive(page):
    """Waits until the town in the middle of the view is here, and has been drawn."""
    page.wait_for_function(
        """() => {
            const {x,z} = world.stage.camera.position, ground = town.known(x,z);
            return ground && [...town.parts.values()].filter(part => part.data).length > 8;
        }""",
        timeout=60000,
    )
    page.wait_for_timeout(500)


def look_at(page, url, far=60, tilt=1.2, yaw=0.5, query=""):
    """Opens the editor with SQUARE in the middle of the screen."""
    open_editor(page, url, f"&at={SQUARE[0]},{SQUARE[1]}&look={yaw},{tilt},{far}{query}")


def on_screen(page, place):
    """Where a place on the ground in town is on the screen, in pixels."""
    return page.evaluate(
        """([east,north]) => {
            const {camera} = world.stage, [u,v] = inTown(east,north), {width,height} = canvas.getBoundingClientRect();
            const {x,y} = camera.position.clone().set(u,terrainAt(u,v),v).project(camera);
            return [(x+1)/2*width,(1-y)/2*height];
        }""",
        list(place),
    )


def camera(page):
    return page.evaluate("world.stage.camera.position.toArray()")


def drag(page, start, end, button="left"):
    page.mouse.move(*start)
    page.mouse.down(button=button)
    page.mouse.move(*end, steps=6)
    page.mouse.up(button=button)
    page.wait_for_timeout(200)


def click_world(page, x=640, y=560):
    page.wait_for_timeout(300)
    page.mouse.click(x, y)


def body_of_issue(page):
    return parse_qs(urlparse(page.locator("#send").get_attribute("href")).query)["body"][0]


def test_no_editor_for_players(game):
    assert game.locator("#editor").count() == 0
    assert game.evaluate("[!!world.stage.actors.visible, document.querySelectorAll('link[href*=editor]').length]") == [True, 0]


def test_nobody_plays_in_the_editor(page, url):
    open_editor(page, url)
    for part in ["#controls", "#jump", "#power", "#perspective", "#stick", "#flight", "#goal", "#tally", "#help", "#board"]:
        assert page.locator(part).is_hidden(), part
    assert not page.evaluate("world.stage.actors.visible")
    for key in ["w", "Space", "f", "g", "m", "v", "Escape"]:
        page.keyboard.press(key)
    page.wait_for_timeout(200)
    # The rabbit was never put anywhere.
    assert page.evaluate("position === undefined")
    assert page.evaluate("!game.hidden && !canvas.hidden && !held.size && !found.size")
    # Start on a gamepad pauses, but there is no level to pause.
    page.evaluate("pause()")
    assert page.locator("#paused").is_hidden()
    page.get_by_role("button", name="← Spillet").click()
    page.wait_for_url(lambda address: "editor" not in address)
    page.get_by_role("button", name="Snefnug").wait_for()


def test_a_note_becomes_an_issue(page, url):
    # The home, which the notes tell of in another way than of the town.
    open_editor(page, url, "&at=290,-60&look=0,1.2,30")
    click_world(page)
    text = page.locator("#note-text")
    before = camera(page)
    text.fill("")
    text.press_sequentially("wasd mhl")
    page.wait_for_timeout(300)
    # What is written is not for the game.
    assert camera(page) == before
    page.locator("#note .primary").click()
    assert page.locator("#notes li").count() == 1

    issue = urlparse(page.locator("#send").get_attribute("href"))
    fields = parse_qs(issue.query)
    assert issue.netloc == "github.com" and issue.path.endswith("/rabbits-on-the-loose/issues/new")
    assert fields["title"] == ["World: wasd mhl"]
    assert "game/home/home.js" in fields["body"][0]

    page.reload()
    page.wait_for_selector("#notes li", timeout=60000)
    page.context.route("https://github.com/**", lambda route: route.fulfill(body="ok"))
    with page.expect_popup():
        page.locator("#send").click()
    page.wait_for_selector("#send", state="hidden")
    assert not page.locator("#notes input").is_checked()
    page.locator("#notes button").click()
    page.locator("#note [value=delete]").click()
    assert page.locator("#notes li").count() == 0


def test_a_note_about_an_area(page, url):
    open_editor(page, url, "&at=290,-60&look=0,1.2,30")
    click_world(page)
    page.locator("#note [type=checkbox]").check()
    for x, y in [(560, 560), (560, 500)]:
        page.mouse.click(x, y)
    page.locator("#note-text").fill("A pond here")
    page.locator("#note .primary").click()
    page.wait_for_function("document.querySelector('#pins polyline').points.length === 3")
    # The outline begins where the pin points.
    line, pin = page.evaluate(
        """() => {
            const line = document.querySelector('#pins polyline'), corner = line.points[0].matrixTransform(line.getScreenCTM());
            const pin = document.querySelector('#pins button').getBoundingClientRect();
            return [[corner.x,corner.y],[pin.left,pin.bottom]];
        }"""
    )
    assert line == pytest.approx(pin, abs=16)
    body = body_of_issue(page)
    assert body.split("On through: ")[1].split("\n")[0].count("`by(") == 2


@pytest.mark.parametrize("tilt", [0.6, 1.57])
def test_a_drag_moves_the_place_under_the_pointer(page, url, tilt):
    look_at(page, url, tilt=tilt)
    assert on_screen(page, SQUARE) == pytest.approx([640, 360], abs=1)
    page.mouse.move(640, 360)
    page.mouse.down()
    for x, y in [(700, 420), (500, 300), (450, 470)]:
        page.mouse.move(x, y, steps=4)
        page.wait_for_timeout(150)
        assert on_screen(page, SQUARE) == pytest.approx([x, y], abs=2)
    # Back where it began it is still no click.
    page.mouse.move(640, 360, steps=4)
    page.mouse.up()
    page.wait_for_timeout(200)
    assert on_screen(page, SQUARE) == pytest.approx([640, 360], abs=2)
    assert page.locator("#note").is_hidden()


def test_the_wheel_zooms_towards_the_pointer(page, url):
    look_at(page, url)
    drag(page, (640, 360), (800, 250))
    high = camera(page)[1]
    page.mouse.wheel(0, -300)
    page.wait_for_function("high => world.stage.camera.position.y < high*.75", arg=high)
    page.wait_for_timeout(700)
    assert on_screen(page, SQUARE) == pytest.approx([800, 250], abs=3)
    # All the way out, where it stops.
    for _ in range(12):
        page.mouse.wheel(0, 1000)
        page.wait_for_timeout(100)
    page.wait_for_timeout(1000)
    assert 500 < camera(page)[1] < 1000


def test_a_right_drag_turns_and_tilts(page, url):
    look_at(page, url, tilt=0.8)
    height = camera(page)[1]
    turned = "world.stage.camera.rotation.y"
    before = page.evaluate(turned)
    drag(page, (640, 360), (760, 440), "right")
    # Around the middle, which stays.
    assert on_screen(page, SQUARE) == pytest.approx([640, 360], abs=2)
    assert abs(page.evaluate(turned) - before) > 0.4 and camera(page)[1] > height + 3
    page.keyboard.down("Control")
    drag(page, (640, 360), (640, 300))
    page.keyboard.up("Control")
    assert on_screen(page, SQUARE) == pytest.approx([640, 360], abs=2)
    page.locator("#compass [value=north]").click()
    page.wait_for_function("Math.abs(world.stage.camera.rotation.y) < .001")
    page.locator("#compass [value=tilt]").click()
    page.wait_for_function("Math.abs(world.stage.camera.rotation.x+Math.PI/2) < .01")
    assert page.locator("#note").is_hidden()


def test_keys_move_and_zoom(page, url):
    look_at(page, url, yaw=0)
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(300)
    page.keyboard.up("ArrowRight")
    page.wait_for_timeout(200)
    x, y = on_screen(page, SQUARE)
    assert x < 620 and y == pytest.approx(360, abs=4)
    high = camera(page)[1]
    page.keyboard.press("+")
    page.wait_for_function("high => world.stage.camera.position.y < high*.8", arg=high)
    page.wait_for_timeout(600)
    high = camera(page)[1]
    page.keyboard.press("-")
    page.wait_for_function("high => world.stage.camera.position.y > high*1.2", arg=high)


def test_the_town_ends(page, url):
    open_editor(page, url, "&at=480,730&look=0,1.57,300")
    for _ in range(3):
        drag(page, (900, 200), (300, 600))
    x, _, z = camera(page)
    limits = page.evaluate("town.limits")
    assert x == pytest.approx(limits["east"], abs=1) and z == pytest.approx(limits["north"], abs=1)


def test_fingers(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True)
    context.add_init_script(SKIP_DRAWING)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    look_at(page, url)
    session = context.new_cdp_session(page)

    def touch(kind, *points):
        touches = [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)]
        session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": touches})
        page.wait_for_timeout(60)

    # One finger moves.
    middle = on_screen(page, SQUARE)
    touch("touchStart", middle)
    for step in range(1, 6):
        touch("touchMove", (middle[0] + 14 * step, middle[1] + 20 * step))
    touch("touchEnd")
    page.wait_for_timeout(200)
    held = [middle[0] + 70, middle[1] + 100]
    assert on_screen(page, SQUARE) == pytest.approx(held, abs=2)

    # Two fingers zoom and turn around what is between them.
    height, turned = camera(page)[1], page.evaluate("world.stage.camera.rotation.y")
    touch("touchStart", (held[0] - 30, held[1]), (held[0] + 30, held[1]))
    for step in range(1, 6):
        across, down = 30 + 8 * step, 6 * step
        touch("touchMove", (held[0] - across, held[1] - down), (held[0] + across, held[1] + down))
    touch("touchEnd")
    page.wait_for_timeout(300)
    assert camera(page)[1] < height * 0.7
    assert abs(page.evaluate("world.stage.camera.rotation.y") - turned) == pytest.approx(0.405, abs=0.03)
    assert on_screen(page, SQUARE) == pytest.approx(held, abs=6)
    assert page.locator("#note").is_hidden()

    page.touchscreen.tap(200, 420)
    page.locator("#note").wait_for()
    assert not errors
    context.close()


def test_a_link_shows_the_place(page, url):
    # From when a rabbit flew around here: the camera is where it was behind the rabbit then.
    open_editor(page, url, "&style=moon&at=-33,-100,6&look=1,0.1,1.5&mark=-33,-82,0")
    assert page.evaluate("styleId") == "moon"
    x, y, z = camera(page)
    assert [x, z] == pytest.approx([-369.6, 108.1], abs=0.1) and y == pytest.approx(12.08, abs=0.7)
    assert page.evaluate("world.stage.camera.rotation.y") == pytest.approx(1)
    assert page.locator("#pins button").inner_text() == "★"


def test_the_link_of_a_note_leads_back(page, url):
    look_at(page, url, far=90, tilt=0.9)
    drag(page, (640, 360), (560, 420))
    before = camera(page)
    click_world(page, 640, 400)
    page.locator("#note-text").fill("Here")
    page.locator("#note .primary").click()
    link = body_of_issue(page).split("?editor")[1].split(")")[0]
    page.evaluate("localStorage.clear()")
    open_editor(page, url, link)
    assert camera(page) == pytest.approx(before, abs=0.4)
    page.wait_for_function("document.querySelector('#pins button').style.translate")
    pin = page.locator("#pins button").bounding_box()
    assert [pin["x"] + 14, pin["y"] + 30] == pytest.approx([640, 400], abs=8)


# How many of the canvas's pixels something is drawn on.
PAINTED = """() => {
    const sheet = document.querySelector('#outlines'), {data} = sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height);
    let count = 0;
    for (let i=3; i<data.length; i+=4) count += data[i]>0;
    return count;
}"""


def test_switches(page, url):
    look_at(page, url, far=150)
    assert page.evaluate(PAINTED) == 0
    kept = "JSON.parse(localStorage.getItem('rabbit-editor-layers-v1')).on"
    for name in ["names", "houses", "hedges", "trees", "roads", "lamps", "levels"]:
        switch = page.locator(f"#switches [name={name}]")
        switch.check()
        page.wait_for_function(f"({PAINTED})() > 50")
        assert name in page.evaluate(kept)
        switch.uncheck()
        page.wait_for_function(f"({PAINTED})() === 0")

    solid = "world.stage.scene.children.filter(part => part.name === 'solid').length"
    page.locator("#switches [name=solid]").check()
    page.wait_for_function(f"{solid} > 3")
    page.locator("#switches [name=solid]").uncheck()
    page.wait_for_function(f"{solid} === 0")

    # The map alone is another layer of the world.
    page.locator("#switches [name=map]").check()
    page.wait_for_function("world.stage.camera.layers.mask === 2")
    click_world(page, 640, 360)
    page.locator("#note-text").fill("On the map")
    page.locator("#note .primary").click()
    assert page.locator("#pins button").count() == 1
    page.locator("#switches [name=notes]").uncheck()
    assert page.locator("#pins button").count() == 0

    # Several are on, and stay on.
    page.locator("#switches [name=houses]").check()
    page.locator("#worlds [value=manga]").click()
    assert page.evaluate("styleId") == "manga"
    open_editor(page, url)
    on = page.locator("#switches input:checked").evaluate_all("list => list.map(({name}) => name)")
    assert sorted(on) == ["houses", "map"]
    assert page.locator("#worlds [aria-pressed=true]").get_attribute("value") == "manga"
    assert page.locator("#pins button").count() == 0


def test_an_outline_lies_on_its_house(page, url):
    """The corners of a roof in the data are where the roof is drawn."""
    look_at(page, url, far=80, tilt=1.57, yaw=0)
    page.locator("#switches [name=houses]").check()
    page.wait_for_function(f"({PAINTED})() > 50")
    missed = page.evaluate(
        """() => {
            const sheet = document.querySelector('#outlines'), context = sheet.getContext('2d'), {camera,scene} = world.stage;
            const ratio = sheet.width/canvas.clientWidth, missed = [];
            let count = 0;
            scene.traverse(group => {
                if (!group.userData.house) return;
                const roof = group.children[0], corners = roof.geometry.attributes.position;
                // The walls' own corners reach the edge of the roof somewhere: its outermost ones are on the outline.
                let far = null;
                for (let i=0; i<corners.count; i++) {
                    const point = camera.position.clone().fromBufferAttribute(corners,i).applyMatrix4(roof.matrixWorld).project(camera);
                    if (!far || point.x>far.x) far = point;
                }
                const x = (far.x+1)/2*sheet.width, y = (1-far.y)/2*sheet.height;
                if (x<20 || y<20 || x>sheet.width-20 || y>sheet.height-20) return;
                count++;
                const size = Math.ceil(5*ratio), {data} = context.getImageData(x-size,y-size,2*size,2*size);
                if (!data.some((value,i) => i%4 === 3 && value)) missed.push([x/ratio,y/ratio]);
            });
            return {count,missed};
        }"""
    )
    assert missed["count"] > 5 and not missed["missed"]


def photo(direction):
    """A photo looking straight down at the middle of the town from 1000 metres."""
    return {
        "properties": {
            "direction": direction,
            "datetime": "2025-04-01T10:00:00Z",
            "gsd": 0.1,
            "pers:perspective_center": [MIDDLE[0], MIDDLE[1], 1010],
            "pers:rotation_matrix": [1, 0, 0, 0, 1, 0, 0, 0, 1],
            "pers:interior_orientation": {
                "focal_length": 100,
                "pixel_spacing": [0.01, 0.01],
                "principal_point_offset": [0.5, 0.2],
                "sensor_array_dimensions": [8000, 6000],
            },
        },
        "assets": {"data": {"href": "https://photos.example/a.tif"}},
    }


@pytest.mark.parametrize("accepted", [True, False])
def test_skraafoto(context, url, accepted):
    context.add_init_script(SKIP_DRAWING)
    page = context.new_page()
    errors, elsewhere, asked = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def answer(route):
        asked.append(route.request.headers.get("token"))
        if not accepted:
            return route.fulfill(status=401, body="Unauthorized")
        if route.request.url.endswith("/collections"):
            return route.fulfill(json={"collections": [{"id": "skraafotos2025"}, {"id": "skraafotos2023"}]})
        assert json.loads(route.request.post_data)["collections"] == ["skraafotos2025"]
        return route.fulfill(json={"features": [photo("nadir")]})

    def picture(route):
        elsewhere.append(route.request)
        route.fulfill(status=500, headers={"Access-Control-Allow-Origin": "*"})

    context.route(API + "/**", answer)
    context.route("https://photos.example/**", picture)
    # The two units from the camera to the middle that make one pixel on the screen a tenth of a metre.
    look_at(page, url, far=36 / math.tan(math.radians(25.5)), yaw=0)
    page.locator("#photos summary").click()
    page.locator("[name=key]").fill("a-key")
    page.locator("[name=middle]").fill("1, 2")
    page.locator("#photo-key .primary").click()
    assert page.locator("#photo-key").is_visible()
    page.locator("[name=middle]").fill(", ".join(map(str, MIDDLE)))
    page.locator("#photo-key .primary").click()
    page.locator("#photo-view [value=nadir]").click()
    if not accepted:
        page.get_by_text("Nøglen blev afvist").wait_for()
        assert not errors
        return
    page.get_by_text("Billedet kunne ikke hentes").wait_for()
    assert set(asked) == {"a-key"}
    # The key goes to the API alone.
    assert elsewhere and all("a-key" not in request.url + str(request.headers) for request in elsewhere)

    # The world is drawn as the photo's camera saw it: a place 20 metres east is 20 metres' worth of pixels to the right.
    page.wait_for_function("world.stage.camera.position.y > 1000")
    page.wait_for_timeout(300)
    east = (SQUARE[0] + 20, SQUARE[1])

    def aligned():
        """The photo's pixels for two places are where the world has them on the screen."""
        for place in [SQUARE, east]:
            pixel = page.evaluate(
                """async ([place,photo]) => {
                    const {readItem,pixelOf} = await import('./skraafoto.js'), {townHeight} = await import('./notes.js');
                    const [u,v] = inTown(...place), high = townHeight(terrainAt(u,v))/100, middle = [500000,6200000,10];
                    const pixel = pixelOf(readItem(photo),[...place,high].map((value,i) => value+middle[i]));
                    const sheet = document.querySelector('#skraafoto > div');
                    const {a,d,e,f} = new DOMMatrix(getComputedStyle(sheet).transform);
                    return [pixel[0]*a+e,pixel[1]*d+f];
                }""",
                [list(place), photo("nadir")],
            )
            assert on_screen(page, place) == pytest.approx(pixel, abs=1)

    middle, right = on_screen(page, SQUARE), on_screen(page, east)
    assert middle == pytest.approx([640, 360], abs=2)
    assert right[0] - middle[0] == pytest.approx(200, rel=0.03)
    aligned()
    # It moves and zooms like the world does.
    drag(page, (640, 360), (700, 300))
    assert on_screen(page, SQUARE) == pytest.approx([700, 300], abs=2)
    aligned()
    page.mouse.wheel(0, -200)
    page.wait_for_timeout(900)
    assert on_screen(page, SQUARE) == pytest.approx([700, 300], abs=2)
    assert on_screen(page, east)[0] - 700 > 250
    aligned()

    click_world(page, 640, 400)
    page.locator("#note-text").fill("Here")
    page.locator("#note .primary").click()
    body = body_of_issue(page)
    assert "skråfoto: 2025, looking straight down" in body
    assert str(MIDDLE[0]) not in body and "a-key" not in body

    page.locator("#photo-view [value='']").click()
    page.wait_for_function("world.stage.camera.position.y < 200 && world.stage.camera.view?.enabled !== true")
    # The world is seen from where the photo was, and the choice of photo is remembered.
    assert on_screen(page, SQUARE) == pytest.approx([700, 300], abs=15)
    page.locator("#photo-view [value=nadir]").click()
    open_editor(page, url)
    page.wait_for_function("world.stage.camera.position.y > 1000")
    assert not errors
