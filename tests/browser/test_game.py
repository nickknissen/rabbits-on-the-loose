"""Plays the game in a browser. Everything that needs no browser is tested in tests/*.test.mjs."""

import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest
from playwright.sync_api import expect

GAME = Path(__file__).resolve().parents[2] / "game"

# Without a graphics card a single picture of the world takes up to a second. Everything else still runs.
SKIP_DRAWING = """
for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
    const kind = window.WebGL2RenderingContext?.prototype, draw = kind?.[name];
    if (draw) kind[name] = function(...given) { if (window.drawing) draw.apply(this,given); };
}
"""

# The width and height of the map's picture, once it has loaded.
PICTURE = """async () => {
    const picture = new Image();
    picture.src = getComputedStyle(board).backgroundImage.slice(5,-2);
    await picture.decode();
    return [picture.width,picture.height];
}"""


class InFolder(SimpleHTTPRequestHandler):
    """Serves the game in a folder, as GitHub Pages does, so a path from the root of the site is caught."""

    def translate_path(self, path):
        if not path.startswith("/kaniner/"):
            return str(GAME / "missing")
        return super().translate_path(path.removeprefix("/kaniner"))

    def log_message(self, *args):
        pass


@pytest.fixture(scope="session")
def url():
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(InFolder, directory=GAME))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/kaniner/"
    server.shutdown()


def load(page):
    page.wait_for_selector("#game[data-ready='3d']", state="attached")


@pytest.fixture
def game(page, url):
    """The loaded game. Fails on any JavaScript error or missing file."""
    problems = []

    def check(answer):
        if answer.status >= 400:
            problems.append(f"{answer.status} {answer.url}")

    page.on("pageerror", lambda error: problems.append(str(error)))
    page.on("response", check)
    page.add_init_script(SKIP_DRAWING)
    page.goto(url)
    load(page)
    yield page
    assert not problems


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
    page.add_init_script(SKIP_DRAWING)
    page.route("**/host.js", lambda route: route.fulfill(content_type="text/javascript", body=HOST))
    page.goto(url)
    load(page)
    expect(page.locator("#exit")).to_have_text("Alle programmer")
    page.locator(".choice").first.click()
    page.locator("#missions button").first.click()
    page.wait_for_function("globalThis.shared?.style === 'regular'")
    expect(page.locator("#crowd")).to_have_attribute("aria-label", "Freja er forbundet")
    assert page.evaluate("[flightAllowed,storageKey('regular')]") == [True, "rabbit-hunt-v1-7"]
