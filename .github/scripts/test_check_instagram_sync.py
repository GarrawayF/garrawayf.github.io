from contextlib import ExitStack
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
from itertools import count
from pathlib import Path
import json
import sys
import unittest
from unittest.mock import MagicMock, patch


SPEC = spec_from_file_location("check_instagram_sync", Path(__file__).with_name("check-instagram-sync.py"))
watchdog = module_from_spec(SPEC)
sys.modules[SPEC.name] = watchdog
SPEC.loader.exec_module(watchdog)

NOW = datetime(2026, 11, 15, 12, tzinfo=timezone.utc)
FEED = b'{"posts":[{"id":"1234"}]}\n'
SOURCE_DIGEST = "b" * 64


def stamp(*, hours=0, minutes=0):
    return (NOW + timedelta(hours=hours, minutes=minutes)).isoformat()


def response(value):
    return watchdog.Response(200, json.dumps(value).encode())


def action_run(*, event="schedule", hours=-1, status="completed", conclusion="success"):
    return {
        "event": event, "status": status, "conclusion": conclusion,
        "created_at": stamp(hours=hours), "run_started_at": stamp(hours=hours),
        "updated_at": stamp(hours=hours, minutes=5),
    }


class InstagramWatchdogTest(unittest.TestCase):
    def setUp(self):
        self.source = {
            "state": "success", "checked_at": stamp(minutes=-40),
            "last_fetch_succeeded_at": stamp(minutes=-40),
            "content_updated_at": stamp(hours=-5),
            "publication": {
                "schema_version": 1, "feed_sha256": SOURCE_DIGEST, "latest_post_at": stamp(hours=-6),
            },
        }
        self.public = {
            "schema_version": 1, "state": "fresh", "source_state": "success",
            "published_at": stamp(minutes=-30), "feed_sha256": sha256(FEED).hexdigest(),
            "source_revision": "4" * 40, "source_feed_sha256": SOURCE_DIGEST,
            "latest_post_at": stamp(hours=-6), "content_updated_at": stamp(hours=-5),
            "last_fetch_succeeded_at": stamp(minutes=-40),
        }
        self.responses = {
            "producer_runs": response({"workflow_runs": [action_run()]}),
            "pages_runs": response({"workflow_runs": [action_run(hours=-4)]}),
            "pages_feed": watchdog.Response(200, FEED),
        }

    def run_checks(self):
        self.responses.setdefault("producer_status", response(self.source))
        self.responses.setdefault("pages_status", response(self.public))
        return watchdog.inspect(self.responses, NOW)

    def run_fake_browser(self, page, navigation_error=None):
        """Exercise retry/classification with synthetic observations, without launching a browser."""
        feed = response({"posts": [{"id": "1234", "permalink": "https://www.instagram.com/p/sample/"}]})
        self.public.update(feed_sha256=sha256(feed.body).hexdigest())
        status = response(self.public)
        width = None
        navigations = []

        def command(request, timeout):
            nonlocal width
            path = watchdog.urlsplit(request.full_url).path
            if path == "/status":
                return {"ready": True}
            if path == "/session":
                return {"sessionId": "test-session"}
            if path.endswith("/goog/cdp/execute"):
                data = json.loads(request.data)
                if data["cmd"] == "Emulation.setDeviceMetricsOverride":
                    width = data["params"]["width"]
            if path.endswith("/url"):
                navigations.append(width)
                if navigation_error:
                    raise navigation_error
            if path.endswith("/execute/sync"):
                return dict(page, width=width) if page is not None else None
            return None

        process = MagicMock()
        process.__enter__.return_value = process
        process.poll.return_value = None
        socket = MagicMock()
        socket.__enter__.return_value = socket
        socket.getsockname.return_value = ("127.0.0.1", 12345)
        with ExitStack() as stack:
            for target, name, kwargs in (
                (watchdog.shutil, "which", {"return_value": "/mock/chromedriver"}),
                (watchdog.socket, "socket", {"return_value": socket}),
                (watchdog.subprocess, "Popen", {"return_value": process}),
                (watchdog, "webdriver_value", {"side_effect": command}),
                (watchdog.time, "monotonic", {"side_effect": count().__next__}),
                (watchdog.time, "sleep", {}),
                (watchdog, "read_response", {"return_value": status}),
            ):
                stack.enter_context(patch.object(target, name, **kwargs))
            result = watchdog.check_live_cards(status, feed, NOW)
        return result, navigations

    def test_match_actual_feed_bytes_and_source_projection(self):
        self.assertEqual([c.outcome for c in self.run_checks()], ["OK", "OK", "OK"])

    def test_github_history_denial_is_not_a_failed_schedule(self):
        self.responses["producer_runs"] = watchdog.Response(403)
        self.assertEqual([x.outcome for x in self.run_checks()], ["UNVERIFIED", "OK", "OK"])

    def test_new_post_delay_is_not_reset_by_successful_heartbeat(self):
        self.source["publication"].update(feed_sha256="a" * 64, latest_post_at=stamp(hours=-1))
        self.source.update(content_updated_at=stamp(minutes=-55), checked_at=stamp(minutes=-2),
                           last_fetch_succeeded_at=stamp(minutes=-2))
        self.responses["pages_runs"] = response({"workflow_runs": []})
        publication = self.run_checks()[2]
        self.assertEqual(publication.outcome, "FAIL")
        self.assertIn("missing the latest post", publication.detail)

    def test_new_post_gets_a_short_publication_window(self):
        self.source["publication"].update(feed_sha256="a" * 64, latest_post_at=stamp(minutes=-36))
        self.source.update(content_updated_at=stamp(minutes=-30))
        self.responses["pages_runs"] = response({"workflow_runs": []})
        self.assertEqual(self.run_checks()[2].outcome, "PENDING")

    def test_manual_and_queued_runs_do_not_count_as_scheduled_starts(self):
        self.responses["producer_runs"] = response({"workflow_runs": [
            action_run(event="workflow_dispatch"), action_run(status="queued", conclusion=None),
        ]})
        schedule, acquisition, publication = self.run_checks()
        self.assertEqual((schedule.outcome, acquisition.outcome, publication.outcome), ("FAIL", "OK", "OK"))

    def test_recent_success_does_not_hide_previous_schedule_delay(self):
        self.responses["producer_runs"] = response({"workflow_runs": [
            action_run(hours=-6), action_run(hours=-1),
        ]})
        schedule, acquisition, publication = self.run_checks()
        self.assertEqual((schedule.outcome, acquisition.outcome, publication.outcome), ("WARN", "OK", "OK"))
        self.assertIn("previous start interval: 300 min", schedule.detail)
        self.assertFalse(schedule.repairable)
        self.assertFalse(watchdog.should_repair_publication((schedule, acquisition, publication)))

    def test_manual_or_queued_runs_do_not_mask_schedule_gap(self):
        self.responses["producer_runs"] = response({"workflow_runs": [
            action_run(hours=0, event="workflow_dispatch"), action_run(hours=0, status="queued"),
            action_run(hours=-1), action_run(hours=-3),
        ]})
        schedule = self.run_checks()[0]
        self.assertEqual(schedule.outcome, "WARN")
        self.assertIn("previous start interval: 120 min", schedule.detail)

    def test_two_hour_schedule_age_is_a_warning_not_an_outage(self):
        self.responses["producer_runs"] = response({"workflow_runs": [action_run(hours=-2)]})
        schedule = self.run_checks()[0]
        self.assertEqual(schedule.outcome, "WARN")
        self.assertIn("current age: 120 min", schedule.detail)

    def test_normal_schedule_interval_stays_ok(self):
        self.responses["producer_runs"] = response({"workflow_runs": [
            action_run(hours=-1), action_run(hours=-2),
        ]})
        schedule = self.run_checks()[0]
        self.assertEqual(schedule.outcome, "OK")
        self.assertIn("previous start interval: 60 min", schedule.detail)

    def test_missed_schedule_and_authentication_are_independent(self):
        self.responses["producer_runs"] = response({"workflow_runs": [action_run(hours=-13)]})
        self.responses["pages_status"] = self.responses["pages_feed"] = watchdog.Response(404)
        self.source.pop("publication")
        self.source.update(state="failure", last_fetch_succeeded_at=None,
                           error={"category": "authentication", "code": 190, "message": "opaque secret"})
        schedule, acquisition, publication = self.run_checks()
        self.assertEqual((schedule.outcome, acquisition.outcome, publication.outcome), ("FAIL", "FAIL", "PENDING"))
        self.assertIn("Meta code 190", acquisition.detail)
        self.assertNotIn("opaque secret", acquisition.detail)

    def test_failed_runner_before_status_update(self):
        self.responses["producer_runs"] = response({"workflow_runs": [
            action_run(hours=0, conclusion="failure"),
        ]})
        schedule, acquisition, publication = self.run_checks()
        self.assertEqual((schedule.outcome, acquisition.outcome, publication.outcome), ("OK", "FAIL", "OK"))
        self.assertIn("before updating", acquisition.detail)

    def test_first_pages_run_can_still_be_pending(self):
        self.responses["pages_status"] = self.responses["pages_feed"] = watchdog.Response(404)
        self.assertEqual(self.run_checks()[2].outcome, "PENDING")

    def test_feed_without_status_manifest_is_a_publication_failure(self):
        self.responses["pages_status"] = watchdog.Response(404)
        self.assertEqual(self.run_checks()[2].outcome, "FAIL")

    def test_first_pages_run_past_grace_is_a_publication_failure(self):
        self.responses["pages_status"] = self.responses["pages_feed"] = watchdog.Response(404)
        self.responses["pages_runs"] = response({"workflow_runs": []})
        self.source["last_fetch_succeeded_at"] = stamp(hours=-9)
        self.assertEqual(self.run_checks()[2].outcome, "FAIL")

    def test_pages_digest_mismatch_after_next_deploy(self):
        self.public.update(source_feed_sha256="a" * 64, published_at=stamp(hours=-6))
        checks = self.run_checks()
        publication = checks[2]
        self.assertEqual(publication.outcome, "FAIL")
        self.assertIn("Pages run completed", publication.detail)
        self.assertTrue(watchdog.should_repair_publication(checks))

    def test_heartbeat_lag_uses_new_snapshot_ready_time(self):
        self.public.update(last_fetch_succeeded_at=stamp(hours=-10))
        self.responses["pages_runs"] = response({"workflow_runs": [action_run(hours=-4)]})
        self.assertEqual(self.run_checks()[2].outcome, "PENDING")

    def test_heartbeat_lag_after_new_snapshot_deploy_fails(self):
        self.public.update(last_fetch_succeeded_at=stamp(hours=-11))
        self.source.update(last_fetch_succeeded_at=stamp(hours=-2))
        self.responses["pages_runs"] = response({"workflow_runs": [action_run(hours=-1)]})
        self.assertEqual(self.run_checks()[2].outcome, "FAIL")

    def test_repeated_successful_heartbeats_cannot_hide_stale_publication(self):
        self.responses["pages_runs"] = response({"workflow_runs": []})
        for age in (13, 24, 96):
            for minutes in (-40, -2):
                with self.subTest(public_age_hours=age, producer_minutes=minutes):
                    self.source.update(checked_at=stamp(minutes=minutes), last_fetch_succeeded_at=stamp(minutes=minutes))
                    self.public.update(last_fetch_succeeded_at=stamp(hours=-age))
                    self.responses["producer_status"] = response(self.source)
                    self.responses["pages_status"] = response(self.public)
                    checks = self.run_checks()
                    self.assertEqual(checks[2].outcome, "FAIL")
                    self.assertIn("over 12 hours old", checks[2].detail)
                    self.assertTrue(watchdog.should_repair_publication(checks))

    def test_invalid_producer_proof_does_not_request_redeployment(self):
        self.source["publication"]["feed_sha256"] = "invalid"
        checks = self.run_checks()
        self.assertEqual((checks[1].outcome, checks[2].outcome), ("OK", "FAIL"))
        self.assertFalse(watchdog.should_repair_publication(checks))

    def test_failed_acquisition_blocks_automatic_publication_repair(self):
        self.source.update(state="failure", error={"category": "authentication", "code": 190})
        self.public.update(source_feed_sha256="a" * 64, published_at=stamp(hours=-6))
        checks = self.run_checks()
        self.assertEqual((checks[1].outcome, checks[2].outcome), ("FAIL", "FAIL"))
        self.assertTrue(checks[2].repairable)
        self.assertFalse(watchdog.should_repair_publication(checks))

    def test_official_display_failure_does_not_request_redeployment(self):
        checks = self.run_checks() + (watchdog.Check("official_domain", "FAIL", "missing news"),)
        self.assertFalse(watchdog.should_repair_publication(checks))

    def test_public_feed_byte_mismatch(self):
        self.responses["pages_feed"] = watchdog.Response(200, b"different bytes")
        checks = self.run_checks()
        self.assertEqual(checks[2].outcome, "FAIL")
        self.assertFalse(watchdog.should_repair_publication(checks))

    def test_recent_public_feed_byte_mismatch_may_be_cache_skew(self):
        self.public["published_at"] = stamp(minutes=-5)
        self.responses["pages_feed"] = watchdog.Response(200, b"old bytes")
        self.assertEqual(self.run_checks()[2].outcome, "PENDING")

    def test_auth_failure_with_intact_last_good_public_feed(self):
        self.public.update(state="stale", source_state="failure")
        self.source.update(state="failure", error={"category": "authentication", "code": 190})
        schedule, acquisition, publication = self.run_checks()
        self.assertEqual((schedule.outcome, acquisition.outcome, publication.outcome), ("OK", "FAIL", "OK"))

    def test_official_verdict_uses_browser_even_when_initial_html_is_old(self):
        self.responses.update(official_home=watchdog.Response(200, b"<html>old</html>"),
                              official_status=watchdog.Response(404), official_feed=watchdog.Response(404))
        with patch.object(watchdog, "check_live_cards", return_value=watchdog.Check("official_domain", "OK", "browser")) as browser:
            self.assertEqual(self.run_checks()[-1].outcome, "OK")
            browser.assert_called_once()

    def test_missing_browser_is_unverified_not_a_site_failure(self):
        post = {"id": "1234", "permalink": "https://www.instagram.com/p/sample/"}
        feed = response({"posts": [post]})
        self.public.update(feed_sha256=sha256(feed.body).hexdigest())
        with patch.object(watchdog.shutil, "which", return_value=None):
            result = watchdog.check_live_cards(response(self.public), feed, NOW)
        self.assertEqual(result.outcome, "UNVERIFIED")

    def test_browser_requires_cards_links_and_photos_together(self):
        expected = [["1234", "https://www.instagram.com/p/sample/"]]
        page = {"mode": "live", "profile": True, "cards": expected, "images": [True]}
        self.assertTrue(watchdog.rendered_matches(page, expected))
        self.assertFalse(watchdog.rendered_matches(dict(page, images=[False]), expected))
        self.assertFalse(watchdog.rendered_matches(dict(page, cards=[["1234", "wrong"]]), expected))
        self.assertFalse(watchdog.rendered_matches(dict(page, duplicate=True), expected))
        self.assertFalse(watchdog.rendered_matches(None, expected))

    def test_display_mismatch_diagnostic_distinguishes_lazy_photo_from_link_failure(self):
        expected = [["1234", "https://www.instagram.com/p/sample/"]]
        page = {"cards": expected, "images": [False], "profile": True}
        detail = watchdog.mismatch_detail(page, expected)
        self.assertIn("cards=1/1, photos=0/1, links_match=True", detail)
        self.assertNotIn("instagram.com", detail)
        self.assertIn("links_match=False", watchdog.mismatch_detail(dict(page, cards=[]), expected))

    def test_complete_page_missing_news_is_a_reproduced_display_failure(self):
        page = {"origin": "https://garrawayf.com", "readyState": "complete", "hasNews": False}
        result, navigations = self.run_fake_browser(page)
        self.assertEqual(result.outcome, "FAIL")
        self.assertIn("news section absent", result.detail)
        self.assertEqual(navigations, [390, 390, 1280, 1280])

    def test_complete_matching_display_verifies_both_widths(self):
        page = {"origin": "https://garrawayf.com", "readyState": "complete", "hasNews": True,
                "mode": "live", "profile": True, "duplicate": False,
                "cards": [["1234", "https://www.instagram.com/p/sample/"]], "images": [True]}
        result, navigations = self.run_fake_browser(page)
        self.assertEqual(result.outcome, "OK")
        self.assertIn("mobile and desktop", result.detail)
        self.assertEqual(navigations, [390, 1280])

    def test_unobserved_or_wrong_origin_pages_remain_unverified(self):
        for page in (None,
                     {"origin": "https://unexpected.example", "readyState": "complete", "hasNews": False},
                     {"origin": "https://garrawayf.com", "readyState": "loading", "hasNews": False}):
            with self.subTest(page=page):
                result, navigations = self.run_fake_browser(page)
                self.assertEqual(result.outcome, "UNVERIFIED")
                self.assertEqual(navigations, [390, 390, 1280, 1280])

    def test_navigation_error_reports_stage_without_raw_exception(self):
        result, navigations = self.run_fake_browser(None, watchdog.URLError("secret-auth-value"))
        self.assertEqual(result.outcome, "UNVERIFIED")
        self.assertIn("390px homepage navigation", result.detail)
        self.assertIn("network request failed", result.detail)
        self.assertNotIn("secret-auth-value", result.detail)
        self.assertEqual(navigations, [390])

    def test_webdriver_http_diagnostic_excludes_messages_and_unknown_codes(self):
        for code in ("session not created", "secret-auth-value"):
            with self.subTest(code=code):
                body = json.dumps({"value": {"error": code, "message": "secret-auth-value", "stacktrace": "secret-auth-value"}}).encode()
                error = watchdog.HTTPError("http://127.0.0.1:12345/session", 500, "secret-auth-value", None, BytesIO(body))
                with patch.object(watchdog, "urlopen", side_effect=error):
                    with self.assertRaises(watchdog.BrowserProbeError) as caught:
                        watchdog.webdriver_value(watchdog.Request("http://127.0.0.1:12345/session"), 1)
                detail = str(caught.exception)
                self.assertIn("HTTP 500", detail)
                self.assertIn(code if code == "session not created" else "unrecognized WebDriver error", detail)
                self.assertNotIn("secret-auth-value", detail)

    def test_paused_means_no_cards_and_working_profile_link(self):
        self.assertTrue(watchdog.rendered_matches({"mode": "live", "profile": True, "cards": []}, []))
        self.assertFalse(watchdog.rendered_matches({"mode": "fallback", "profile": True, "cards": []}, []))
        self.assertFalse(watchdog.rendered_matches({"mode": "live", "profile": False, "cards": []}, []))

    def test_expired_source_snapshot_cannot_be_served(self):
        self.public.update(state="expired", source_state="failure", feed_sha256=None)
        self.assertEqual(self.run_checks()[2].outcome, "FAIL")

    def test_expired_publication_recovers_even_when_posts_are_unchanged(self):
        self.public.update(state="expired", source_state="failure", feed_sha256=None,
                           last_fetch_succeeded_at=stamp(hours=-96))
        self.responses["pages_feed"] = watchdog.Response(404)
        checks = self.run_checks()
        self.assertEqual(checks[2].outcome, "FAIL")
        self.assertIn("acquisition recovered", checks[2].detail)
        self.assertTrue(watchdog.should_repair_publication(checks))

    def test_expired_publication_stays_hidden_while_acquisition_is_unrecovered(self):
        self.source.update(state="failure", error={"category": "authentication"},
                           last_fetch_succeeded_at=stamp(hours=-96), content_updated_at=stamp(hours=-100))
        self.source["publication"]["latest_post_at"] = stamp(hours=-101)
        self.public.update(state="expired", source_state="failure", feed_sha256=None,
                           last_fetch_succeeded_at=stamp(hours=-96), content_updated_at=stamp(hours=-100),
                           latest_post_at=stamp(hours=-101))
        self.responses["pages_feed"] = watchdog.Response(404)
        checks = self.run_checks()
        self.assertEqual((checks[1].outcome, checks[2].outcome), ("FAIL", "OK"))
        self.assertFalse(watchdog.should_repair_publication(checks))


if __name__ == "__main__":
    unittest.main()
