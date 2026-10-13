// Arrival/departure buffer around the exchange's own start/end date. A couple
// of days either side is normal (early arrivals, late flights out); anything
// further than that is almost certainly a data-entry mistake, not a real
// travel plan.
export const ARRIVAL_BUFFER_DAYS = 2;

function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Is this date/datetime string within `bufferDays` of [exchangeStart, exchangeEnd]?
 * Only the date portion is compared — arrival/departure times of day are unrestricted.
 */
export function isWithinExchangeWindow(
  dateTimeStr: string,
  exchangeStart: string,
  exchangeEnd: string,
  bufferDays: number = ARRIVAL_BUFFER_DAYS,
): boolean {
  const datePart = dateTimeStr.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return true; // not our job to catch malformed dates here

  const target = parseDateOnly(datePart);
  const min = addDays(parseDateOnly(exchangeStart), -bufferDays);
  const max = addDays(parseDateOnly(exchangeEnd), bufferDays);
  return target >= min && target <= max;
}
