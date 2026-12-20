"""Check the public archive and isolated historical UI fixtures."""
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.tags = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


class PublicEventPreviewTests(unittest.TestCase):
    def setUp(self):
        self.text = (ROOT / 'public/event-management-demo/staff.html').read_text()
        self.page = Page(self.text)

    def test_public_archive_replaces_both_fixture_pages(self):
        self.assertEqual(self.text, (ROOT / 'public/event-management-demo/mobile-v32.html').read_text())
        self.assertIn('過去のイベント', self.text)
        self.assertIn('../events/#past-events', self.text)
        self.assertNotIn('concierge.html', self.text)
        self.assertIn('href="/events/apply/"', self.text)
        self.assertIn('href="/events/apply/guide/"', self.text)
        self.assertIn('./event-history.js', self.text)
        self.assertNotIn('sample-event-', self.text)
        self.assertNotIn('id="data"', self.text)

    def test_no_private_requests_or_sensitive_identifiers(self):
        script = (ROOT / 'public/event-management-demo/event-history.js').read_text()
        self.assertNotRegex(self.text+script, r'https?://')
        for marker in ('docs.google.com', 'script.google.com', 'gmail.com',
                       'XMLHttpRequest', 'sendBeacon', 'localStorage', 'sessionStorage', 'innerHTML'):
            self.assertNotIn(marker, self.text+script)
        self.assertEqual(script.count('fetch('), 1)
        self.assertIn("new URL('../events/history.json', location.href)", script)
        self.assertIn("credentials:'omit'", script)
        for tag, attrs in self.page.tags:
            self.assertNotIn(tag, ('form', 'textarea', 'iframe'))
            if tag == 'input':
                self.assertEqual((attrs.get('type'), attrs.get('id')), ('search', 'history-search'))
                self.assertNotIn('name', attrs)
            if tag == 'script':
                self.assertEqual(attrs.get('src').split('?')[0], './event-history.js')
        csp = next(a['content'] for t, a in self.page.tags if a.get('http-equiv') == 'Content-Security-Policy')
        self.assertIn("connect-src 'self'", csp)
        self.assertIn("form-action 'none'", csp)

    def test_history_uses_only_ended_public_records(self):
        import subprocess
        subprocess.run(["node", ".github/scripts/test_event_history.mjs"], cwd=ROOT, check=True)

    def test_demo_boundary_is_prominent(self):
        for filename in ('application.html',):
            html = (ROOT / '.github/fixtures/retired-events' / filename).read_text()
            notice = re.search(r'<div class="demo-notice">(.*?)</div>', html, re.S)[1]
            self.assertIn('<b>デモ版</b>', notice)
            self.assertIn('入力内容は送信されません', notice)
            self.assertIn('Googleスプレッドシートには保存されません', notice)
            self.assertIn('デモ版：入力内容は送信されません', html)
        script = (ROOT / '.github/fixtures/retired-events/application.js').read_text()
        self.assertIn('event.preventDefault()', script)
        for forbidden in ('fetch(', 'XMLHttpRequest', 'sendBeacon', 'localStorage'):
            self.assertNotIn(forbidden, script)

    def test_six_workflow_names_and_stable_mapping(self):
        names = ['事前申し込み', '詳細すり合わせ', '承認', '開催準備', '当日', '結果報告']
        for filename in ('index.html', 'application.html'):
            html = (ROOT / '.github/fixtures/retired-events' / filename).read_text()
            steps = re.search(r'<ol class="steps">(.*?)</ol>', html, re.S)[1]
            self.assertEqual(re.findall(r'<span>(.*?)</span>', steps), names)
            self.assertEqual(re.findall(r'<b>(.*?)</b>', steps), ['01', '02', '03', '04', '05', '06'])
            if filename == 'application.html':
                self.assertIn('現行事前審査フォームの確認事項', html)
    def test_archived_applicant_ui(self):
        import subprocess
        for filename, script in [('index.html', 'applicant.js'), ('resume.html', 'resume.js')]:
            html = (ROOT / '.github/fixtures/retired-events' / filename).read_text()
            self.assertIn('デモ版', html)
            self.assertNotIn('script.google.com', html)
            self.assertNotIn('google.script', html)
            self.assertNotIn('<iframe', html)
            self.assertIn('script-src \'self\'', html)
            self.assertIn('form-action \'none\'', html)
            self.assertIn('./' + script, html)
        subprocess.run(['node', str(ROOT / '.github/scripts/test_github_applicant.mjs')], check=True)

    def test_archived_management_ui(self):
        import base64
        import hashlib
        html = (ROOT / '.github/fixtures/retired-events/concierge.html').read_text()
        tags = Page(html).tags
        self.assertIn('デモ版', html)
        self.assertIn('staff-login-form', html)
        self.assertIn('staff-app-body', html)
        self.assertIn('id="staff-catalog-open"', html)
        self.assertIn('credentials: \'omit\'', html)
        self.assertIn('/api/github/staff/', html)
        self.assertIn('request: { action: \'bootstrap\' }', html)
        for marker in ['script.google.com', 'google.script', 'localStorage', 'sessionStorage', 'nonce=', '__CSP_NONCE__', 'docs.google.com', 'GF_events']:
            self.assertNotIn(marker, html)
        self.assertNotRegex(html, r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
        self.assertFalse(any(t in ['iframe', 'base'] for t, _ in tags))
        csp = next(a['content'] for t,a in tags if a.get('http-equiv') == 'Content-Security-Policy')
        self.assertNotIn("script-src 'unsafe-inline'", csp)
        self.assertIn("default-src 'none'", csp)
        self.assertIn("form-action 'none'", csp)
        for script in re.findall(r'<script(?:\s[^>]*)?>([\s\S]*?)</script>', html):
            digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
            self.assertIn("'sha256-"+digest+"'", csp)
        config = re.search(r'<script[^>]*id="config"[^>]*>(.*?)</script>',html,re.S)[1]
        self.assertEqual(json.loads(config), {'mode':'shared-login'})

    def test_archived_management_scripts_parse(self):
        import subprocess
        html = (ROOT / '.github/fixtures/retired-events/concierge.html').read_text()
        scripts = [body for attrs, body in re.findall(r'<script([^>]*)>([\s\S]*?)</script>', html) if 'application/json' not in attrs]
        subprocess.run(['node', '--input-type=module', '-e', "import vm from 'node:vm'; import fs from 'node:fs'; for (const code of JSON.parse(fs.readFileSync(0,'utf8'))) new vm.Script(code);"], input=json.dumps(scripts), text=True, check=True)

    def test_official_homepage_no_longer_links_to_archived_pages(self):
        homepage = (ROOT / 'app/page.tsx').read_text()
        self.assertNotIn('/event-management-demo/concierge.html', homepage)
        self.assertRegex(homepage, r'en: "HOST AN EVENT"[^\n]*href: "/events/apply/"')
        self.assertIn('<Link href="/events/apply/">イベントの開催を申し込む', homepage)
        self.assertNotIn('イベントを申し込む／デモ版', homepage)
        self.assertNotIn('/event-management-demo/staff.html', homepage)
        self.assertNotIn('/event-management-demo/application.html', homepage)
        for name in ('index.html', 'application.html', 'application.js', 'styles.css'):
            self.assertTrue((ROOT / '.github/fixtures/retired-events' / name).is_file())


if __name__ == '__main__':
    unittest.main()

