export const parseTimeToMinutes = (hhmm?: string): number | null => {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 24 || min < 0 || min >= 60) {
    return null;
  }
  return h * 60 + min;
};

export const computeShiftDurationHours = (startTime?: string, endTime?: string): number => {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (s === null || e === null) return 6;
  if (s === e) return 24;
  const diffMin = e > s ? e - s : 1440 - s + e;
  return Math.max(1, Math.round((diffMin / 60) * 10) / 10);
};

const toIntervals = (
  startTime?: string,
  endTime?: string,
  durationHours?: number,
): [number, number][] | null => {
  if (durationHours && durationHours >= 24) return [[0, 1440]];
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (s === null || e === null) return null;
  if (s === e) return [[0, 1440]];
  if (s < e) return [[s, e]];
  return [
    [s, 1440],
    [0, e],
  ];
};

export const doShiftsOverlap = (
  a: { _id?: any; startTime?: string; endTime?: string; durationHours?: number },
  b: { _id?: any; startTime?: string; endTime?: string; durationHours?: number },
): boolean => {
  if (a._id && b._id && String(a._id) === String(b._id)) return true;

  const intA = toIntervals(a.startTime, a.endTime, a.durationHours);
  const intB = toIntervals(b.startTime, b.endTime, b.durationHours);
  if (!intA || !intB) {
    return Boolean(a._id && b._id && String(a._id) === String(b._id));
  }

  for (const [s1, e1] of intA) {
    for (const [s2, e2] of intB) {
      if (s1 < e2 && s2 < e1) return true;
    }
  }
  return false;
};
