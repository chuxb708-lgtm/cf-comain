"""
CF 域名管理 - 本地服务器
- 单实例：重复打开只会唤起浏览器，不会多起进程
- 自动退出：前端心跳断开后自动关闭服务器
"""

import os
import sys
import json
import ssl
import socket
import time
import threading
import webbrowser
import urllib.request
import urllib.error
from http.server import HTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse

PORT = 18020
CF_API = "https://api.cloudflare.com/client/v4"
ssl_ctx = ssl.create_default_context()

last_heartbeat = time.time()
HEARTBEAT_TIMEOUT = 15  # 前端每 5s 心跳一次，15s 没收到就认为页面关了


def get_data_dir():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def get_web_dir():
    if getattr(sys, 'frozen', False):
        return os.path.join(sys._MEIPASS, 'web_dist')
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web', 'dist')


def _read_json(name):
    p = os.path.join(get_data_dir(), name)
    if not os.path.isfile(p):
        return None
    with open(p, 'r', encoding='utf-8') as f:
        return json.load(f)


def _write_json(name, data):
    p = os.path.join(get_data_dir(), name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(1)
        return s.connect_ex(('127.0.0.1', port)) == 0


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=get_web_dir(), **kwargs)

    def do_GET(self):
        global last_heartbeat

        if self.path.startswith('/cf-api/'):
            self._proxy('GET')
        elif self.path == '/local-api/config':
            self._json_response(_read_json('cf-config.json') or {})
        elif self.path == '/local-api/history':
            self._json_response(_read_json('cf-history.json') or [])
        elif self.path == '/local-api/heartbeat':
            last_heartbeat = time.time()
            self._json_response({'ok': True, 'ts': last_heartbeat})
        else:
            parsed = urlparse(self.path)
            file_path = os.path.join(get_web_dir(), parsed.path.lstrip('/'))
            if not os.path.isfile(file_path) and not parsed.path.startswith('/assets/'):
                self.path = '/index.html'
            super().do_GET()

    def do_POST(self):
        if self.path.startswith('/cf-api/'):
            self._proxy('POST')
        elif self.path == '/local-api/config':
            data = self._read_body_json()
            _write_json('cf-config.json', data)
            self._json_response({'ok': True})
        elif self.path == '/local-api/history':
            data = self._read_body_json()
            _write_json('cf-history.json', data)
            self._json_response({'ok': True})
        elif self.path == '/local-api/shutdown':
            self._json_response({'ok': True, 'msg': 'shutting down'})
            threading.Thread(target=self._delayed_shutdown, daemon=True).start()
        else:
            self.send_error(404)

    def _delayed_shutdown(self):
        time.sleep(0.5)
        os._exit(0)

    def _read_body_json(self):
        length = int(self.headers.get('Content-Length', 0))
        return json.loads(self.rfile.read(length)) if length else {}

    def _json_response(self, data, code=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', len(body))
        self.end_headers()
        self.wfile.write(body)

    def do_PUT(self):
        if self.path.startswith('/cf-api/'):
            self._proxy('PUT')
        else:
            self.send_error(404)

    def do_DELETE(self):
        if self.path.startswith('/cf-api/'):
            self._proxy('DELETE')
        else:
            self.send_error(404)

    def do_PATCH(self):
        if self.path.startswith('/cf-api/'):
            self._proxy('PATCH')
        else:
            self.send_error(404)

    def _proxy(self, method):
        cf_path = self.path.replace('/cf-api/', '/', 1)
        url = CF_API + cf_path

        headers = {}
        for key in ('X-Auth-Email', 'X-Auth-Key', 'Content-Type'):
            val = self.headers.get(key)
            if val:
                headers[key] = val
        if 'Content-Type' not in headers:
            headers['Content-Type'] = 'application/json'

        body = None
        content_len = self.headers.get('Content-Length')
        if content_len:
            body = self.rfile.read(int(content_len))

        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, context=ssl_ctx, timeout=30) as resp:
                data = resp.read()
                self.send_response(resp.status)
                self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json'))
                self.send_header('Content-Length', len(data))
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as e:
            data = e.read()
            self.send_response(e.code)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', len(data))
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(data)
        except Exception as e:
            err = json.dumps({"success": False, "errors": [{"message": str(e)}]}).encode()
            self.send_response(502)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', len(err))
            self.end_headers()
            self.wfile.write(err)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'X-Auth-Email, X-Auth-Key, Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()

    def log_message(self, format, *args):
        pass


def heartbeat_watchdog(server):
    """后台线程：如果超过 HEARTBEAT_TIMEOUT 秒没收到前端心跳，自动退出。"""
    global last_heartbeat
    time.sleep(20)  # 启动后给 20 秒宽限期等浏览器加载
    while True:
        time.sleep(5)
        if time.time() - last_heartbeat > HEARTBEAT_TIMEOUT:
            os._exit(0)


def main():
    url = f'http://127.0.0.1:{PORT}'

    # 单实例检测：如果端口已在用，说明已有实例在跑，直接开浏览器然后立刻退出
    if is_port_in_use(PORT):
        webbrowser.open(url)
        os._exit(0)

    try:
        server = HTTPServer(('127.0.0.1', PORT), Handler)
    except OSError:
        webbrowser.open(url)
        os._exit(0)

    # 启动心跳看门狗（关闭网页 -> 自动退出进程）
    threading.Thread(target=heartbeat_watchdog, args=(server,), daemon=True).start()

    threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        os._exit(0)


if __name__ == '__main__':
    main()
