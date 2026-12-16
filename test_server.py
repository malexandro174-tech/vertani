"""Запуск из этой папки: python3 -B -m unittest -v test_server.

Все сетевые соединения подменены. Настоящий ключ и доступ в интернет не нужны.
"""

import io
import json
import os
import unittest
from unittest.mock import Mock, patch

import server


HTML = """<!doctype html><html>
<head><meta property="og:title" content="Старое название"></head>
<body><header><h1>Шапка сайта</h1></header>
<article id="_tl_editor" class="tl_article_content">
<h1>Дом &amp; сад</h1><address>Автор и дата</address>
<p>Полейте <em>цветы</em> утром.</p>
<script>ignore()</script><style>h1 {color:red}</style>
<div aria-hidden="true"><p>Поделиться</p></div><nav>К списку</nav>
<figure><img src="/file/pic"><figcaption>Снимок</figcaption></figure>
<p>Затем&nbsp;проверьте почву.<br>Вечером — повторно.</p>
<aside>Реклама</aside><span hidden>Скрыто</span><footer>Конец</footer>
</article><article>Другая статья</article><footer>Редактировать</footer></body></html>"""

URL = "https://telegra.ph/Test-01-01"
TOKEN = "unused-test-credential"
CARDS = ["А" * 78] + [f"Мысль {i}" for i in range(1, 9)] + ["Я" * 170]


def model_reply(slides, reason="stop"):
    return server.encode({"choices": [{
        "message": {"content": json.dumps({"slides": slides}, ensure_ascii=False)},
        "finish_reason": reason,
    }]})


class AppTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, {"DEEPSEEK_API_KEY": ""})
        env.start()
        self.addCleanup(env.stop)
        net = patch.object(server.http.client, "HTTPSConnection")
        self.net = net.start()
        self.addCleanup(net.stop)
        self.conn = self.net.return_value

    def external(self, data, mime="application/json", status=200):
        response = self.conn.getresponse.return_value
        response.status = status
        response.getheader.return_value = mime
        response.read.return_value = data
        return response

    def request(self, path, obj=None, *, method=None, host=server.AUTHORITY,
                origin=server.ORIGIN, mime="application/json", extra="", size=None):
        """Вызов полного HTTP-обработчика на буферах, без открытия локального порта."""
        if method is None:
            method = "GET" if obj is None else "POST"
        data = obj if isinstance(obj, bytes) else server.encode(obj)
        headers = [f"{method} {path} HTTP/1.1", f"Host: {host}"]
        if origin:
            headers.append(f"Origin: {origin}")
        if obj is not None:
            headers.extend([f"Content-Type: {mime}", f"Content-Length: {len(data) if size is None else size}"])
        if extra:
            headers.append(extra)
        socket = Mock()
        socket.makefile.return_value = io.BytesIO(("\r\n".join(headers) + "\r\n\r\n").encode() + data)
        output = io.BytesIO()
        socket.sendall.side_effect = output.write
        server.Handler(socket, (server.HOST, 12345), Mock())
        headers, body = output.getvalue().split(b"\r\n\r\n", 1)
        status = int(headers.split()[1])
        self.assertNotIn(b"access-control-allow-origin", headers.lower())
        self.assertNotIn(TOKEN.encode(), output.getvalue())
        if b"text/html" in headers:
            self.assertEqual(200, status)
            return status, body
        self.assertIn(b"application/json", headers)
        body = json.loads(body)
        if status != 200:
            self.assertEqual(set(body), {"error"})
            self.assertRegex(body["error"], "[А-Яа-яЁё]")
        return status, body

    def test_bind_loopback(self):
        with patch.object(server, "ThreadingHTTPServer") as bind, patch("builtins.print"):
            server.main()
            bind.assert_called_once_with(("127.0.0.1", 8765), server.Handler)

    def test_only_index_and_status(self):
        with patch.object(server, "INDEX") as page:
            page.read_bytes.return_value = b"<html>OK</html>"
            for route in ["/", "/index.html"]:
                self.assertEqual(self.request(route, origin=None), (200, b"<html>OK</html>"))
        for route in ["/server.py", "/.env", "/../server.py", "/api/rewrite", "/api/import", "/extra"]:
            self.assertEqual(self.request(route)[0], 404)
        self.assertEqual(self.request("/api/status", origin=None), (200, {"ai": False}))
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        self.assertEqual(self.request("/api/status"), (200, {"ai": True}))
        self.net.assert_not_called()

    def test_external_sites_and_duplicate_headers_rejected(self):
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        for kwargs in [
            {"host": "test.invalid:8765"}, {"host": "localhost:8765"}, {"origin": None},
            {"origin": "null"}, {"origin": "http://127.0.0.1:8764"}, {"origin": "https://test.invalid"},
            {"extra": "Host: 127.0.0.1:8765"}, {"extra": "Origin: http://127.0.0.1:8765"},
            {"extra": "Sec-Fetch-Site: cross-site"},
        ]:
            with self.subTest(**kwargs):
                self.assertEqual(self.request("/api/rewrite", {"text": "Статья"}, **kwargs)[0], 403)
        self.assertEqual(self.request("/api/status", origin="https://test.invalid")[0], 403)
        self.assertEqual(self.request("/api/rewrite", method="OPTIONS")[0], 405)
        self.net.assert_not_called()

    def test_bad_bodies(self):
        for body, kwargs, expected in [
            (b"invalid", {}, 400), (b"\xff", {}, 400), (b"[]", {}, 400),
            (b"{}", {"size": server.MAX_BODY + 1}, 413), (b"{}", {"size": 40}, 400),
            (b"{}", {"extra": "Content-Length: 2"}, 400),
            (b"{}", {"extra": "Transfer-Encoding: chunked"}, 400),
            (b"{}", {"mime": "text/plain"}, 415),
            ({"text": " "}, {}, 400), ({"text": []}, {}, 400),
            ({"text": "ё" * 12001}, {}, 413),
        ]:
            with self.subTest(kwargs=kwargs, expected=expected):
                self.assertEqual(self.request("/api/rewrite", body, **kwargs)[0], expected)
        self.net.assert_not_called()

    def test_import(self):
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        self.external(HTML.encode(), "text/html; charset=utf-8")
        status, body = self.request("/api/import", {"url": URL})
        self.assertEqual(status, 200)
        self.assertEqual(body, {
            "title": "Дом & сад", "text": "Полейте цветы утром.\nЗатем проверьте почву.\nВечером — повторно.",
        })
        self.net.assert_called_once_with("telegra.ph", timeout=12)
        args, kwargs = self.conn.request.call_args
        self.assertEqual(args, ("GET", "/Test-01-01"))
        self.assertNotIn("Authorization", kwargs["headers"])
        self.assertIsNone(kwargs["body"])
        self.assertEqual(server.article_path("https://telegra.ph/Ё-01-01"), "/%D0%81-01-01")

    def test_article_metadata_fallback(self):
        html = '<meta property="og:title" content="Сад"><article><p>О розах</p></article>'
        self.external(html.encode(), "text/html")
        self.assertEqual(self.request("/api/import", {"url": URL}),
                         (200, {"title": "Сад", "text": "О розах"}))

    def test_url_filter(self):
        for url in [None, 0, {}, "", "https://telegra.ph", "https://telegra.ph/",
                    "http://telegra.ph/page", "https://localhost/page", "https://127.0.0.1/page",
                    "https://telegra.ph@other.invalid/page", "https://u:p@telegra.ph/page",
                    "https://telegra.ph:8888/page", "https://telegra.ph.other.invalid/page",
                    "https://telegra.ph/file/pic", URL + "?a=b", URL + "#here", URL + "%2fnext",
                    URL + "%0A", URL + "%ff", URL + "\nX", URL + "/../foo"]:
            with self.subTest(url=url):
                self.assertEqual(self.request("/api/import", {"url": url})[0], 400)
        self.net.assert_not_called()

    def test_redirects_and_invalid_html(self):
        for code, mime, html, expected in [
            (302, "text/html", HTML.encode(), 502), (401, "text/html", b"", 502),
            (200, "image/png", b"", 502), (200, "text/html", b"x" * (server.MAX_HTML + 1), 502),
            (200, "text/html", b"<article><h1>Title</h1><img></article>", 422),
            (200, "text/html", b"<article>" + b"x" * 12001 + b"</article>", 422),
        ]:
            with self.subTest(code=code, mime=mime):
                self.conn.reset_mock()
                self.external(html, mime, code)
                self.assertEqual(self.request("/api/import", {"url": URL})[0], expected)
                self.conn.request.assert_called_once()
                self.conn.close.assert_called_once()

    def test_missing_key(self):
        self.assertEqual(self.request("/api/rewrite", {"text": "Исходник"})[0], 503)
        self.net.assert_not_called()

    def test_rewrite(self):
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        self.external(model_reply(CARDS))
        text = "я" * 12000
        self.assertEqual(self.request("/api/rewrite", {"text": text}), (200, {"slides": CARDS}))
        self.net.assert_called_once_with("api.deepseek.com", timeout=60)
        self.conn.request.assert_called_once()
        args, kwargs = self.conn.request.call_args
        self.assertEqual(args, ("POST", "/chat/completions"))
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer " + TOKEN)
        body = json.loads(kwargs["body"])
        self.assertEqual(body["model"], "deepseek-flash")
        self.assertEqual(body["thinking"], {"type": "disabled"})
        self.assertEqual(body["response_format"], {"type": "json_object"})
        self.assertEqual(body["messages"][-1], {"role": "user", "content": text})

    def test_invalid_model_format_no_retries(self):
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        variants = [CARDS[:-1], CARDS + ["лишнее"], ["А" * 79] + CARDS[1:]]
        for last in [123, [], " ", "Z", "А" * 171, "Ключ " + TOKEN]:
            variants.append(CARDS[:-1] + [last])
        examples = [model_reply(v) for v in variants] + [model_reply(CARDS, "length"), b"error", b"{}"]
        for i, data in enumerate(examples):
            with self.subTest(i=i):
                self.conn.reset_mock()
                self.external(data)
                self.assertEqual(self.request("/api/rewrite", {"text": "Исходник"})[0], 502)
                self.conn.request.assert_called_once()

    def test_external_errors_not_echoed(self):
        os.environ["DEEPSEEK_API_KEY"] = TOKEN
        for code in [301, 401, 402, 403, 429, 500]:
            with self.subTest(code=code):
                self.external(TOKEN.encode(), status=code)
                self.assertEqual(self.request("/api/rewrite", {"text": "Исходник"})[0], 502)
        for issue, expected in [(TimeoutError(TOKEN), 504), (OSError(TOKEN), 502)]:
            self.conn.request.side_effect = issue
            self.assertEqual(self.request("/api/rewrite", {"text": "Исходник"})[0], expected)


if __name__ == "__main__":
    unittest.main()
