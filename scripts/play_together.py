"""Serves the game so that windows of one browser meet in it, to try what players see of each other.

Open the address it prints in two windows side by side: a window that is hidden stands still.
"""

import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class Together(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path.partition("?")[0] == "/host.js":
            return str(ROOT / "tests/browser/party.js")
        return super().translate_path(path)


if __name__ == "__main__":
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("--port", type=int, default=8000)
    port = options.parse_args().port
    server = ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Together, directory=ROOT / "game"))
    print(f"http://localhost:{port}/?name=Freja and http://localhost:{port}/?name=Storm")
    server.serve_forever()
