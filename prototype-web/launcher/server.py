#!/usr/bin/env python3
"""Tiny local web server for the game (standard library only).

Serves the *current* release directory (a symlink that the updater swaps atomically), so new
content shows up without restarting. Also:
  POST /api/quit    -> exits the server (the launcher then closes Chrome)
  GET  /api/version -> {"version": "<git sha>"}
"""
import argparse, http.server, json, os, socketserver, sys, threading


def make_handler(root_link):
    class H(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            # resolve the symlink on every request so an update takes effect immediately
            self.directory = os.path.realpath(root_link)
            return super().translate_path(path)

        def end_headers(self):
            self.send_header('Cache-Control', 'no-cache')
            super().end_headers()

        def log_message(self, fmt, *args):
            pass

        def do_GET(self):
            if self.path == '/':
                self.send_response(302)
                self.send_header('Location', '/game/')
                self.end_headers()
                return
            if self.path.startswith('/api/version'):
                real = os.path.realpath(root_link)
                body = json.dumps({'version': os.path.basename(real)}).encode()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            return super().do_GET()

        def do_POST(self):
            if self.path.startswith('/api/quit'):
                self.send_response(200)
                self.send_header('Content-Length', '0')
                self.end_headers()
                threading.Thread(target=self.server.shutdown, daemon=True).start()
                return
            self.send_error(404)
    H.extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                        '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
                        '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf'}
    return H


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True, help='directory (or symlink) to serve')
    ap.add_argument('--port', type=int, default=8787)
    a = ap.parse_args()
    try:
        srv = Server(('127.0.0.1', a.port), make_handler(a.root))
    except OSError as e:
        print('server: could not bind port', a.port, e, file=sys.stderr)
        sys.exit(2)
    print(f'serving {a.root} on http://127.0.0.1:{a.port}/', flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
