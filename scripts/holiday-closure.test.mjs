import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closureStart, closureEnd, holidayClosureActive } from '../app/holiday-closure.ts';

test('JST closure includes the full period, then expires automatically', () => {
  assert.equal(holidayClosureActive(closureStart - 1), false);
  assert.equal(holidayClosureActive(closureStart), true);
  assert.equal(holidayClosureActive(Date.parse('2027-01-05T23:59:59.999+09:00')), true);
  assert.equal(holidayClosureActive(closureEnd), false);
  assert.equal(holidayClosureActive(Date.parse('2027-12-28T10:00:00+09:00')), false);
});

test('hero CTA contrast reaches WCAG AA without changing brand blue', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const hex = css.match(/--blue-cta:\s*#([a-f\d]{6})/i)[1];
  const luminosity = hex.match(/../g).map(c => parseInt(c,16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4)
    .reduce((sum,x,i) => sum+x*[.2126,.7152,.0722][i],0);
  assert.ok(1.05/(luminosity+.05)>=4.5);
  assert.match(css,/--blue:\s*#258bff/);
  assert.match(css,/#top \.hero \.primaryButton\s*\{[^}]*background: var\(--blue-cta\); color: white/);
});

test('static ticker contains single accessible copy; no indefinite motion', () => {
  const css=readFileSync('app/globals.css','utf8');
  const page=readFileSync('app/page.tsx','utf8');
  const ticker=page.match(/<div className="ticker"[\s\S]*?<\/div>\s*<\/div>/)[0];
  for(const word of ['SERENDIPITY','CO-CREATION','やりましょうよ！']) assert.equal(ticker.split(word).length,2);
  assert.equal((ticker.match(/aria-hidden="true"/g)||[]).length,2);
  assert.doesNotMatch(css,/animation:\s*marquee/);
});

test('holiday notice is connected to hero, access and both community listing layouts', () => {
  const page=readFileSync('app/page.tsx','utf8'), listing=readFileSync('app/official-listings.tsx','utf8');
  const hook=readFileSync('app/holiday-hours.tsx','utf8');
  assert.match(page,/HolidayHours initialNow=\{listingBuildTime\} location="hero"/);
  assert.match(page,/HolidayHours initialNow=\{listingBuildTime\} location="access"/);
  assert.match(page,/10:00–20:00/);
  assert.equal((listing.match(/holiday \? holidayCommunityHours : communityHours/g)||[]).length,2);
  assert.match(hook,/visibilitychange/);
  assert.match(hook,/next - current/);
  assert.match(hook,/MON–FRI \/ 10:00–20:00/);
});
