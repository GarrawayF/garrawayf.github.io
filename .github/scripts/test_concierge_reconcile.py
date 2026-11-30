import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("reconcile", Path(__file__).resolve().parents[2] / "scripts/reconcile-concierge-events.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class ReconcileTests(unittest.TestCase):
    def setUp(self):
        self.event = {"id": "fb-2295425871314919", "date": "2026-12-08", "title": "応援カイギ"}
        self.row = {"title": "応援カイギ ※通年イベント", "date": "2026年12月8日（火）19：00～21：00",
                    "status": "可", "published": "済", "private": "memo"}

    def test_allowed_normalized_hours_only(self):
        self.assertEqual(m.reconcile({"events":[self.event]}, [self.row]), (1, 1))
        self.assertEqual(self.event["start_time"], "2026-12-08T19:00:00+09:00")
        self.assertEqual(self.event["end_time"], "2026-12-08T21:00:00+09:00")
        self.assertEqual(set(self.event), {"id", "date", "title", "start_time", "end_time"})

    def test_fails_closed_on_unapproved_conflict_or_ambiguous_schedule(self):
        for rows in [[dict(self.row, published="")], [dict(self.row, status="不可")],
                     [self.row, self.row], [dict(self.row, date=self.row["date"]+" 撤収 21:00〜22:00")]]:
            self.assertEqual(m.reconcile({"events":[self.event]}, rows), (0, 0))
        self.assertNotIn("start_time", self.event)
