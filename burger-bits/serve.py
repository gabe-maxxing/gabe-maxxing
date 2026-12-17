#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Burger Bits read-only local viewer. Run python3 serve.py or python serve.py.

Open http://127.0.0.1:8080/library and press Ctrl-C to stop the server.
To update recipes, review and replace recipes.json manually, then restart.
No credentials, remote connections, package installation or background sync.
"""
from __future__ import print_function

import json
import os
import re
try:
    from http.server import BaseHTTPRequestHandler
    from socketserver import TCPServer
except ImportError:  # Python 2.7
    from BaseHTTPServer import BaseHTTPRequestHandler
    from SocketServer import TCPServer

ROOT = os.path.dirname(os.path.realpath(__file__))
ADDRESS = ('127.0.0.1', 8080)
HOST = '%s:%d' % ADDRESS
CSP = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
       "img-src data: blob:; connect-src 'none'; base-uri 'none'; "
       "form-action 'none'; frame-ancestors 'none'")
HTML = 'text/html; charset=utf-8'


def unique_keys(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError('Duplicate recipe field')
    return dict(pairs)


def validate(raw):
    rows = json.loads(raw.decode('utf-8'), object_pairs_hook=unique_keys)
    if not isinstance(rows, list) or not 1 <= len(rows) <= 128:
        raise ValueError('Expected a list of 1 to 128 recipes')
    seen = set()
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'id', 'name'}:
            raise ValueError('Each recipe requires exactly id and name')
        code, name = row['id'], row['name']
        if (not isinstance(code, type(u'')) or
                not re.match(r'^0x[1-3]?[0-9A-F]{4}\Z', code) or code in seen):
            raise ValueError('Expected a unique canonical 18-bit hex ID')
        if (not isinstance(name, type(u'')) or not 1 <= len(name) <= 40 or
                name.strip() != name or not name[0].isalnum() or
                not all(c.isalnum() or c in ' -' for c in name)):
            raise ValueError('Use 1 to 40 letters, numbers, spaces or hyphens')
        seen.add(code)
    return rows


LANGUAGES = ('en', 'fr', 'nl', 'zh', 'ar', 'ru')
TEXT = {
    'en': (u'Recipe library', u'Burger builder', u'Screen mode', u'Local'),
    'fr': (u'Bibliothèque de recettes', u'Composer un burger', u'Mode écran', u'Local'),
    'nl': (u'Recepten', u'Bouw je burger', u'Schermmodus', u'Lokaal'),
    'zh': (u'配方库', u'制作汉堡', u'大屏模式', u'本地'),
    'ar': (u'مكتبة الوصفات', u'صمّم برغرك', u'وضع العرض', u'محلي'),
    'ru': (u'Книга рецептов', u'Собрать бургер', u'Режим экрана', u'Локально')
}


def library(rows, lang='en'):
    title, builder, screen, local = TEXT[lang]
    query = u'?lang=' + lang
    direction = u'rtl' if lang == 'ar' else u'ltr'
    menu = u' '.join(u'<a href="/library?lang={0}" lang="{0}">{1}</a>'.format(code, name)
                     for code, name in zip(LANGUAGES, ('EN', 'FR', 'NL', u'中文', u'العربية', u'Русский')))
    # Both interpolated fields have a strict text-only alphabet.
    items = u''.join(
        u'<a href="/index.html{query}#{id}"><code dir="ltr">{id}</code><b dir="auto">{name}</b>'
        u'<span dir="ltr">{n:018b}</span><i aria-hidden="true">&#8599;</i></a>'.format(
            query=query, id=row['id'], name=row['name'], n=int(row['id'], 16))
        for row in rows)
    return (u"""<!doctype html>
<html lang='""" + lang + u"""' dir='""" + direction + u"""'><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>""" + title + u""" · Burger Bits</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#fff2d6;color:#281915;font:16px Arial,sans-serif}
header{background:#c92221;color:#fff2d6;font:italic bold 32px Georgia,serif;padding:18px 5%}
main{width:90%;max-width:780px;margin:6vh auto}small,code,span{font:bold 14px Menlo,monospace}
h1{font-size:48px;font-size:clamp(35px,8vw,72px);line-height:1;letter-spacing:-.06em;margin:15px 0 30px}
a{color:inherit;text-decoration:none}nav a{display:flex;align-items:center;padding:20px 10px;border-top:2px solid}
nav a:hover,nav a:focus,footer a:hover{background:#ffcd39}code{color:#b12019;width:22%;font-size:17px}
b{font-size:20px;overflow-wrap:anywhere;flex:1;padding-right:10px}i{font:24px Arial;margin-left:12px}
footer{padding-top:24px;border-top:2px solid}footer a{display:inline-block;font-weight:bold;
border:2px solid;padding:12px 16px;margin:0 12px 10px 0;border-radius:6px}
@media(max-width:620px){span{display:none}code{width:34%}b{font-size:17px}}
[dir=rtl] h1{letter-spacing:normal;line-height:1.35}
aside{margin-bottom:25px}aside a{display:inline-block;margin:0 12px 0 0;padding:7px 0;text-decoration:underline}
</style>
<header>Burger Bits</header><main><aside dir="ltr">""" + menu + u"""</aside><small>""" + local + u""" · <bdi dir="ltr">18 BITS</bdi></small>
<h1>""" + title + u"""</h1><nav>""" + items + u"""</nav>
<footer><a href="/index.html""" + query + u"""">""" + builder + u"""</a><a href="/screen.html""" + query + u"""">""" + screen + u"""</a></footer>
</main></html>""").encode('utf-8')


def read_asset(filename, limit):
    path = os.path.join(ROOT, filename)
    if os.path.islink(path) or not os.path.isfile(path):
        raise ValueError('Expected a local regular file: ' + filename)
    with open(path, 'rb') as f:
        data = f.read(limit + 1)
    if len(data) > limit:
        raise ValueError('File too large: ' + filename)
    return data


def load_pages():
    rows = validate(read_asset('recipes.json', 65536))
    index = read_asset('index.html', 2097152)
    pages = {
        '/': (HTML, index),
        '/index.html': (HTML, index),
        '/screen.html': (HTML, read_asset('screen.html', 2097152)),
        '/atlas.html': (HTML, read_asset('atlas.html', 2097152)),
        '/genghis.html': (HTML, read_asset('genghis.html', 2097152)),
        '/library': (HTML, library(rows)),
        '/recipes.json': ('application/json; charset=utf-8',
                          json.dumps(rows, ensure_ascii=True).encode('ascii')),
    }

    for tag in LANGUAGES:
        pages['/library?lang=' + tag] = (HTML, library(rows, tag))
        pages['/index.html?lang=' + tag] = pages['/index.html']
        pages['/?lang=' + tag] = pages['/index.html']
        for name in ('/atlas.html', '/genghis.html'):
            pages[name + '?lang=' + tag] = pages[name]
        pages['/screen.html?lang=' + tag] = pages['/screen.html']
    return pages


class Viewer(BaseHTTPRequestHandler):
    timeout = 5

    def log_message(self, *args):
        pass

    def do_GET(self):
        if hasattr(self.headers, 'get_all'):
            hosts = self.headers.get_all('Host')
        else:
            hosts = self.headers.getheaders('Host')
        # Match the raw target too. Do not normalize //, dot segments or escapes.
        if hosts != [HOST]:
            self.send_error(400)
            return
        if self.path not in self.server.pages or self.requestline.split()[1] != self.path:
            self.send_error(404)
            return
        mime, body = self.server.pages[self.path]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command == 'GET':
            self.wfile.write(body)

    do_HEAD = do_GET


def main():
    pages = load_pages()
    server = TCPServer(ADDRESS, Viewer)
    server.pages = pages
    print('http://%s/library  ·  Ctrl-C to stop' % HOST)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
