#!/usr/bin/env python3
"""Read-only checks for the Instagram schedule, acquisition, and Pages publication."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
import json
import os
import re
import shutil
import socket
import subprocess
import time


GITHUB = "https://api.github.com/repos"
PRODUCER = "MDL20241119/GarrawayFapp.github.io"
PAGES_REPO = "GarrawayF/garrawayf.github.io"
PAGES_FEED = "https://garrawayf.github.io/instagram-feed"
ENDPOINTS = {
    "producer_runs": f"{GITHUB}/{PRODUCER}/actions/workflows/instagram-feed.yml/runs?event=schedule&per_page=5",
    "producer_status": f"https://raw.githubusercontent.com/{PRODUCER}/main/data/instagram-sync-status.json",
    "pages_runs": f"{GITHUB}/{PAGES_REPO}/actions/workflows/deploy-pages.yml/runs?per_page=5",
    "pages_status": f"{PAGES_FEED}/status.json",
    "pages_feed": f"{PAGES_FEED}/feed.json",
    "official_home": "https://garrawayf.com/",
    "official_status": "https://garrawayf.com/instagram-feed/status.json",
    "official_feed": "https://garrawayf.com/instagram-feed/feed.json",
}
MAX_BODY = 1024 * 1024
SCHEDULE_LIMIT = timedelta(hours=12)
SCHEDULE_WARNING = timedelta(hours=2)
ACQUISITION_LIMIT = timedelta(hours=12)
PUBLICATION_GRACE = timedelta(hours=8)
NEW_POST_GRACE = timedelta(minutes=45)
CDN_GRACE = timedelta(minutes=15)
CLOCK_TOLERANCE = timedelta(minutes=5)
JST = timezone(timedelta(hours=9), "JST")
SHA256_VALUE = re.compile(r"[a-f0-9]{64}\Z")
REVISION_VALUE = re.compile(r"[a-f0-9]{40}\Z")
PAGES_STATES = {"unavailable", "fresh", "stale", "expired", "suppressed"}
NOT_STARTED = {"queued", "requested", "pending", "waiting"}
ERROR_CATEGORIES = {
    "authentication", "permission", "permissions", "rate_limit", "server",
    "network", "timeout", "transient", "configuration", "invalid_response",
    "invalid_image", "caption_unavailable", "empty_or_incomplete_response",
}
WEBDRIVER_ERRORS = {
    "invalid argument", "invalid session id", "javascript error", "no such window",
    "script timeout", "session not created", "timeout", "unknown command",
    "unknown error", "unsupported operation",
}


@dataclass(frozen=True)
class Response:
    code: int | None = None
    body: bytes | None = None

    def document(self):
        if self.code != 200 or self.body is None:
            return None
        try:
            value = json.loads(self.body)
        except (ValueError, RecursionError):
            return None
        return value if isinstance(value, dict) else None

    def problem(self):
        if self.code == 200:
            return "invalid JSON or oversized response"
        if self.code is None:
            return "network request failed"
        return f"HTTP {self.code}"


@dataclass(frozen=True)
class Check:
    stage: str
    outcome: str
    detail: str
    repairable: bool = False


def read_response(url):
    original_url = url
    parts = urlsplit(url)
    if parts.hostname in {"raw.githubusercontent.com", "garrawayf.github.io", "garrawayf.com"}:
        query = parse_qsl(parts.query, keep_blank_values=True)
        query.append(("_watch", str(time.time_ns())))
        url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))
    headers = {
        "Accept": "text/html" if original_url == ENDPOINTS["official_home"] else "application/json",
        "Cache-Control": "no-cache",
        "User-Agent": "garrawayf-instagram-watchdog/2",
    }
    # Only send the repository-scoped token to its own GitHub API endpoint.
    token = os.environ.get("GH_TOKEN")
    if token and original_url == ENDPOINTS["pages_runs"]:
        headers["Authorization"] = "Bearer " + token
    request = Request(url, headers=headers)
    for attempt in range(3):
        try:
            with urlopen(request, timeout=12) as response:
                body = response.read(MAX_BODY + 1)
                return Response(response.status, body if len(body) <= MAX_BODY else None)
        except HTTPError as exc:
            code = exc.code
            exc.close()
            if code != 429 and not 500 <= code < 600:
                return Response(code)
            error = Response(code)
        except (URLError, TimeoutError, OSError):
            error = Response()
        if attempt < 2:
            time.sleep(2 ** attempt)
    return error


def parse_time(value):
    if not isinstance(value, str):
        return None
    try:
        result = datetime.fromisoformat(value)
        return result.astimezone(timezone.utc) if result.tzinfo is not None else None
    except (ValueError, OverflowError):
        return None


def show_time(value):
    return value.astimezone(JST).strftime("%Y-%m-%d %H:%M:%S JST") if value else "unknown"


def matches(pattern, value):
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def run_records(response):
    payload = response.document()
    runs = payload.get("workflow_runs") if payload is not None else None
    if isinstance(runs, list) and all(isinstance(run, dict) for run in runs):
        return runs
    return None


def started_runs(runs):
    started = []
    for run in runs:
        status = run.get("status")
        start = parse_time(run.get("run_started_at")) or parse_time(run.get("created_at"))
        if start is not None and isinstance(status, str) and status not in NOT_STARTED:
            started.append((start, run))
    return sorted(started, key=lambda pair: pair[0], reverse=True)


def check_schedule(response, now):
    runs = run_records(response)
    if runs is None:
        return Check("schedule", "UNVERIFIED", f"GitHub run history unavailable ({response.problem()}); see acquisition and publication separately"), None
    scheduled = [(start, run) for start, run in started_runs(runs) if run.get("event") == "schedule"]
    if not scheduled:
        return Check("schedule", "FAIL", "no scheduled producer run started"), None
    start, latest = scheduled[0]
    if not now - SCHEDULE_LIMIT <= start <= now + CLOCK_TOLERANCE:
        return Check("schedule", "FAIL", f"last scheduled start: {show_time(start)}"), latest
    age = max(now - start, timedelta(0))
    gap = start - scheduled[1][0] if len(scheduled) > 1 else None
    detail = f"scheduled run started: {show_time(start)}; current age: {age.total_seconds() / 60:.0f} min"
    if gap is not None:
        detail += f"; previous start interval: {gap.total_seconds() / 60:.0f} min"
    if age >= SCHEDULE_WARNING or (gap is not None and gap >= SCHEDULE_WARNING):
        return Check("schedule", "WARN", detail + "; 30-minute schedule delayed"), latest
    return Check("schedule", "OK", detail), latest


def check_acquisition(response, latest_run, now):
    source = response.document()
    if source is None:
        return Check("acquisition", "FAIL", f"producer status probe: {response.problem()}"), None
    checked = parse_time(source.get("checked_at"))
    heartbeat = parse_time(source.get("job_checked_at")) or checked
    success = parse_time(source.get("last_fetch_succeeded_at"))
    if checked is None or checked > now + CLOCK_TOLERANCE:
        return Check("acquisition", "FAIL", "invalid producer check timestamp"), source
    if latest_run and latest_run.get("status") == "completed" and latest_run.get("conclusion") != "success":
        start = parse_time(latest_run.get("run_started_at")) or parse_time(latest_run.get("created_at"))
        if start and heartbeat < start - CLOCK_TOLERANCE:
            return Check("acquisition", "FAIL", "producer run failed before updating acquisition status"), source
    state = source.get("state")
    if state != "success":
        error = source.get("error")
        category = error.get("category") if isinstance(error, dict) else None
        if not isinstance(category, str) or category not in ERROR_CATEGORIES:
            category = "unknown"
        meta_code = error.get("code") if isinstance(error, dict) else None
        code_detail = f", Meta code {meta_code}" if type(meta_code) is int and 0 < meta_code < 1000000 else ""
        detail = f"producer acquisition failed ({category}{code_detail}); last success: {show_time(success)}"
        return Check("acquisition", "FAIL", detail), source
    if success is None or not now - ACQUISITION_LIMIT <= success <= now + CLOCK_TOLERANCE:
        return Check("acquisition", "FAIL", f"last successful acquisition: {show_time(success)}"), source
    return Check("acquisition", "OK", f"last successful acquisition: {show_time(success)}"), source


def pending_publication(pages_runs, ready, now, detail, grace=PUBLICATION_GRACE):
    runs = run_records(pages_runs)
    if ready is None:
        return Check("publication", "PENDING", detail)
    after_source = [run for start, run in started_runs(runs or []) if start >= ready + CLOCK_TOLERANCE]
    if after_source and after_source[0].get("status") == "completed":
        last_run = after_source[0]
        if last_run.get("conclusion") != "success":
            return Check("publication", "FAIL", "Pages run failed after the producer snapshot was ready", repairable=True)
        finished = parse_time(last_run.get("updated_at"))
        if finished and now - finished > CDN_GRACE:
            return Check("publication", "FAIL", "Pages run completed, but the public feed did not match the producer", repairable=True)
    if now - ready > grace:
        return Check("publication", "FAIL", f"{detail}; producer snapshot ready since {show_time(ready)}", repairable=True)
    return Check("publication", "PENDING", detail)


def check_publication(status_response, feed_response, pages_runs, source, now):
    expected = source.get("publication") if source else None
    source_latest = None
    if expected is not None and (
        not isinstance(expected, dict) or type(expected.get("schema_version")) is not int
        or expected["schema_version"] != 1
        or not matches(SHA256_VALUE, expected.get("feed_sha256"))
    ):
        return Check("publication", "FAIL", "invalid producer publication metadata")
    if expected:
        source_latest = parse_time(expected.get("latest_post_at"))
        if source_latest is None:
            return Check("publication", "FAIL", "invalid producer latest post timestamp")
    source_success = parse_time(source.get("last_fetch_succeeded_at")) if source else None
    source_changed = parse_time(source.get("content_updated_at")) if source else None
    public = status_response.document()
    if public is None:
        if status_response.code == 404:
            if feed_response.code == 200:
                return Check("publication", "FAIL", "Pages feed is accessible without its status metadata")
            if expected is None:
                return Check("publication", "PENDING", "waiting for the first verified producer snapshot")
            return pending_publication(pages_runs, source_success, now, "waiting for the first Pages publication")
        return Check("publication", "FAIL", f"Pages status probe: {status_response.problem()}")
    state = public.get("state")
    published_at = parse_time(public.get("published_at"))
    if (
        public.get("schema_version") != 1 or not isinstance(state, str) or state not in PAGES_STATES
        or published_at is None or published_at > now + CLOCK_TOLERANCE
    ):
        return Check("publication", "FAIL", "invalid Pages status metadata")
    if public.get("source_state") == "invalid":
        return Check("publication", "FAIL", "Pages rejected the source snapshot")

    if state in {"fresh", "stale"}:
        digest = public.get("feed_sha256")
        if not matches(SHA256_VALUE, digest) or not matches(REVISION_VALUE, public.get("source_revision")):
            return Check("publication", "FAIL", "Pages feed checksum or source revision was missing")
        if feed_response.code != 200 or feed_response.body is None:
            if feed_response.code == 404 and now - published_at <= CDN_GRACE:
                return Check("publication", "PENDING", "waiting for the Pages feed file to reach the public cache")
            return Check("publication", "FAIL", f"Pages feed file probe: {feed_response.problem()}")
        if sha256(feed_response.body).hexdigest() != digest:
            if now - published_at <= CDN_GRACE:
                return Check("publication", "PENDING", "waiting for Pages status and feed caches to converge")
            return Check("publication", "FAIL", "Pages feed bytes did not match its published checksum")
    elif feed_response.code != 404:
        if feed_response.code == 200 and now - published_at <= CDN_GRACE:
            return Check("publication", "PENDING", "waiting for the previous feed to disappear from Pages cache")
        return Check("publication", "FAIL", "Pages feed is not confirmed absent while its display is disabled")

    if state == "suppressed":
        return Check("publication", "OK", "feed publication is paused and the feed file is absent")
    if expected is None:
        if state in {"fresh", "stale"}:
            return Check("publication", "PENDING", "public feed is intact; producer publication metadata is unavailable")
        return Check("publication", "PENDING", "waiting for the first verified producer snapshot")

    public_digest = public.get("source_feed_sha256")
    if public_digest != expected["feed_sha256"]:
        shown_latest = parse_time(public.get("latest_post_at"))
        newer_post = source_latest and (shown_latest is None or source_latest > shown_latest)
        if newer_post:
            # Heartbeat-only fetches must not reset the deadline for an unpublished post.
            ready = source_changed or source_success
            return pending_publication(pages_runs, ready, now, "Pages is missing the latest post", NEW_POST_GRACE)
        ready = source_changed if source_changed and source_changed > published_at else source_success
        return pending_publication(pages_runs, ready, now, "Pages is waiting for the latest producer snapshot")
    public_latest = parse_time(public.get("latest_post_at"))
    if public_latest != source_latest:
        return Check("publication", "FAIL", "Pages latest post timestamp differs from the matching producer snapshot")
    projected_change = parse_time(public.get("content_updated_at"))
    if source_changed and projected_change != source_changed:
        return Check("publication", "FAIL", "Pages content update timestamp differs from the matching producer snapshot")
    source_is_fresh = (
        source.get("state") == "success" and source_success is not None
        and now - ACQUISITION_LIMIT <= source_success <= now + CLOCK_TOLERANCE
    )
    if state == "expired":
        if source_is_fresh:
            return Check("publication", "FAIL", "Pages still hides an expired snapshot after producer acquisition recovered", repairable=True)
        return Check("publication", "OK", "expired snapshot is no longer public")
    if state == "unavailable" and source_latest:
        return pending_publication(pages_runs, source_success, now, "Pages feed is unavailable for a verified producer snapshot")
    projected_success = parse_time(public.get("last_fetch_succeeded_at"))
    if state in {"fresh", "stale"} and (projected_success is None or projected_success > now + CLOCK_TOLERANCE):
        return Check("publication", "FAIL", "invalid Pages acquisition timestamp")
    if source_is_fresh and projected_success and now - projected_success > ACQUISITION_LIMIT:
        # A new producer heartbeat must not extend the public feed's stale period forever.
        return Check("publication", "FAIL", f"Pages acquisition timestamp is over 12 hours old: {show_time(projected_success)}", repairable=True)
    if source_success and (projected_success is None or source_success - projected_success > PUBLICATION_GRACE):
        return pending_publication(pages_runs, source_success, now, "Pages acquisition timestamp is behind the producer")
    return Check("publication", "OK", f"producer checksum matches Pages; latest post: {show_time(source_latest)}")


def should_repair_publication(checks):
    stages = {check.stage: check for check in checks}
    acquisition, publication = stages.get("acquisition"), stages.get("publication")
    return bool(
        acquisition and acquisition.outcome == "OK" and publication
        and publication.outcome == "FAIL" and publication.repairable
    )


class OfficialPostCards(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.posts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "li" and "data-instagram-post" in attrs:
            self.posts.append(attrs["data-instagram-post"])


def rendered_matches(page, expected):
    if not isinstance(page, dict) or not page.get("profile") or page.get("duplicate"):
        return False
    if page.get("cards") != expected:
        return False
    if not expected:
        return page.get("mode") == "live"
    return page.get("images") == [True] * len(expected)


def mismatch_detail(page, expected):
    if page.get('mode') == 'missing-news':
        return 'news section absent'
    cards = page.get('cards')
    images = page.get('images')
    return (f"cards={len(cards) if isinstance(cards,list) else 0}/{len(expected)}, "
            f"photos={sum(x is True for x in images) if isinstance(images,list) else 0}/{len(expected)}, "
            f"links_match={cards == expected}, profile={page.get('profile') is True}, "
            f"duplicate={page.get('duplicate') is True}")


def browser_observation(page, width):
    """A complete page at the expected origin is evidence, including a missing news section."""
    if (
        not isinstance(page, dict) or page.get("width") != width
        or page.get("origin") != "https://garrawayf.com" or page.get("readyState") != "complete"
        or type(page.get("hasNews")) is not bool
    ):
        return None
    if not page["hasNews"]:
        return {"width": width, "mode": "missing-news", "cards": [], "images": [], "profile": False}
    return page


class BrowserProbeError(ValueError):
    """A diagnostic containing only a fixed error category and optional HTTP status."""


def webdriver_category(value):
    category = value.get("error") if isinstance(value, dict) else None
    return category if isinstance(category, str) and category in WEBDRIVER_ERRORS else "unrecognized WebDriver error"


def webdriver_value(request, timeout):
    try:
        with urlopen(request, timeout=timeout) as response:
            body = response.read(65537)
        if len(body) > 65536:
            raise BrowserProbeError("oversized WebDriver response")
        payload = json.loads(body)["value"]
    except HTTPError as exc:
        status = exc.code
        body = exc.read(4097)
        exc.close()
        value = None
        if len(body) <= 4096:
            try:
                document = json.loads(body)
                value = document.get("value") if isinstance(document, dict) else None
            except (ValueError, RecursionError):
                pass
        raise BrowserProbeError(f"HTTP {status} ({webdriver_category(value)})") from None
    if isinstance(payload, dict) and payload.get("error"):
        raise BrowserProbeError(webdriver_category(payload))
    return payload


def browser_failure_detail(error, operation):
    if isinstance(error, BrowserProbeError):
        category = str(error)
    elif isinstance(error, TimeoutError):
        category = "timeout"
    elif isinstance(error, URLError):
        category = "network request failed"
    elif isinstance(error, OSError):
        category = "browser communication failed"
    else:
        category = "invalid WebDriver response"
    return f"browser verification unavailable during {operation}: {category}"


def check_live_cards(pages_status, pages_feed, now):
    """Observe the public page in a fresh Chrome, without credentials."""
    stage = "official_domain"
    status = pages_status.document()
    if not status or status.get("state") not in PAGES_STATES:
        return Check(stage, "UNVERIFIED", "verified Pages status unavailable for comparison")
    active = status["state"] in {"fresh", "stale"}
    expected = []
    if active:
        checked = parse_time(status.get("last_fetch_succeeded_at"))
        if checked is None or checked > now + CLOCK_TOLERANCE:
            return Check(stage, "FAIL", "invalid Pages acquisition timestamp")
        active = now - checked < timedelta(hours=72)
    if active:
        feed = pages_feed.document()
        digest = status.get("feed_sha256")
        if feed is None or not matches(SHA256_VALUE, digest) or sha256(pages_feed.body).hexdigest() != digest:
            return Check(stage, "PENDING", "Pages status and feed could not be verified together")
        posts = feed.get("posts")
        if not isinstance(posts, list) or not 1 <= len(posts) <= 4:
            return Check(stage, "FAIL", "invalid Pages feed posts")
        for post in posts:
            if not isinstance(post, dict) or not matches(re.compile(r"[0-9]{4,25}"), post.get("id")) or not matches(
                re.compile(r"https://www\.instagram\.com/(?:p|reel|tv)/[\w-]+/?"), post.get("permalink")
            ):
                return Check(stage, "FAIL", "invalid Pages feed card")
            expected.append([post["id"], post["permalink"]])
        if len({post[0] for post in expected}) != len(expected):
            return Check(stage, "FAIL", "duplicate Pages feed cards")
    driver_bin = shutil.which("chromedriver")
    if not driver_bin and os.environ.get("CHROMEWEBDRIVER"):
        driver_bin = shutil.which(str(Path(os.environ["CHROMEWEBDRIVER"]) / "chromedriver"))
    if not driver_bin:
        return Check(stage, "UNVERIFIED", "ChromeDriver unavailable; rendered homepage not verified")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    def driver(path, method="GET", data=None, timeout=5):
        req = Request(base + path, data=None if data is None else json.dumps(data).encode(),
                      headers={"Content-Type": "application/json"}, method=method)
        return webdriver_value(req, timeout)

    session = None
    try:
        process = subprocess.Popen([driver_bin, f"--port={port}", "--allowed-ips=127.0.0.1"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError as exc:
        return Check(stage, "UNVERIFIED", browser_failure_detail(exc, "ChromeDriver startup"))
    with process as proc:
        operation = "driver readiness"
        try:
            for _ in range(24):
                if proc.poll() is not None:
                    return Check(stage, "UNVERIFIED", "ChromeDriver exited before verification")
                try:
                    if driver("/status", timeout=1).get("ready"):
                        break
                except (OSError, ValueError):
                    pass
                time.sleep(.25)
            else:
                return Check(stage, "UNVERIFIED", "ChromeDriver did not become ready")
            operation = "session creation"
            result = driver("/session", "POST", {"capabilities": {"alwaysMatch": {
                "browserName": "chrome", "pageLoadStrategy": "eager", "goog:chromeOptions": {
                    "args": ["--headless=new", "--window-size=412,890", "--disable-dev-shm-usage"]
                }
            }}}, timeout=15)
            sid = result["sessionId"]
            if not matches(re.compile(r"[a-zA-Z0-9-]+"), sid):
                return Check(stage, "UNVERIFIED", "invalid WebDriver session")
            session = "/session/" + sid
            operation = "session setup"
            driver(session + "/timeouts", "POST", {"pageLoad": 15000, "script": 5000})
            script = """
                const observed = {width: innerWidth, origin: location.origin,
                    readyState: document.readyState, hasNews: !!document.querySelector('#news')};
                if (observed.origin !== 'https://garrawayf.com' ||
                    observed.readyState !== 'complete' || !observed.hasNews) return observed;
                const dynamic = document.querySelector('#garraway-instagram-live');
                const backup = document.querySelector('#instagram');
                const shown = e => !!e && !e.hidden && !!e.getClientRects().length &&
                    getComputedStyle(e).visibility !== 'hidden';
                const news = shown(dynamic) ? dynamic : (shown(backup) ? backup : null);
                if (!dynamic && [...document.scripts].some(s => s.textContent.includes("garraway-instagram-live-heading")))
                    return {...observed, mode: "loading", cards: [], images: [], profile: false};
                const cards = news ? Array.from(news.querySelectorAll('li[data-instagram-post]')) : [];
                // Exercise lazy loading as a visitor would: scroll the first unloaded card into view.
                // Do not count the image as loaded until a later observation confirms naturalWidth.
                const images = cards.map(e => !!(shown(e) && e.querySelector('img')?.naturalWidth));
                const pending = cards.find((e, i) => !images[i] && shown(e) && e.querySelector('img'));
                if (pending) pending.scrollIntoView({block: 'center', behavior: 'instant'});
                return {...observed, mode: news === dynamic && dynamic ? 'live' : 'fallback',
                    duplicate: !!(dynamic && shown(dynamic) && shown(backup)),
                    cards: cards.map(e => [e.dataset.instagramPost, e.querySelector('a')?.href]),
                    images,
                    profile: !!news?.querySelector('a[href="https://www.instagram.com/garrawayf_lounge/"]')};
            """
            def observe(width, height):
                nonlocal operation
                operation = f"{width}px viewport setup"
                driver(session + "/goog/cdp/execute", "POST", {
                    "cmd": "Emulation.setDeviceMetricsOverride", "params": {
                        "width": width, "height": height, "deviceScaleFactor": 1, "mobile": False
                    }
                })
                driver(session + "/goog/cdp/execute", "POST", {"cmd": "Network.setCacheDisabled", "params": {"cacheDisabled": True}})
                operation = f"{width}px homepage navigation"
                driver(session + "/url", "POST", {"url": f'{ENDPOINTS["official_home"]}?ig-check={time.time_ns()}#news'}, timeout=17)
                operation = f"{width}px rendered display observation"
                latest = None
                stop = time.monotonic() + 16
                while time.monotonic() < stop:
                    page = browser_observation(driver(session + "/execute/sync", "POST", {"script": script, "args": []}), width)
                    if page is not None:
                        latest = page
                        if rendered_matches(latest, expected):
                            return latest
                    time.sleep(.5)
                return latest

            results = {}
            for label, width, height in (("mobile", 390, 844), ("desktop", 1280, 900)):
                page = observe(width, height)
                if not rendered_matches(page, expected):
                    # A second navigation protects against a slow first request.
                    second = observe(width, height)
                    if rendered_matches(second, expected):
                        page = second
                    elif second is None or page is None:
                        page = None
                    else:
                        page = second
                results[label] = page
            if any(page is None for page in results.values()):
                return Check(stage, "UNVERIFIED", "official homepage could not be observed twice at the requested widths")
            failed = [label for label, page in results.items() if not rendered_matches(page, expected)]
            if failed:
                rechecked = read_response(ENDPOINTS["pages_status"]).document()
                if not rechecked or status.get("feed_sha256") != rechecked.get("feed_sha256") or status.get("state") != rechecked.get("state"):
                    return Check(stage, "PENDING", "Pages snapshot changed or could not be rechecked during browser verification")
                labels = [label + " (" + mismatch_detail(results[label], expected) + ")"
                          for label in failed]
                return Check(stage, "FAIL", "rendered display mismatch reproduced: " + ", ".join(labels))
            detail = (f"{len(expected)} cards, photos and links verified" if expected else
                      "disabled cards absent and profile link verified")
            return Check(stage, "OK", "rendered official homepage matches Pages (mobile and desktop); " + detail)
        except (OSError, ValueError, KeyError, TypeError, RecursionError) as exc:
            return Check(stage, "UNVERIFIED", browser_failure_detail(exc, operation))
        finally:
            if session:
                try:
                    driver(session, "DELETE", timeout=2)
                except (OSError, ValueError):
                    pass
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()


def check_official_domain(home, status, feed, pages_status, now):
    stage = "official_domain"
    website = status.document()
    pages = pages_status.document()
    if website is None:
        return Check(stage, "FAIL", f"official status probe: {status.problem()}")
    if home.code != 200 or home.body is None:
        return Check(stage, "FAIL", f"official homepage probe: {home.problem()}")
    if website.get("schema_version") != 1 or website.get("state") not in PAGES_STATES:
        return Check(stage, "FAIL", "invalid official status metadata")
    cards = OfficialPostCards()
    cards.feed(home.body.decode("utf-8-sig", errors="replace"))
    cards.close()
    made = parse_time(website.get("published_at"))
    if made is None or made > now + CLOCK_TOLERANCE:
        return Check(stage, "FAIL", "invalid official publication timestamp")
    shown = website["state"] in {"fresh", "stale"}
    if shown:
        payload = feed.document()
        digest = website.get("feed_sha256")
        if payload is None or not matches(SHA256_VALUE, digest) or sha256(feed.body).hexdigest() != digest:
            return Check(stage, "FAIL", "official feed and its published checksum disagree")
        posts = payload.get("posts")
        if not isinstance(posts, list) or not 1 <= len(posts) <= 4 or any(
            not isinstance(post, dict) or not matches(re.compile(r"[0-9]{4,25}"), post.get("id")) for post in posts
        ):
            return Check(stage, "FAIL", "invalid official feed post list")
        if cards.posts != [post["id"] for post in posts] or len(set(cards.posts)) != len(posts):
            return Check(stage, "FAIL", "official homepage cards do not match the official feed")
        checked = parse_time(website.get("last_fetch_succeeded_at"))
        if checked is None or checked > now + CLOCK_TOLERANCE or now - checked >= timedelta(hours=72):
            return Check(stage, "FAIL", "expired or invalid feed is still listed on the official homepage")
    elif cards.posts or feed.code != 404:
        return Check(stage, "FAIL", "official homepage or data still expose a disabled feed")
    if pages is None:
        return Check(stage, "PENDING", "official homepage and feed agree; cannot compare the Pages publication")
    if pages.get("state") == "suppressed" and website.get("state") != "suppressed":
        return Check(stage, "FAIL", "official domain does not match the Pages publication pause")
    pages_at = parse_time(pages.get("published_at"))
    if pages_at and pages_at <= now - PUBLICATION_GRACE and (
        website.get("source_feed_sha256") != pages.get("source_feed_sha256")
        or website.get("state") != pages.get("state")
    ):
        return Check(stage, "FAIL", "official domain is behind the verified Pages snapshot")
    if website.get("source_feed_sha256") != pages.get("source_feed_sha256") or website.get("state") != pages.get("state"):
        return Check(stage, "PENDING", "waiting for the official domain to match the Pages snapshot")
    return Check(stage, "OK", "official homepage, feed and Pages snapshot agree")


def inspect(responses, now):
    schedule, latest = check_schedule(responses["producer_runs"], now)
    acquisition, source = check_acquisition(responses["producer_status"], latest, now)
    publication = check_publication(
        responses["pages_status"], responses["pages_feed"], responses["pages_runs"], source, now,
    )
    checks = (schedule, acquisition, publication)
    if all(key in responses for key in ("official_home", "official_status", "official_feed")):
        # Initial HTML is never proof of what a visitor saw. Even if the
        # browser-side bridge changes, inspect the real cards on the page.
        checks += (check_live_cards(responses["pages_status"], responses["pages_feed"], now),)
    return checks


def main():
    with ThreadPoolExecutor(max_workers=len(ENDPOINTS)) as pool:
        responses = dict(zip(ENDPOINTS, pool.map(read_response, ENDPOINTS.values())))
    checks = inspect(responses, datetime.now(timezone.utc))
    lines = [f"{check.stage}: {check.outcome} — {check.detail}" for check in checks]
    print("\n".join(lines))
    for check, line in zip(checks, lines):
        if check.outcome in {"UNVERIFIED", "WARN"} and os.environ.get("GITHUB_ACTIONS") == "true":
            print(f"::warning::{line}")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with Path(summary).open("a", encoding="utf-8") as file:
            file.write("## Instagram sync watchdog\n\n" + "\n".join(f"- {line}" for line in lines) + "\n")
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with Path(output).open("a", encoding="utf-8") as file:
            repair = should_repair_publication(checks)
            file.write(f"repair_needed={str(repair).lower()}\n")
    return int(any(check.outcome == "FAIL" for check in checks))


if __name__ == "__main__":
    raise SystemExit(main())
