"""Dev server that mimics GitHub Pages: the site lives under /vgraphiq/. usage: python tools/serve.py [port]"""
import http.server, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2"}
    def __init__(self, *a): super().__init__(*a, directory=str(ROOT))
    def translate_path(self, path):
        return super().translate_path(path[len("/vgraphiq"):]) if path.startswith("/vgraphiq/") else str(ROOT / "__outside__")
    def end_headers(self): self.send_header("Cache-Control", "no-store"); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 4173), H).serve_forever()
