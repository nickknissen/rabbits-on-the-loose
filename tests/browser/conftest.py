"""Serves the game, and fails a test on any JavaScript error or missing file."""

import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

GAME = Path(__file__).resolve().parents[2] / "game"

# Without a graphics card a single picture of the world takes up to a second, and only one test looks at any.
# Everything else about the 3D view still runs.
SKIP_DRAWING = """
for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
    const kind = window.WebGL2RenderingContext?.prototype, draw = kind?.[name];
    if (draw) kind[name] = function(...given) { if (window.drawing) draw.apply(this,given); };
}
"""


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
    page.wait_for_selector("#game[data-ready='3d']", state="attached", timeout=60000)


def visit(page, style):
    """From the start menu: chooses a world on the level screen, and goes back to the start menu."""
    page.locator(".choice").first.click()
    page.locator(f"#styles button[value={style}]").click()
    page.locator("#change").click()


def watch(page):
    """Every error and missing file on the page from now on."""
    problems = []

    def check(answer):
        if answer.status >= 400:
            problems.append(f"{answer.status} {answer.url}")

    page.on("pageerror", lambda error: problems.append(str(error)))
    page.on("response", check)
    return problems


@pytest.fixture
def page(context):
    context.add_init_script(SKIP_DRAWING)
    page = context.new_page()
    problems = watch(page)
    yield page
    assert not problems


@pytest.fixture
def game(page, url):
    page.goto(url)
    load(page)
    return page


# Back to the start menu, and what a test on the shared game must leave as it was.
START_OVER = """() => {
    if (!game.hidden) leaveGame();
    // Every level saves itself as it is played.
    forgetRun();
    offerRun();
    levels.hidden = wardrobe.hidden = result.hidden = true;
    menu.hidden = false;
    if (styleId !== 'regular') document.querySelector('#styles [value=regular]').click();
    rabbit = undefined;
    const stored = Object.entries(localStorage).filter(([key]) => !key.startsWith('rabbit-style'));
    const sum = list => list.subarray(0,homeCells).reduce((a,b) => a+(b<Infinity ? b : 1000),0);
    return JSON.stringify([stored,[...found],progress,finds,home,gravity,leap,sum(floors),sum(walkable),flying,held.size]);
}"""


@pytest.fixture(scope="module")
def loaded_game(browser, url):
    context = browser.new_context()
    context.add_init_script(SKIP_DRAWING)
    page = context.new_page()
    problems = watch(page)
    page.goto(url)
    load(page)
    yield page, page.evaluate(START_OVER), problems
    context.close()


@pytest.fixture
def shared_game(loaded_game):
    """One loaded game for every test that saves nothing. Each starts at the menu, in the regular style."""
    page, untouched, problems = loaded_game
    page.set_viewport_size({"width": 1280, "height": 720})
    yield page
    assert not problems
    if page.evaluate(START_OVER) != untouched:
        page.evaluate("localStorage.clear()")
        page.reload()
        load(page)
        pytest.fail("The test left something behind in the shared game")
