// Temporary year-end schedule (JST). The end is exclusive: regular hours
// return automatically at 00:00 on January 6, without a new site deployment.
export const closureStart = Date.parse("2026-12-26T00:00:00+09:00");
export const closureEnd = Date.parse("2027-01-06T00:00:00+09:00");
export const holidayClosureActive = (now: number) => now >= closureStart && now < closureEnd;
export const holidayDates = "12/26（土）〜1/5（火）";
export const holidayReopening = "1/6（水）再開";
export const holidayCommunityHours = `年末年始休止｜${holidayDates}・${holidayReopening}`;
