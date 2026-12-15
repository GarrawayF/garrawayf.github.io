"""Merge only public event cards into the existing GitHub Pages export."""
import datetime as dt
import json
import re
import sys
import tempfile
import unicodedata as ud
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = "https://garraway-event-review-oct03.delpiero.chatgpt.site"
SOURCE = ORIGIN + "/api/public/events"
JST = dt.timezone(dt.timedelta(hours=9))
UID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
TIMESTAMP = re.compile(r"20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00")
FIELDS = {"id", "date", "title", "organizer", "venue", "start_time", "end_time",
          "description", "url", "detail_url", "image_url", "status", "registration", "fee", "facebook_url"}
CONTACT = re.compile(r"[\w.+%-]+@[\w.-]+\.[a-zA-Z]{2,}|(?:0\d{1,4}|\+81)[-‐ー\s]?\d{1,4}[-‐ー\s]?\d{3,4}")
SENSITIVE_KEYS = re.compile(r"token|password|signature|credential|secret|auth|access.?key", re.I)
VENUE = "Garraway F（天神CLASS 3F）"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch_public():
    req = Request(SOURCE, headers={"Accept": "application/json", "Cache-Control": "no-cache"})
    with build_opener(NoRedirect).open(req, timeout=12) as r:
        if r.status != 200 or r.headers.get_content_type() != "application/json":
            raise ValueError("Event feed unavailable")
        raw = r.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("Event feed over size limit")
    return json.loads(raw)


def text(value, maximum, required=False):
    if not isinstance(value, str) or len(value) > maximum or (required and not value.strip()):
        raise ValueError("Bad card text")
    value = value.strip()
    if any(ud.category(c) == "Cc" and c not in "\n\r\t" for c in value) or CONTACT.search(ud.normalize("NFKC", value)):
        raise ValueError("Public card contains contact or control characters")
    return value


def url(value):
    if not isinstance(value, str) or len(value) > 2048 or any(c.isspace() or c == "\\" for c in value):
        raise ValueError("Bad public link")
    u = urlsplit(value)
    if u.scheme != "https" or not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+", u.hostname or ""):
        raise ValueError("Invalid link protocol or hostname")
    if u.username or u.password or u.port is not None or any(SENSITIVE_KEYS.search(k) for k, _ in parse_qsl(u.query)):
        raise ValueError("Non-public link")
    if u.hostname.endswith((".local", ".internal", ".lan", ".invalid", ".test")):
        raise ValueError("Non-public hostname")
    return value


def project(row):
    if not isinstance(row, dict) or row.keys() - FIELDS or not all(isinstance(v, str) for v in row.values()):
        raise ValueError("Unexpected public feed fields")
    public_id = row.get("id", "")
    if not UID.fullmatch(public_id) or row.get("venue") != VENUE:
        raise ValueError("Unexpected public card ID or venue")
    start, end = (row.get(k, "") for k in ("start_time", "end_time"))
    if not all(TIMESTAMP.fullmatch(s) for s in (start, end)):
        raise ValueError("Expected JST event timestamps")
    if dt.datetime.fromisoformat(start) >= dt.datetime.fromisoformat(end) or start[:10] != row.get("date"):
        raise ValueError("Inconsistent event time")
    state = row.get("status", "")
    if state not in ("", "cancelled", "postponed") or row.get("fee", "") not in ("", "free", "paid") or row.get("registration", "") not in ("", "required", "walk-in", "closed"):
        raise ValueError("Unknown public event status")
    if row.get("detail_url") != ORIGIN + "/events/" + public_id:
        raise ValueError("Unexpected public detail link")
    for field in ("url", "image_url", "facebook_url"):
        if row.get(field):
            url(row[field])
    title = text(row.get("title"), 180, True)
    desc = text(row.get("description"), 1600, True)
    flags = []
    if state == "postponed":
        title = "【延期】" + title
        flags.append("当初日程での開催はありません。新しい開催日時は改めてご案内します。")
    if not state:
        flags += {"": [], "required": ["要申込"], "walk-in": ["申込不要"], "closed": ["受付終了"]}[row.get("registration", "")]
    flags += {"": [], "free": ["参加無料"], "paid": ["有料"]}[row.get("fee", "")]
    result = {"id": "app-event-" + public_id, "date": start[:10], "title": title, "start_time": start,
              "end_time": end, "venue": VENUE, "organizer": text(row.get("organizer", ""), 180),
              "description": (" ／ ".join(flags) + "\n" if flags else "") + desc}
    if state:
        # Legacy official bundle has a single cancelled marker for the old time slot.
        result["status"] = "cancelled"
    else:
        result["url"] = row["detail_url"]
    return result


def key(card):
    raw = card.get("start_time")
    if not raw:
        return None
    try:
        moment = dt.datetime.fromisoformat(raw)
    except ValueError:
        return None
    if moment.tzinfo is None:
        return None
    title = " ".join(ud.normalize("NFKC", card["title"]).split()).casefold()
    return (moment.astimezone(JST), title)


def match_keys(card):
    # A Facebook event identifier survives title/date corrections. Never collapse
    # unrelated dates just because the registration site or home page is shared.
    keys = set()
    start = key(card)
    if start:
        keys.add(("start", *start))
    for field in ("url", "facebook_url", "detail_url"):
        link = card.get(field)
        if not link:
            continue
        parsed = urlsplit(link)
        host, path = parsed.hostname, parsed.path.rstrip("/")
        if host in {"www.facebook.com", "facebook.com", "m.facebook.com", "web.facebook.com"} and re.fullmatch(r"/events/[0-9]+", path):
            keys.add(("facebook", path))
        elif start and host and path and path != "/" and parsed.scheme == "https":
            keys.add(("link", start[0], host, path, parsed.query))
    return keys


def merge(base, public, now):
    if not isinstance(public, dict) or public.keys() != {"notices", "events"} or public["notices"] != [] or not isinstance(public["events"], list) or len(public["events"]) >= 250:
        raise ValueError("Feed unknown or potentially truncated")
    projected = [project(row) for row in public["events"]]
    ids = {card["id"] for card in projected}
    if len(ids) != len(projected):
        raise ValueError("Duplicate app event IDs")
    existing = [card for card in base["events"] if not card["id"].startswith("app-event-")]
    keys = set()
    cards = []
    for row, card in zip(public["events"], projected):
        aliases = match_keys(row)
        if not keys.intersection(aliases):
            cards.append(card)
        keys.update(aliases)
    duplicates = ids & {row["id"] for row in base["notices"]}
    if duplicates:
        raise ValueError("Feed collides with a public notice")
    revision = int(now.astimezone(dt.timezone.utc).strftime("%Y%m%d%H%M%S"))
    if revision <= base.get("revision", 0):
        raise ValueError("Build clock is not newer than base catalogue")
    return {**base, "revision": revision,
            "events": [c for c in existing if not keys.intersection(match_keys(c))] + cards}


def main(filename):
    path = Path(filename)
    base = json.loads(path.read_text())
    public = fetch_public()
    result = merge(base, public, dt.datetime.now(dt.timezone.utc))
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf8", dir=path.parent, delete=False) as file:
        json.dump(result, file, ensure_ascii=False, indent=2)
        file.write("\n")
    Path(file.name).replace(path)
    print(f"Public export validated: {len(public['events'])} app cards; {len(result['events'])} total")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: prepare_event_publication.py catalogue.json")
    try:
        main(sys.argv[1])
    except Exception:
        raise SystemExit("Event publication validation failed; previous deployment preserved.") from None
