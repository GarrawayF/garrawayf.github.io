import copy
import datetime as dt
import unittest

from prepare_event_publication import ORIGIN, VENUE, merge


TOKEN = "12345678-1234-4234-8234-123456789abc"
NOW = dt.datetime(2026, 12, 4, 21, 0, tzinfo=dt.timezone.utc)


def entry(**change):
    return {"id": TOKEN, "date": "2027-01-01", "title": "地域の公開交流会",
            "start_time": "2027-01-01T23:30:00+09:00", "end_time": "2027-01-02T00:30:00+09:00",
            "organizer": "開催団体", "venue": VENUE, "description": "一般向けのお知らせ",
            "detail_url": ORIGIN + "/events/" + TOKEN, **change}


def pub(*rows):
    return {"notices": [], "events": list(rows)}


class Publication(unittest.TestCase):
    def setUp(self):
        self.other = {"id": "legacy", "date": "2026-12-20", "title": "既存のイベント"}
        self.base = {"revision": 2026113002, "notices": [{"id": "info"}], "events": [self.other]}

    def test_add_and_withdraw(self):
        snapshot = merge(self.base, pub(entry(fee="free", registration="walk-in")), NOW)
        self.assertEqual(snapshot["revision"], 20261204210000)
        self.assertEqual(snapshot["notices"], self.base["notices"])
        self.assertEqual(snapshot["events"][0], self.other)
        card = snapshot["events"][1]
        self.assertEqual(card["url"], entry()["detail_url"])
        self.assertIn("申込不要", card["description"])
        self.assertIn("参加無料", card["description"])
        self.assertEqual(card["id"], "app-event-" + TOKEN)
        self.assertNotIn("detail_url", card)
        after = merge(snapshot, pub(), NOW + dt.timedelta(seconds=1))
        self.assertEqual(after["events"], [self.other])

    def test_cancel_and_postpone_remove_signup(self):
        for state in ("cancelled", "postponed"):
            result = merge(self.base, pub(entry(status=state, registration="closed")), NOW)["events"][-1]
            self.assertEqual(result["status"], "cancelled")
            self.assertNotIn("url", result)
            self.assertEqual(result["title"].startswith("【延期】"), state == "postponed")

    def test_fail_closed(self):
        for row in (entry(email="private@example.org"), entry(description="090-1234-5678"),
                    entry(title="a@example.org"), entry(url="https://example.org/?token=x"),
                    entry(detail_url="https://example.org/enroll"), entry(end_time="2027-01-01T22:30:00+09:00"),
                    entry(date="2026-12-01"), entry(Status="private"), entry(registration="internal")):
            with self.subTest(keys=list(row)):
                old = copy.deepcopy(self.base)
                with self.assertRaises(ValueError):
                    merge(self.base, pub(row), NOW)
                self.assertEqual(old, self.base)

    def test_duplicate_and_truncated_feed_rejected(self):
        for payload in (pub(entry(), entry()), pub(*[entry() for _ in range(250)]), {"events": []}):
            with self.assertRaises(ValueError):
                merge(self.base, payload, NOW)

    def test_existing_public_entry_deduplicated_by_exact_time_and_title(self):
        self.base["events"].append({"id": "older", "date": "2027-01-01", "title": entry()["title"],
                                    "start_time": "2027-01-01T14:30:00Z"})
        self.assertEqual(len(merge(self.base, pub(entry()), NOW)["events"]), 2)
        self.base["events"][-1]["start_time"] = "2027-01-01T15:30:00Z"
        self.assertEqual(len(merge(self.base, pub(entry()), NOW)["events"]), 3)

    def test_reschedule_retains_public_id(self):
        a = merge(self.base, pub(entry()), NOW)["events"][-1]
        b = merge(self.base, pub(entry(date="2027-01-02", start_time="2027-01-02T23:30:00+09:00",
                                        end_time="2027-01-03T00:30:00+09:00")), NOW)["events"][-1]
        self.assertEqual(a["id"], b["id"])
        self.assertEqual(a["url"], b["url"])
        self.assertNotEqual(a["date"], b["date"])

    def test_legacy_public_link_matches_even_after_title_correction(self):
        self.base["events"].append({"id": "older", "date": "2027-01-01", "title": "旧表記",
                                    "start_time": "2027-01-01T14:30:00Z", "url": "https://www.facebook.com/events/123456789/"})
        card = entry(facebook_url="https://m.facebook.com/events/123456789/?ref=calendar")
        result = merge(self.base, pub(card), NOW)
        self.assertEqual([e["id"] for e in result["events"]], ["legacy", "app-event-" + TOKEN])
        self.assertEqual(merge(self.base, pub(), NOW)["events"], self.base["events"])
        self.base["events"][-1]["url"] = "https://events.example.org/open"
        self.assertEqual(len(merge(self.base, pub(entry(url="https://events.example.org/open/")), NOW)["events"]), 2)
        self.base["events"][-1]["start_time"] = "2027-01-01T15:30:00Z"
        self.assertEqual(len(merge(self.base, pub(entry(url="https://events.example.org/open/")), NOW)["events"]), 3)

    def test_multiple_ids_must_not_duplicate_the_same_public_slot(self):
        other = "aaaaaaaa-1234-4234-8234-123456789abc"
        duplicate = entry(id=other, detail_url=ORIGIN + "/events/" + other)
        self.assertEqual(len(merge(self.base, pub(entry(), duplicate), NOW)["events"]), 2)


if __name__ == "__main__":
    unittest.main()
