# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.60"]
# ///
"""Take pictures of the views in an issue from the world editor, before and after a change.

    gh issue view 20 --json body -q .body | uv run scripts/take_pictures.py -
    uv run scripts/take_pictures.py issue.md '?editor&style=regular&at=-54,114&look=0,1.57,93'

"After" is the working copy and "before" a commit, by default where the branch left main. Both are served from this
machine, whatever site a link leads to. Only the world is in a picture: no panels, and no star for the link's `mark`.
The pictures are named after their views, so the same view has the same name in every run.
"""

import argparse
import base64
import functools
import html
import io
import re
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
from collections import namedtuple
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs

ROOT = Path(__file__).resolve().parents[1]
# How long one view may take, in seconds.
PATIENCE = 120

# Without a graphics card a single picture of the world takes seconds. So nothing is drawn until everything is there.
SKIP_DRAWING = """
for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
    const kind = window.WebGL2RenderingContext?.prototype, draw = kind?.[name];
    if (draw) kind[name] = function(...given) { if (window.drawing) draw.apply(this,given); };
}
"""

# Whether everything the editor asked for at this view has arrived and been built. world.overlook builds one piece a
# time and says if it did, so it knows which pieces are never built. The map under them comes on its own.
COMPLETE = """style => {
    if (typeof game === 'undefined' || !game.dataset.ready) return false;
    if (!world) throw Error('The 3D world did not start');
    if (!world.overlook) throw Error('No world editor that looks from above in this version');
    if (!window.watched) {
        const {overlook,stage:{camera}} = world;
        window.watched = {};
        world.overlook = (...given) => {
            const made = overlook(...given), from = camera.position.clone();
            // The ground that arrives moves the camera a little.
            const still = window.watched.from?.distanceTo(from)<.001;
            window.watched = {given,from,complete:!made && still && [...town.parts.values()].every(({data}) => data)};
            return made;
        };
    }
    if (!window.watched.complete) return false;
    if (styleId !== style) throw Error('No style '+style);
    return world.stage.scene.children.every(({layers,material}) => layers.mask !== 3 || material.map);
}"""

# Draws once more as the editor did last, but sharp, and at the same time of day for what blows in the wind.
DRAW = """() => {
    const [,...given] = window.watched.given;
    window.drawing = true;
    world.stage.renderer.setPixelRatio(1);
    world.stage.renderer.shadowMap.needsUpdate = true;
    world.overlook(0,...given);
    return canvas.toDataURL('image/png').split(',')[1];
}"""

View = namedtuple("View", "style at look")


def views_in(text, style=None):
    """The views linked to in a text, each once. Links that differ only in what they mark show the same."""
    views = []
    for query in re.findall(r"\?([^\s<>()\[\]\"'`]+)", html.unescape(text)):
        given = {name: values[0] for name, values in parse_qs(query, keep_blank_values=True).items()}
        if "editor" not in given or "at" not in given:
            continue
        view = View(style or given.get("style", "regular"), given["at"], given.get("look", ""))
        number = r"-?\d+(\.\d+)?"
        if not (
            re.fullmatch(r"\w+", view.style)
            and re.fullmatch(rf"{number}(,{number}){{1,2}}", view.at)
            and re.fullmatch(rf"({number}(,{number}){{2}})?", view.look)
        ):
            sys.exit(f"Not a view: ?{query}")
        if view not in views:
            views.append(view)
    return views


def query_of(view):
    return f"?editor&style={view.style}&at={view.at}" + (f"&look={view.look}" if view.look else "")


def name_of(view):
    return "_".join(filter(None, view))


def git(*args, text=True):
    answer = subprocess.run(["git", *args], cwd=ROOT, capture_output=True)
    if answer.returncode:
        sys.exit(f"git {' '.join(args)}: {answer.stderr.decode().strip()}")
    return answer.stdout.decode().strip() if text else answer.stdout


def branched_off():
    """Where the branch left main, here or on GitHub: either may be behind the other."""
    mains = git("for-each-ref", "--format=%(refname)", "refs/heads/main", "refs/remotes/origin/main").split()
    return git("merge-base", "HEAD", *mains) if mains else sys.exit("No branch main here: say --before COMMIT")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def served(folder):
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()


def take(browser, url, view):
    """The picture of a view as PNG. Fails on any JavaScript error or missing file."""
    context = browser.new_context(viewport={"width": 1280, "height": 720})
    try:
        context.add_init_script(SKIP_DRAWING)
        page = context.new_page()
        problems = []
        page.on("pageerror", lambda error: problems.append(str(error)))
        page.on("response", lambda answer: answer.status >= 400 and problems.append(f"{answer.status} {answer.url}"))
        # What the game goes on without, such as a piece of the town it could not read.
        page.on("console", lambda said: said.type == "error" or re.match("(3D|town) ", said.text) and problems.append(said.text))
        page.goto(url + query_of(view), timeout=PATIENCE * 1000)
        late = time.monotonic() + PATIENCE
        while not page.evaluate(COMPLETE, view.style) and not problems:
            if time.monotonic() > late:
                raise RuntimeError(f"Not complete after {PATIENCE} s")
            page.wait_for_timeout(50)
        picture = None if problems else page.evaluate(DRAW)
        if problems:
            raise RuntimeError("; ".join(problems))
        return base64.b64decode(picture)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", nargs="+", help="an address with ?editor in it, a file with the text of an issue, or - for stdin")
    parser.add_argument("--only", choices=["before", "after"], help="take only these")
    parser.add_argument("--before", metavar="COMMIT", help="what to compare with, instead of where the branch left main")
    parser.add_argument("--style", help="regular, manga, medieval or moon, instead of the style in the links")
    parser.add_argument("--to", type=Path, default=ROOT / "pictures", help="folder for the pictures (pictures/)")
    parser.add_argument("--list", action="store_true", help="only say which views there are")
    args = parser.parse_args()

    views = []
    for source in args.source:
        text = source if "?" in source else sys.stdin.read() if source == "-" else Path(source).read_text("utf-8")
        found = views_in(text, args.style)
        if not found:
            sys.exit(f"No view in {source}: a link to one has ?editor and at= in it")
        views += [view for view in found if view not in views]
    if args.list:
        for view in views:
            print(name_of(view), query_of(view))
        return

    from playwright.sync_api import Error, sync_playwright

    began = time.monotonic()
    args.to.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as playwright:
        games, pictures = {}, {}
        if args.only != "after":
            commit = args.before or branched_off()
            print("before is", git("log", "-1", "--format=%h %s", commit, "--"), flush=True)
            with tarfile.open(fileobj=io.BytesIO(git("archive", commit, "game", text=False))) as archive:
                archive.extractall(folder)
            games["before"] = Path(folder) / "game"
        if args.only != "before":
            games["after"] = ROOT / "game"
        # The newer headless mode draws several times faster than the headless shell that is the default.
        browser = playwright.chromium.launch(channel="chromium", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for when, game in games.items():
            with served(game) as url:
                for view in views:
                    path, start = args.to / f"{name_of(view)}_{when}.png", time.monotonic()
                    # An old picture must not pass for one that failed.
                    path.unlink(missing_ok=True)
                    try:
                        picture = pictures[when, view] = take(browser, url, view)
                        path.write_bytes(picture)
                        same = when == "after" and pictures.get(("before", view)) == picture
                        print(f"{path} {time.monotonic() - start:.1f} s{', the same as before' if same else ''}", flush=True)
                    except (Error, RuntimeError) as error:
                        print(f"FAILED {when} {query_of(view)}: {str(error).splitlines()[0]}", file=sys.stderr, flush=True)
        browser.close()
    failed = len(views) * len(games) - len(pictures)
    print(f"{len(pictures)} pictures in {time.monotonic() - began:.0f} s")
    if failed:
        sys.exit(f"{failed} failed")


if __name__ == "__main__":
    main()
