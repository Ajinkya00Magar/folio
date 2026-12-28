import { doShiftsOverlap, parseTimeToMinutes } from './shiftOverlap.ts';
export const plus = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export function conflicts(a: any, b: any) {
  // Each booking covers a daily interval, inclusive of the final service date.
  const span = (x: any) => {
    const s = parseTimeToMinutes(x.startTime)!,
      e = parseTimeToMinutes(x.endTime)!;
    return e <= s ? e + 1440 - s : e - s;
  };
  const s1 = parseTimeToMinutes(a.startTime)!,
    s2 = parseTimeToMinutes(b.startTime)!;
  if (!doShiftsOverlap(a, b)) return false;
  return [-1, 0, 1].some(
    (diff) =>
      a.start <= plus(b.end, -diff) &&
      a.end >= plus(b.start, -diff) &&
      s1 < s2 + 1440 * diff + span(b) &&
      s2 + 1440 * diff < s1 + span(a),
  );
}
