"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { withBasePath } from "./base-path";
import { eventStartsAt, formatEventDate, formatEventHours, getEventState, sortEvents } from "./event-schedule";
import { siteUpdatesSchema, visitorListings, type SiteEvent, type SiteNotice, type SiteUpdates } from "./site-updates-schema";
import { useEventClock } from "./use-event-clock";
import { useHolidayClosure } from "./holiday-hours";
import { holidayCommunityHours } from "./holiday-closure";
import { mergePublicEvents, publicEventsUrl, readPublicEvents, type PublicSnapshot } from "./published-events";
import styles from "./official-updates.module.css";

type Props = {
  notices: readonly SiteNotice[];
  events: readonly SiteEvent[];
  initialNow: number;
  revision?: number;
  compact?: boolean;
};

const japanDate = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric", weekday: "short",
});

function EventRow({ event, ended, prominent = false }: { event: SiteEvent; ended: boolean; prominent?: boolean }) {
  const cancelled = event.status === "cancelled";
  const time = formatEventHours(event);
  const start = eventStartsAt(event);
  const parts = prominent && start !== null ? japanDate.formatToParts(start) : null;
  const part = (type: string) => parts?.find(item => item.type === type)?.value ?? "";
  return (
    <article id={event.id} className={`eventIndexRow ${styles.eventRow} ${prominent ? styles.prominentEvent : ""} ${ended || cancelled ? "isArchive" : "isUpcoming"}`}>
      {(cancelled || ended) && <strong className="eventEndedSticker">{cancelled ? "中止" : "終了"}</strong>}
      <div className={styles.eventDate}>
        {parts ? (
          <time className={styles.bigDate} dateTime={event.start_time || event.date}>
            <span className={styles.eventYear}>{part("year")}年</span>
            <strong>{part("month")}/{part("day")}</strong>
            <span className={styles.eventWeekday}>（{part("weekday")}）</span>
          </time>
        ) : <time dateTime={event.start_time || event.date}>{formatEventDate(event)}</time>}
        {(time || prominent) && <span className={prominent ? styles.eventHours : undefined}>{time || "時間未定"}</span>}
      </div>
      <div className="eventIndexCopy">
        <h4>{event.title}</h4>
        {event.venue && <p>{event.venue}</p>}
        {(event.organizer || event.category) && <p>{event.organizer ? `主催 ${event.organizer}` : event.category}</p>}
        {event.description && <p className="eventDescription">{event.description}</p>}
      </div>
      {event.url && !cancelled && (
        <a
          className={styles.detailLink}
          href={event.url}
          aria-label={`${event.title}の詳細を見る`}
        >
          詳細 <b aria-hidden="true">↗</b>
        </a>
      )}
    </article>
  );
}

const isCommunityChat = (event: SiteEvent) => /^第\d+回\s*ギャラ談$/.test(event.title);

const communityHours = "月曜〜金曜 14:00・17:00｜1日2回開催中";

function CommunityChats({ events, ended = false, now, holiday = false }: { events: SiteEvent[]; ended?: boolean; now: number; holiday?: boolean }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const next = ended ? undefined : events.find((event) => {
    const start = eventStartsAt(event);
    return start !== null && start > now;
  });
  if (ended && !events.length) return null;
  const list = events.length ? (
    <details className={styles.communityChats} onToggle={(event) => setDetailsOpen(event.currentTarget.open)}>
      <summary>
        <strong>{ended ? "ギャラ談の開催記録" : detailsOpen ? "詳細を閉じる" : "詳細を開く"}（{events.length}件）</strong>
        {next && <span>次回 {formatEventDate(next)} {formatEventHours(next)}</span>}
      </summary>
      <div className="eventIndexBoard">
        {events.map((event) => <EventRow event={event} ended={ended} prominent={!ended} key={event.id} />)}
      </div>
    </details>
  ) : <p className={styles.empty}>現在、個別の日程は掲載していません。</p>;
  if (ended) return list;
  return (
    <section id="gyaradan" className={styles.communitySection} aria-labelledby="gyaradan-title">
      <h4 id="gyaradan-title">定期交流会「ギャラ談」</h4>
      <p>{holiday ? holidayCommunityHours : communityHours}</p>
      {list}
    </section>
  );
}

const LIVE_LISTINGS = withBasePath("/events/feed.json");

export default function OfficialListings({ notices: builtNotices, events: builtEvents, initialNow, revision = 0, compact = false }: Props) {
  const [live, setLive] = useState<SiteUpdates | null>(null);
  const [published, setPublished] = useState<PublicSnapshot | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    // This refresh does not block rendering. Allow a cold Pages response on slower connections.
    const timer = window.setTimeout(() => controller.abort(), 12000);
    void fetch(LIVE_LISTINGS, { signal: controller.signal, credentials: "omit", cache: "no-cache", redirect: "error" })
      .then((response) => response.ok ? response.json() : null)
      .then((raw: unknown) => {
        const parsed = siteUpdatesSchema.safeParse(raw);
        if (parsed.success && (parsed.data.revision ?? 0) >= revision && !controller.signal.aborted) {
          setLive(visitorListings(parsed.data));
        }
      })
      .catch(() => { /* Keep the last bundled, validated public catalogue. */ })
      .finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [revision]);
  useEffect(() => {
    // Scheduled Pages exports remain usable offline. Only a validated public feed supersedes their app cards.
    let pending: AbortController | null = null;
    const refresh = async () => {
      if (pending || document.visibilityState !== "visible") return;
      const controller = new AbortController();
      pending = controller;
      const timer = window.setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(publicEventsUrl, {
          signal: controller.signal, credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        });
        if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) return;
        const data = await response.arrayBuffer();
        if (data.byteLength > 2000000) return;
        const cards = readPublicEvents(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data)));
        if (cards && !controller.signal.aborted) setPublished(cards);
      } catch { /* Keep the last validated catalogue until the next successful refresh. */ }
      finally {
        window.clearTimeout(timer);
        pending = null;
      }
    };
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    const interval = window.setInterval(refresh, 60000);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      pending?.abort();
    };
  }, []);
  const notices = live?.notices ?? builtNotices;
  const events = useMemo(() => mergePublicEvents(live?.events ?? builtEvents, published), [builtEvents, live, published]);
  const schedule = useMemo(() => [
    ...events,
    ...notices.filter((notice) => notice.expires_on).map((notice) => ({ date: notice.expires_on })),
  ], [events, notices]);
  const now = useEventClock(schedule, initialNow);
  const holiday = useHolidayClosure(initialNow);
  const displayedNotices = notices
    .filter((notice) => !notice.expires_on || getEventState({ date: notice.expires_on }, now) === "upcoming")
    .sort((a, b) => b.date.localeCompare(a.date));
  const orderedEvents = sortEvents(events, now);
  const current = orderedEvents.filter((event) => getEventState(event, now) === "upcoming");
  const upcoming = current.filter((event) => event.status !== "cancelled");
  const cancelled = current.filter((event) => event.status === "cancelled");
  const archive = orderedEvents.filter((event) => getEventState(event, now) === "ended");
  const upcomingHighlights = upcoming.filter((event) => !isCommunityChat(event));
  const nextChats = upcoming.filter(isCommunityChat);
  const archiveHighlights = archive.filter((event) => !isCommunityChat(event));
  const pastChats = archive.filter(isCommunityChat);

  return (
    <div className={styles.listings}>
      {displayedNotices.length > 0 && (
        <section aria-labelledby="site-notices">
          <h3 className={styles.listTitle} id="site-notices">お知らせ</h3>
          <div className="eventIndexBoard">
            {displayedNotices.map((notice) => (
              <article className={styles.notice} id={notice.id} key={notice.id}>
                <time dateTime={notice.date}>{formatEventDate(notice)}</time>
                <h4>{notice.title}</h4>
                <p>{notice.description}</p>
                {notice.url && (
                  <a className={styles.detailLink} href={notice.url} aria-label={`${notice.title}の詳細を見る`}>詳細 <b aria-hidden="true">↗</b></a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {cancelled.length > 0 && (
        <section aria-labelledby="cancelled-events">
          <h3 className={styles.listTitle} id="cancelled-events">開催中止</h3>
          <div className="eventIndexBoard">
            {cancelled.map((event) => <EventRow event={event} ended={false} key={event.id} />)}
          </div>
        </section>
      )}
      <section aria-labelledby="upcoming-events">
        <h3 className={styles.listTitle} id="upcoming-events">開催予定</h3>
        <div className="eventIndexBoard">
          {upcomingHighlights.length > 0 ? (compact ? upcomingHighlights.slice(0, 3) : upcomingHighlights).map((event) => (
            <EventRow event={event} ended={false} prominent key={event.id} />
          )) : !nextChats.length && <p className={styles.empty}>このサイトでご案内している開催予定はありません。</p>}
        </div>
        {compact ? (
          <Link className={styles.communityCard} href="/events/#gyaradan">
            <strong>定期交流会「ギャラ談」</strong>
            <span>{holiday ? holidayCommunityHours : communityHours}</span>
            <span className={styles.communityCardAction}>日程・詳細を見る <b aria-hidden="true">→</b></span>
          </Link>
        ) : <CommunityChats events={nextChats} now={now} holiday={holiday} />}
      </section>
      {!compact && (
        <section aria-labelledby="past-events">
          <h3 className={styles.listTitle} id="past-events">開催アーカイブ</h3>
          <div className="eventIndexBoard">
            {archiveHighlights.length ? archiveHighlights.map((event) => <EventRow event={event} ended key={event.id} />) : !pastChats.length && <p className={styles.empty}>掲載中のアーカイブはありません。</p>}
          </div>
          <CommunityChats events={pastChats} ended now={now} />
        </section>
      )}
    </div>
  );
}
