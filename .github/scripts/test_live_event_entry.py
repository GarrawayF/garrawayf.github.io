"""The public export must contain only official applications, history and inert moved pages."""
from pathlib import Path
from html.parser import HTMLParser
import re
import unittest

SITE = Path(__file__).resolve().parents[2]
OLD = SITE / "public/event-management-demo"
APPLY = SITE / "app/events/apply"
STAFF = "https://garraway-event-review-oct03.delpiero.chatgpt.site/staff"
GUEST_PAGES = {"index.html", "resume.html", "application.html", "catalog/applicant.html"}
STAFF_PAGES = {"concierge.html", "catalog/concierge.html"}
HISTORY = {"staff.html", "mobile-v32.html", "event-history.js", "event-history.css"}


class Tags(HTMLParser):
    def __init__(self, s):
        super().__init__()
        self.tags = []
        self.feed(s)

    def handle_starttag(self, name, attrs):
        self.tags.append((name, dict(attrs)))


class OfficialEventEntry(unittest.TestCase):
    def test_only_approved_public_files_remain(self):
        actual = {p.relative_to(OLD).as_posix() for p in OLD.rglob("*") if p.is_file()}
        self.assertEqual(actual, GUEST_PAGES | STAFF_PAGES | HISTORY)
        for path in HISTORY:
            self.assertNotRegex((OLD / path).read_text(), r"concierge\.html|applicant\.js|/api/(staff|github)/")

    def test_retired_addresses_neither_collect_nor_forward_data(self):
        for path in GUEST_PAGES | STAFF_PAGES:
            with self.subTest(path=path):
                html = (OLD / path).read_text()
                tags = Tags(html).tags
                self.assertNotRegex(html, r"デモ|試験|<script|<iframe|<form|<input|<link|<base|<img|/api/|[?]|localStorage")
                for tag, attrs in tags:
                    self.assertFalse(any(k.startswith("on") or k in {"src", "ping"} for k in attrs))
                    self.assertNotEqual(attrs.get("http-equiv", "").lower(), "refresh")
                self.assertIn('name="referrer" content="no-referrer"', html)
                csp = next(a["content"] for t, a in tags if a.get("http-equiv") == "Content-Security-Policy")
                for rule in ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]:
                    self.assertIn(rule, csp)
                links = [a["href"] for t, a in tags if t == "a"]
                self.assertEqual(links, [STAFF] if path in STAFF_PAGES else ["/events/apply/", "/events/apply/guide/"])
                if path in GUEST_PAGES:
                    self.assertIn("再申請は不要", html)

    def test_live_form_and_host_instructions(self):
        page = (APPLY / "page.tsx").read_text()
        guide = (APPLY / "guide/page.tsx").read_text()
        consent = (APPLY / "application-consent.tsx").read_text()
        portal = "https://garrawayf-event-application.delpiero.chatgpt.site/"
        self.assertNotIn("docs.google.com/forms/", page)
        self.assertEqual(re.findall(r'https://garrawayf-event-application\.delpiero\.chatgpt\.site/[^"]*', page), [portal])
        self.assertIn('id="screening-form"', consent)
        self.assertIn("<ApplicationConsent applicationPortal={applicationPortal} />", page)
        self.assertIn('aria-haspopup="dialog"', consent)
        self.assertIn("showModal()", consent)
        self.assertIn('id="policy-accept"', consent)
        self.assertIn('href={applicationPortal}', consent)
        self.assertIn('id="application-resume"', page)
        self.assertNotIn("<form", consent)
        self.assertIn("window.history.pushState", consent)
        self.assertIn('addEventListener("popstate", handleBack)', consent)
        self.assertEqual(re.findall(r"window\.location\.assign\(([^)]+)\)", consent), ["applicationPortal"])
        self.assertNotRegex(consent, r"fetch\(|localStorage|sessionStorage|/api/")
        self.assertEqual(consent.count("Garraway Fの考え方を理解し、理念に共感して、運営と一緒にイベントをつくることに同意します。"), 1)
        self.assertNotIn("Garraway Fの考え方を理解し、理念に共感して、運営と一緒にイベントをつくることに同意します。", page)
        self.assertIn("href={applicationPortal}", page)
        self.assertIn("旧フォームで提出済みの方は再申請不要", page)
        self.assertIn("受付番号", page)
        self.assertIn("迷惑メール", page)
        self.assertNotIn('href="/events/apply/guide/"', page)
        self.assertIn('canonical: "https://garrawayf.com/events/apply/"', page)
        for s in (page, guide):
            self.assertNotRegex(s, r"デモ|試験|練習|event-management-demo|/api/github/")
        for text in ("申請・希望日程", "審査・日程調整", "同意書確認", "開催確定", "運営責任者（女将）の開催決裁後", "正式な確定案内", "準備開始・催事開始・催事終了・完全撤収", "第2希望", "開催確定だけでは掲載されません", "許諾と原稿", "完全撤収後", "終了報告書", "通常とは別の特別承認", "SNS告知はHPとは別"):
            self.assertIn(text, page)
        for step in ("希望日程を伝えて申し込む", "審査・日程を調整する", "同意書を確認して同意する", "開催確定の連絡を確認する", "準備・開催する", "終了報告を出す"):
            self.assertEqual(page.count("<h3>" + step + "</h3>"), 1)
        self.assertEqual(page.count('className={styles.number}'), 6)
        details = page.split("<ol className={styles.steps}", 1)[1]
        self.assertLess(details.index("第1希望・必要に応じて第2希望"), details.index("審査・日程調整"))
        self.assertIn("希望日時はまだ確定ではありません", page)
        self.assertIn('httpEquiv="refresh"', guide)
        self.assertIn('withBasePath("/events/apply/")', guide)
        self.assertIn('href="/events/apply/"', guide)
        self.assertIn('canonical: "https://garrawayf.com/events/apply/"', guide)
        self.assertIn('index: false', guide)
        self.assertNotIn("最終同意", guide)
