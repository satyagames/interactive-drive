"""
Pursuit Arena's offline server (Python 3, standard library only).

Serves this folder on 127.0.0.1 -- this computer only, nothing is exposed to
the network -- on a free port, then opens the default browser. Started by the
"Start Pursuit Arena" launchers; close the window to stop it.

serve.mjs does exactly the same job; keep the two in step (the MIME table, the
URL rules and the self-test cases are identical, and tests/serve-parity.mjs
diffs their self-test results):
  - fixed MIME types, with `X-Content-Type-Options: nosniff` and
    `Cache-Control: no-cache` so a reload never shows an old build. Not
    `python -m http.server`: on Windows that takes types from the registry,
    and a registry that maps .js to text/plain stops the game loading at all
  - GET and HEAD only; single byte ranges (206) for audio, PDFs and models
  - malformed URLs get 400, anything that tries to leave the folder 403,
    folders without an index.html 404 (never a listing)

  python serve.py              serve this folder and open the browser
  python serve.py --no-open    serve without opening the browser
  python serve.py --selftest   check the server against sample files, exit 0/1
                               (add --json for the machine-readable table)

Works on Python 3.7 and later (ThreadingHTTPServer; a Mac's developer-tools python3 is newer).
"""

import http.client
import http.server
import json
import os
import re
import shutil
import socketserver
import sys
import tempfile
import threading
import urllib.parse
import webbrowser

# ---- Shared with serve.mjs: keep identical ------------------------------------
TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.map': 'application/json',
    '.md': 'text/markdown; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.wasm': 'application/wasm',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
    '.ktx2': 'image/ktx2',
    '.basis': 'application/octet-stream',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.pdf': 'application/pdf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.webm': 'video/webm',
    '.mp4': 'video/mp4',
}
FALLBACK_TYPE = 'application/octet-stream'
COMMON_HEADERS = {'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache'}
# -------------------------------------------------------------------------------

REASONS = {400: 'Bad request', 403: 'Forbidden', 404: 'Not found', 405: 'Method not allowed', 416: 'Range not satisfiable'}
BAD_PERCENT = re.compile(r'%(?![0-9A-Fa-f]{2})')
CONTROL = re.compile(r'[\x00-\x1f\x7f]')
UP_SEGMENT = re.compile(r'^[. ]+$')
RANGE = re.compile(r'^bytes=(\d*)-(\d*)$')


def resolve_target(root, raw_target):
    """A raw request target -> (file path, raw path) or (None, error status).

    Decodes once, strictly (UTF-8), then splits on "/", so an encoded %2F or
    %5C can't smuggle a separator past the checks."""
    if not raw_target.startswith('/'):
        return None, 400
    raw_path = re.split(r'[?#]', raw_target, maxsplit=1)[0]
    if BAD_PERCENT.search(raw_path):
        return None, 400
    try:
        path = urllib.parse.unquote_to_bytes(raw_path).decode('utf-8')
    except UnicodeDecodeError:
        return None, 400
    if CONTROL.search(path):
        return None, 400
    if '\\' in path:
        return None, 403
    segments = [s for s in path.split('/') if s]
    # ".", "..", "..." and ".. " all mean "up" to some Windows API; ":" names a drive or an NTFS stream.
    if any(UP_SEGMENT.match(s) or ':' in s for s in segments):
        return None, 403
    file = os.path.abspath(os.path.join(root, *segments))
    if file != root and not file.startswith(root.rstrip(os.sep) + os.sep):
        return None, 403
    return (file, raw_path), None


def parse_range(header, size):
    """One `bytes=` range: (start, end), 'unsatisfiable', or None (send it all)."""
    match = RANGE.match((header or '').strip())
    if not match or (match.group(1) == '' and match.group(2) == ''):
        return None  # absent, malformed or multi-range: ignore
    if match.group(1) == '':
        suffix = int(match.group(2))
        if suffix == 0:
            return 'unsatisfiable'
        start, end = max(0, size - suffix), size - 1
    else:
        start = int(match.group(1))
        if match.group(2) != '' and int(match.group(2)) < start:
            return None
        end = size - 1 if match.group(2) == '' else min(int(match.group(2)), size - 1)
    if start >= size:
        return 'unsatisfiable'
    return start, end


def make_handler(root):
    class Handler(http.server.BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'
        server_version = 'PursuitArena'
        sys_version = ''

        def log_message(self, *args):
            pass  # keep the window quiet for non-technical users

        def send_headers(self, status, headers):
            self.send_response(status)
            for name, value in headers.items():
                self.send_header(name, str(value))
            self.end_headers()

        def plain(self, status, extra=None):
            body = '{} {}\n'.format(status, REASONS.get(status, '')).encode('utf-8')
            headers = dict(COMMON_HEADERS)
            headers.update({'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': len(body)})
            headers.update(extra or {})
            self.send_headers(status, headers)
            if self.command != 'HEAD':
                self.wfile.write(body)

        def send_error(self, code, message=None, explain=None):
            # Requests the base class rejects before routing (garbled request lines): same quiet plain answer.
            self.close_connection = True
            try:
                self.plain(code if code in REASONS else 400, {'Connection': 'close'})
            except OSError:
                pass

        def __getattr__(self, name):
            if name.startswith('do_'):
                return lambda: self.plain(405, {'Allow': 'GET, HEAD'})
            raise AttributeError(name)

        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            try:
                self.serve()
            except (ConnectionError, OSError):
                self.close_connection = True  # the browser went away mid-file

        def serve(self):
            target, status = resolve_target(root, self.path)
            if status:
                return self.plain(status)
            file, raw_path = target
            if os.path.isdir(file):
                if not raw_path.endswith('/'):
                    headers = dict(COMMON_HEADERS)
                    headers.update({'Location': raw_path + '/', 'Content-Length': 0})
                    return self.send_headers(301, headers)
                file = os.path.join(file, 'index.html')
            if not os.path.isfile(file):
                return self.plain(404)
            try:
                handle = open(file, 'rb')
            except OSError:
                return self.plain(404)
            with handle:
                size = os.fstat(handle.fileno()).st_size
                headers = dict(COMMON_HEADERS)
                headers['Content-Type'] = TYPES.get(os.path.splitext(file)[1].lower(), FALLBACK_TYPE)
                headers['Accept-Ranges'] = 'bytes'
                byte_range = parse_range(self.headers.get('Range'), size)
                if byte_range == 'unsatisfiable':
                    return self.plain(416, {'Content-Range': 'bytes */{}'.format(size)})
                status, start, end = 200, 0, size - 1
                if byte_range:
                    start, end = byte_range
                    status = 206
                    headers['Content-Range'] = 'bytes {}-{}/{}'.format(start, end, size)
                length = 0 if size == 0 else end - start + 1
                headers['Content-Length'] = length
                self.send_headers(status, headers)
                if self.command == 'HEAD' or length == 0:
                    return
                handle.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = handle.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)

    return Handler


class QuietServer(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def server_bind(self):
        # The base class looks up this machine's full DNS name, which can stall for seconds on some
        # Windows networks; the address is fixed, so skip it.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def handle_error(self, request, client_address):
        pass  # a dropped connection is not news to the person watching the window


def start_server(root):
    server = QuietServer(('127.0.0.1', 0), make_handler(os.path.abspath(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


# ---- Self-test (cases identical to serve.mjs) -----------------------------------
RANGE_FILE_SIZE = 1000
SELFTEST_CASES = [{'name': 'type ' + ext, 'path': '/sample' + ext, 'status': 200, 'type': TYPES[ext]} for ext in TYPES] + [
    {'name': 'unknown extension', 'path': '/sample.xyz', 'status': 200, 'type': FALLBACK_TYPE},
    {'name': 'root index', 'path': '/', 'status': 200, 'type': TYPES['.html']},
    {'name': 'HEAD has length, no body', 'method': 'HEAD', 'path': '/sample.txt', 'status': 200, 'type': TYPES['.txt'], 'length': 'file', 'body': 0},
    {'name': 'non-ASCII file name', 'path': '/%C3%BC%20%E6%B5%8B%E8%AF%95.txt', 'status': 200, 'type': TYPES['.txt']},
    {'name': 'query string ignored', 'path': '/sample.txt?v=1', 'status': 200, 'type': TYPES['.txt']},
    {'name': 'range 0-99', 'path': '/range.bin', 'range': 'bytes=0-99', 'status': 206, 'contentRange': 'bytes 0-99/1000', 'body': 100},
    {'name': 'range open end', 'path': '/range.bin', 'range': 'bytes=900-', 'status': 206, 'contentRange': 'bytes 900-999/1000', 'body': 100},
    {'name': 'range suffix', 'path': '/range.bin', 'range': 'bytes=-10', 'status': 206, 'contentRange': 'bytes 990-999/1000', 'body': 10},
    {'name': 'range past end clamps', 'path': '/range.bin', 'range': 'bytes=990-5000', 'status': 206, 'contentRange': 'bytes 990-999/1000', 'body': 10},
    {'name': 'range unsatisfiable', 'path': '/range.bin', 'range': 'bytes=2000-3000', 'status': 416, 'contentRange': 'bytes */1000'},
    {'name': 'multi-range ignored', 'path': '/range.bin', 'range': 'bytes=0-1,5-6', 'status': 200, 'body': RANGE_FILE_SIZE},
    {'name': 'malformed range ignored', 'path': '/range.bin', 'range': 'bytes=abc', 'status': 200, 'body': RANGE_FILE_SIZE},
    {'name': 'folder without index', 'path': '/empty/', 'status': 404},
    {'name': 'folder without slash redirects', 'path': '/withindex', 'status': 301, 'location': '/withindex/'},
    {'name': 'folder index', 'path': '/withindex/', 'status': 200, 'type': TYPES['.html']},
    {'name': 'missing file', 'path': '/missing.txt', 'status': 404},
    {'name': 'malformed percent', 'path': '/%E0%A4%A', 'status': 400},
    {'name': 'invalid UTF-8', 'path': '/%FF.txt', 'status': 400},
    {'name': 'NUL byte', 'path': '/sample.txt%00', 'status': 400},
    {'name': 'dot-dot', 'path': '/../outside.txt', 'status': 403},
    {'name': 'encoded dot-dot', 'path': '/%2e%2e/outside.txt', 'status': 403},
    {'name': 'encoded slash dot-dot', 'path': '/empty/..%2f..%2foutside.txt', 'status': 403},
    {'name': 'backslash', 'path': '/..%5coutside.txt', 'status': 403},
    {'name': 'drive letter', 'path': '/C:%5cWindows%5cwin.ini', 'status': 403},
    {'name': 'dots and spaces', 'path': '/...%20/outside.txt', 'status': 403},
    {'name': 'POST refused', 'method': 'POST', 'path': '/', 'status': 405},
    {'name': 'absolute-form target', 'path': 'http://example.com/', 'status': 400},
]


def make_sample_root():
    base = tempfile.mkdtemp(prefix='pa-serve-selftest-')
    root = os.path.join(base, 'site')
    os.makedirs(os.path.join(root, 'empty'))
    os.makedirs(os.path.join(root, 'withindex'))

    def write(path, data):
        with open(path, 'wb') as f:
            f.write(data)

    for ext in list(TYPES) + ['.xyz']:
        write(os.path.join(root, 'sample' + ext), 'PA-selftest-sample{}\n'.format(ext).encode('utf-8'))
    write(os.path.join(root, 'index.html'), b'<!doctype html><title>selftest</title>\n')
    write(os.path.join(root, 'withindex', 'index.html'), b'<!doctype html><title>selftest</title>\n')
    write(os.path.join(root, u'ü 测试.txt'), b'non-ascii\n')
    write(os.path.join(root, 'range.bin'), b'\x07' * RANGE_FILE_SIZE)
    write(os.path.join(base, 'outside.txt'), b'must never be served\n')
    return base, root


def fetch_raw(port, case):
    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    try:
        # skip_accept_encoding/skip_host keep the request as plain as the Node client's.
        conn.putrequest(case.get('method', 'GET'), case['path'], skip_accept_encoding=True)
        if case.get('range'):
            conn.putheader('Range', case['range'])
        conn.endheaders()
        res = conn.getresponse()
        body = res.read()
        return res.status, {k.lower(): v for k, v in res.getheaders()}, len(body)
    except (OSError, http.client.HTTPException):
        return 0, {}, 0
    finally:
        conn.close()


def selftest(as_json):
    base, root = make_sample_root()
    server = start_server(root)
    port = server.server_address[1]
    rows = []
    for c in SELFTEST_CASES:
        status, h, body = fetch_raw(port, c)
        problems = []
        if status != c['status']:
            problems.append('status {}'.format(status))
        if c.get('type') and h.get('content-type') != c['type']:
            problems.append('type {}'.format(h.get('content-type')))
        if status != 0 and h.get('x-content-type-options') != 'nosniff':
            problems.append('no nosniff')
        if status != 0 and h.get('cache-control') != 'no-cache':
            problems.append('no no-cache')
        if c.get('contentRange') and h.get('content-range') != c['contentRange']:
            problems.append('range {}'.format(h.get('content-range')))
        if c.get('location') and h.get('location') != c['location']:
            problems.append('location {}'.format(h.get('location')))
        if 'body' in c and body != c['body']:
            problems.append('body {}'.format(body))
        if c.get('length') == 'file' and int(h.get('content-length', '0')) <= 0:
            problems.append('length {}'.format(h.get('content-length')))
        rows.append({'name': c['name'], 'status': status, 'type': h.get('content-type', ''), 'range': h.get('content-range', ''),
                     'body': body, 'ok': not problems, 'problems': problems})
    alive = fetch_raw(port, {'path': '/sample.txt'})[0] == 200
    rows.append({'name': 'still serving afterwards', 'status': 200 if alive else 0, 'type': '', 'range': '', 'body': 0,
                 'ok': alive, 'problems': [] if alive else ['server died']})
    server.shutdown()
    server.server_close()
    shutil.rmtree(base, ignore_errors=True)
    failed = [r for r in rows if not r['ok']]
    if as_json:
        print(json.dumps({'server': 'serve.py', 'rows': rows}, ensure_ascii=False))
    else:
        for r in rows:
            note = '  <- ' + ', '.join(r['problems']) if r['problems'] else ''
            print('{} {} {} {}{}'.format('ok  ' if r['ok'] else 'FAIL', r['name'].ljust(32), str(r['status']).ljust(4), r['type'], note))
        print('\nserve.py self-test: {}/{} passed'.format(len(rows) - len(failed), len(rows)))
    return 1 if failed else 0


def open_browser(url):
    try:
        opened = webbrowser.open(url)
    except Exception:
        opened = False
    if not opened:
        print("\nCouldn't open the browser by itself. Open this address in your browser:\n\n    {}\n".format(url), flush=True)


def main():
    if '--selftest' in sys.argv:
        sys.exit(selftest('--json' in sys.argv))
    server = QuietServer(('127.0.0.1', 0), make_handler(os.path.dirname(os.path.abspath(__file__))))
    url = 'http://127.0.0.1:{}/'.format(server.server_address[1])
    print('Pursuit Arena is running at {}'.format(url), flush=True)
    print('Your browser should open in a moment. Close this window to stop.', flush=True)
    if '--no-open' not in sys.argv:
        threading.Timer(0.8, open_browser, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
