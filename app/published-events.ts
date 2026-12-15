import { z } from "zod";
import { siteUpdatesSchema, visitorListings, type SiteEvent } from "./site-updates-schema";

// Same public-only source and projection as .github/scripts/prepare_event_publication.py.
const origin = "https://garraway-event-review-oct03.delpiero.chatgpt.site";
export const publicEventsUrl = origin + "/api/public/events";
const contact = /[\p{L}\p{N}_.+%-]+@[\p{L}\p{N}_.-]+\.[A-Za-z]{2,}|(?:0\p{Nd}{1,4}|\+81)[-‐ー\s]?\p{Nd}{1,4}[-‐ー\s]?\p{Nd}{3,4}/u;
const text = (limit: number) => z.string().trim().refine(s =>
  [...s].length <= limit && !/[\p{Cc}\p{Cs}]/u.test(s.replace(/[\n\r\t]/g, "")) && !contact.test(s.normalize("NFKC")));
const link = z.string().max(2048).refine(s => {
  try {
    const url = new URL(s);
    return !/[\s\\]/.test(s) && url.protocol === "https:" && !url.username && !url.password && !url.port &&
      /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(url.hostname) && !/\.(local|internal|lan|invalid|test)$/.test(url.hostname) &&
      !Array.from(url.searchParams.keys()).some(key => /token|password|signature|credential|secret|auth|access.?key/i.test(key.normalize("NFKC")));
  } catch { return false; }
}).optional();
const time = z.iso.datetime({ offset: true, precision: 0 }).refine(s => s.startsWith("20") && s.endsWith("+09:00"));
const publicCard = z.strictObject({
  id: z.uuidv4().refine(s => s === s.toLowerCase()),
  date: z.iso.date(), start_time: time, end_time: time,
  title: text(180).refine(Boolean), organizer: text(180).optional(), description: text(1600).refine(Boolean),
  venue: z.literal("Garraway F（天神CLASS 3F）"),
  detail_url: z.string(), url: link, image_url: link, facebook_url: link,
  status: z.enum(["cancelled", "postponed"]).optional(),
  fee: z.enum(["free", "paid"]).optional(),
  registration: z.enum(["required", "walk-in", "closed"]).optional(),
}).refine(c => c.detail_url === origin + "/events/" + c.id &&
  c.start_time.slice(0, 10) === c.date && Date.parse(c.start_time) < Date.parse(c.end_time));
const publicFeed = z.strictObject({ notices: z.tuple([]), events: z.array(publicCard).max(249) });

type PublicCard = z.infer<typeof publicCard>;
export type PublicSnapshot = { cards: SiteEvent[]; keys: Set<string> };

function matchKeys(event: SiteEvent | PublicCard) {
  const keys: string[] = [];
  const start = event.start_time && Date.parse(event.start_time);
  const title = event.title.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  if (start) keys.push("start|" + start + "|" + title);
  const links = "detail_url" in event ? [event.url, event.facebook_url, event.detail_url] : [event.url];
  for (const address of links) {
    if (!address?.startsWith("https://")) continue;
    const url = new URL(address);
    const path = url.pathname.replace(/\/+$/, "");
    if (/^(?:(?:www|m|web)\.)?facebook\.com$/.test(url.hostname) && /^\/events\/\d+$/.test(path)) {
      keys.push("facebook|" + path);
    } else if (start && path) {
      keys.push("link|" + start + "|" + url.hostname + path + url.search);
    }
  }
  return keys;
}

// null preserves the last good snapshot. A valid empty feed means all app cards were withdrawn.
export function readPublicEvents(value: unknown): PublicSnapshot | null {
  const feed = publicFeed.safeParse(value);
  if (!feed.success) return null;
  const ids = new Set(feed.data.events.map(c => c.id));
  if (ids.size !== feed.data.events.length) return null;
  const keys = new Set<string>();
  const events = feed.data.events.filter(c => {
    const aliases = matchKeys(c);
    const duplicate = aliases.some(key => keys.has(key));
    aliases.forEach(key => keys.add(key));
    return !duplicate;
  }).map(c => {
    const flags = [];
    if (c.status === "postponed") flags.push("当初日程での開催はありません。新しい開催日時は改めてご案内します。");
    if (!c.status && c.registration) flags.push({ required: "要申込", "walk-in": "申込不要", closed: "受付終了" }[c.registration]);
    if (c.fee) flags.push(c.fee === "free" ? "参加無料" : "有料");
    return {
      id: "app-event-" + c.id, date: c.date, start_time: c.start_time, end_time: c.end_time,
      title: (c.status === "postponed" ? "【延期】" : "") + c.title, venue: c.venue, organizer: c.organizer ?? "",
      description: (flags.length ? flags.join(" ／ ") + "\n" : "") + c.description,
      ...(c.status ? { status: "cancelled" } : { url: c.detail_url }),
    };
  });
  const parsed = siteUpdatesSchema.safeParse({ notices: [], events });
  return parsed.success ? { cards: visitorListings(parsed.data).events, keys } : null;
}

export function mergePublicEvents(base: readonly SiteEvent[], snapshot: PublicSnapshot | null) {
  if (!snapshot) return base;
  const legacy = base.filter(e => !e.id.startsWith("app-event-") && !matchKeys(e).some(key => snapshot.keys.has(key)));
  return [...legacy, ...snapshot.cards];
}
