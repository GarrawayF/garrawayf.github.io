"use client";

import { useEffect, useState } from "react";
import { closureStart, closureEnd, holidayClosureActive, holidayDates, holidayReopening } from "./holiday-closure";

// Use the exported page's time for hydration, then track real JST boundaries.
// Visibility updates also cover devices that sleep through midnight.
export function useHolidayClosure(initialNow: number) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const next = current < closureStart ? closureStart : current < closureEnd ? closureEnd : null;
      if (next !== null) timer = window.setTimeout(update, Math.min(next - current + 50, 24 * 60 * 60 * 1000));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return holidayClosureActive(now);
}

export default function HolidayHours({ initialNow, location }: { initialNow: number; location: "hero" | "access" }) {
  const closed = useHolidayClosure(initialNow);
  if (location === "hero") {
    return (
      <div className={`heroStatus${closed ? " heroHoliday" : ""}`}>
        <span className="statusDot" aria-hidden="true" />
        {closed ? <div><b>年末年始休館</b><small>{holidayDates}・{holidayReopening}</small></div>
          : <div><b>OPEN WEEKDAYS</b><small>MON–FRI / 10:00–20:00</small></div>}
      </div>
    );
  }
  return closed ? (
    <p className="accessHoliday"><strong>年末年始休館</strong><span>{holidayDates}・{holidayReopening}</span></p>
  ) : null;
}
