"""The world editor, at ?editor."""

import json
from urllib.parse import parse_qs, urlparse

import pytest
from conftest import SKIP_DRAWING, load

API = "https://api.dataforsyningen.dk/rest/skraafoto_api/v2"
# Not where the town is.
MIDDLE = [500000, 6200000, 10]


def open_editor(page, url, query=""):
    page.goto(url + "?editor" + query)
    page.wait_for_selector("#editor", timeout=60000)


def click_world(page, x=640, y=560):
    """Clicks once the world has been drawn from where the rabbit is, and its ground is there."""
    page.wait_for_function("world.stage.camera.position.y !== 0 && !arriving")
    page.wait_for_timeout(300)
    page.mouse.click(x, y)


def test_no_editor_for_players(game):
    assert game.locator("#editor").count() == 0
    assert not game.evaluate("flightAllowed")


def test_a_note_becomes_an_issue(page, url):
    open_editor(page, url)
    click_world(page)
    text = page.locator("#note-text")
    before = page.evaluate("[...position]")
    text.fill("")
    text.press_sequentially("wasd mhl")
    page.wait_for_timeout(300)
    # What is written is not for the game.
    assert page.evaluate("[...position]") == before
    assert page.evaluate("!canvas.hidden && !held.size")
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
    open_editor(page, url)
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
    body = parse_qs(urlparse(page.locator("#send").get_attribute("href")).query)["body"][0]
    assert body.split("On through: ")[1].split("\n")[0].count("`by(") == 2


def test_looking_around_writes_nothing(page, url):
    open_editor(page, url)
    page.mouse.move(640, 400)
    page.mouse.down()
    page.mouse.move(740, 400, steps=4)
    page.mouse.up()
    assert page.locator("#note").is_hidden()


def test_a_link_shows_the_place(page, url):
    open_editor(page, url, "&style=moon&at=-33,-100,6&look=1,0.1,1.5&mark=-33,-82,0")
    place = page.evaluate("[styleId, flying, position, inTown(-33,-100), world.view.yaw, elevation]")
    assert place[0] == "moon" and place[1]
    assert place[2] == pytest.approx(place[3], abs=0.01)
    assert place[4] == pytest.approx(1) and place[5] == pytest.approx(6 * 1.36)
    assert page.locator("#pins button").inner_text() == "★"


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
    open_editor(page, url, "&at=0,0,2")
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
    apart = page.evaluate(
        """() => {
            const {camera} = world.stage, w = canvas.clientWidth;
            const at = east => {
                const [u,v] = inTown(east,0), point = camera.position.clone().set(u,terrainAt(...inTown(0,0)),v);
                return point.project(camera).x*w/2;
            };
            return [at(0),at(20)];
        }"""
    )
    # The rabbit is in the middle, and one pixel on the screen is .6 of the photo's, each .1 metres.
    assert apart[0] == pytest.approx(0, abs=1)
    assert apart[1] == pytest.approx(20 / 0.06, rel=0.02)

    click_world(page, 640, 400)
    page.locator("#note-text").fill("Here")
    page.locator("#note .primary").click()
    body = parse_qs(urlparse(page.locator("#send").get_attribute("href")).query)["body"][0]
    assert "skråfoto: 2025, looking straight down" in body
    assert str(MIDDLE[0]) not in body and "a-key" not in body

    page.locator("#photo-view [value='']").click()
    page.wait_for_function("world.stage.camera.position.y < 100 && world.stage.camera.view?.enabled !== true")
    assert page.evaluate("world.stage.scene.fog.far") == 93
    assert not errors
