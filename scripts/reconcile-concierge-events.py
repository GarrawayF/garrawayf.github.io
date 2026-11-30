"""Reconcile already-public event hours using a private narrow Sheets extract."""
import argparse
import datetime as dt
import json
import re
import unicodedata
from pathlib import Path

# Match full public date and title, not a mutable spreadsheet row number.
# A second (or first) time window is used only after manual confirmation
# of which window describes the event rather than setup/teardown.
CHECKED = {
    "fb-2295425871314919": ("応援カイギ", 0, 1),
    "2026-11-23-claude-workshop": ("Fukuoka | Claude Workshop for Beginners", 0, 1),
    "fb-1730117788092832": ("応援カイギ", 0, 1),
    "fb-1665744671937367": ("応援カイギ", 0, 2),
    "fb-2206015819943721": ("福岡県美しいまちづくり協議会【会員交流会・景観大会部会】", 0, 2),
    "fb-1707532113677012": ("AIで、本当にやるべき仕事に集中する組織へ", 1, 2),
    "fb-1397231232575059": ("AI時代になぜ人が必要なのか", 0, 2),
}

def normalize(value):
    return unicodedata.normalize("NFKC", str(value or "")).strip()

def title_key(value):
    lines = normalize(value).splitlines()
    return re.sub(r"\s*※通年イベント\s*$", "", lines[-1]).strip().casefold() if lines else ""

def schedule(value, index, count):
    value = normalize(value)
    dates = re.findall(r"(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日", value)
    if len(dates) != 1:
        return None
    windows = re.findall(r"(?<!\d)(\d{1,2}):(\d{2})\s*[~〜～−–-]\s*(\d{1,2}):(\d{2})(?!\d)", value)
    if len(windows) != count or index >= count:
        return None
    try:
        date = dt.date(*map(int, dates[0]))
        h1,m1,h2,m2 = map(int, windows[index])
        start,end = dt.time(h1,m1),dt.time(h2,m2)
    except ValueError:
        return None
    if start >= end:
        return None
    return date.isoformat(), f"{date}T{h1:02}:{m1:02}:00+09:00", f"{date}T{h2:02}:{m2:02}:00+09:00"

def reconcile(catalogue, rows):
    matched, changed = 0, 0
    for event in catalogue["events"]:
        rule = CHECKED.get(event["id"])
        if not rule or event.get("status") == "cancelled":
            continue
        alias,index,count = rule
        found = []
        for row in rows:
            if normalize(row.get("status")) != "可" or normalize(row.get("published")) != "済":
                continue
            if title_key(row.get("title")) != title_key(alias):
                continue
            result = schedule(row.get("date"), index, count)
            if result and result[0] == event["date"]:
                found.append(result)
        if len(found) != 1:
            continue
        matched += 1
        _, start, end = found[0]
        if (event.get("start_time"), event.get("end_time")) != (start,end):
            event.update(start_time=start, end_time=end)
            changed += 1
    return matched, changed

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("private_extract", type=Path)
    parser.add_argument("--catalogue", type=Path, default=Path("content/site-updates.json"))
    parser.add_argument("--revision", type=int)
    args = parser.parse_args()
    listing = json.loads(args.catalogue.read_text())
    rows = json.loads(args.private_extract.read_text())
    matched, changed = reconcile(listing, rows)
    if changed and args.revision is not None:
        if args.revision <= listing.get("revision", 0):
            raise SystemExit("Revision must be newer")
        listing["revision"] = args.revision
        args.catalogue.write_text(json.dumps(listing, ensure_ascii=False, indent=2) + "\n")
    print(f"Checked public matches: {matched}; hours updated: {changed}; wrote: {bool(changed and args.revision is not None)}")
