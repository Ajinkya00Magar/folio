import { randomBytes, createHash } from 'node:crypto';
import { id, type Data, type Row } from './store.ts';
import { conflicts } from './interval.ts';
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function need(x: unknown, msg = 'Please check your input.', status = 400): asserts x {
  if (!x) throw new Problem(msg, status);
}
export const token = () => randomBytes(24).toString('hex');
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const when = () => new Date().toISOString();
export const today = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000).toISOString().slice(0, 10);
export const plus = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export function date(s: any) {
  need(
    typeof s === 'string' &&
      /^20\d\d-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      plus(s, 0) === s,
    'Enter a valid date.',
  );
  return s;
}
export function str(s: any, max = 100, required = true) {
  const t = typeof s === 'string' ? s.trim() : '';
  need((t || !required) && t.length <= max, 'Check mandatory fields and text length.');
  return t;
}
export const opt = (s: any, n = 180) => str(s, n, false);
export function num(s: any, min = 0, max = 100000000) {
  const n = Number(s);
  need(Number.isSafeInteger(n) && n >= min && n <= max, 'Value outside the allowed range.');
  return n;
}
export function money(s: any) {
  need(
    /^\d{1,7}(\.\d{1,2})?$/.test(String(s ?? 0)),
    'Use a positive rupee amount with at most two decimals.',
  );
  return Math.round(Number(s ?? 0) * 100);
}
export function one<T extends string>(x: any, allowed: T[]) {
  need(allowed.includes(x), 'Choose a valid option.');
  return x as T;
}
export function phone(x: any) {
  need(/^\d{10}$/.test(x), 'Use a ten-digit mobile number.');
  return String(x);
}
export function email(x: any) {
  const s = opt(x, 140).toLowerCase();
  need(!s || /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s), 'Enter a valid email.');
  return s;
}
export function picture(v: unknown) {
  if (!v) return '';
  need(
    typeof v === 'string' &&
      v.length < 1500000 &&
      /^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(v),
    'Provide a PNG or JPEG up to 1 MB.',
  );
  const b = Buffer.from(v.split(',')[1], 'base64');
  need(
    b.length <= 1048576 &&
      (b.readUInt16BE(0) === 65496 || b.toString('hex', 0, 8) === '89504e470d0a1a0a'),
    'Invalid image file.',
  );
  return v;
}
export const own = (rows: Row[], lib: string) => rows.filter((r) => r.lib === lib);
export function get(rows: Row[], i: unknown) {
  const x = rows.find((r) => r.id === i);
  need(x, 'Record not found.', 404);
  return x;
}
export const pending = (b: Row) => b.state === 'Requested' && b.hold > Date.now();
export const live = (b: Row) => b.state === 'Confirmed' || pending(b);
export function balance(d: Data, b: Row) {
  const rs = d.payments.filter((p) => p.booking === b.id);
  const paid = rs.reduce((s, p) => s + (p.state === 'Settled' ? p.amount : 0), 0);
  const waiting = rs.reduce(
    (s, p) =>
      s +
      (p.state === 'Review' || (p.state === 'Checkout' && (p.provider || p.until > Date.now()))
        ? p.amount
        : 0),
    0,
  );
  const due =
    b.state !== 'Confirmed'
      ? 0
      : Math.max(0, b.price + b.registration + (b.lockerAmount || 0) - b.discount - paid);
  return { paid, waiting, due };
}
export function desks(d: Data, lib: string) {
  return own(d.rooms, lib).flatMap((r) =>
    r.cells.filter((c: any) => c.type === 'Desk').map((c: any) => ({ ...c, room: r.name })),
  ) as Row[];
}
export function checkBooking(d: Data, b: Row) {
  const seat = get(desks(d, b.lib!), b.seat);
  const user = get(own(d.users, b.lib!), b.user);
  need(user.role === 'student' && user.active, 'Select an active student.');
  need(!seat.maintenance, 'This desk is under maintenance.', 409);
  need(!seat.reserved || user.gender === 'Female', 'This seat is reserved for women.', 409);
  need(
    !d.bookings.some(
      (v) =>
        v.lib === b.lib &&
        v.id !== b.id &&
        live(v) &&
        (v.user === b.user || v.seat === b.seat) &&
        conflicts(v, b),
    ),
    'The desk or student already has a booking for this time. Choose another time or desk.',
    409,
  );
}
export function notify(d: Data, lib: string, user: string, title: string, body: string, send = true) {
  const n = { lib, id: id(), user, title, body, at: when(), seen: false };
  d.messages.push(n);
  const address = d.users.find((u) => u.id === user && u.active)?.email;
  if (send && address && process.env.SMTP_URL)
    d.mail.push({ lib, id: id(), to: address, title, body, attempts: 0, next: Date.now() });
}
export function maintenance(d: Data) {
  const day = today();
  for (const b of d.bookings) {
    if (b.state === 'Requested' && !pending(b)) {
      b.state = 'Lapsed';
      notify(d, b.lib!, b.user, 'Seat request expired', b.label + ' is available again.');
    }
    if (
      b.state === 'Confirmed' &&
      b.end >= day &&
      b.end <= plus(day, get(d.libs, b.lib).remind ?? 3) &&
      !b.reminded &&
      !d.bookings.some((next) => next.prior === b.id && live(next))
    ) {
      notify(
        d,
        b.lib!,
        b.user,
        'Membership ending soon',
        'Your ' + b.plan + ' booking for ' + b.label + ' ends on ' + b.end + '. Open Bookings to renew.',
      );
      b.reminded = true;
    }
  }
  for (const p of d.payments)
    if (p.state === 'Checkout' && !p.provider && p.until < Date.now()) p.state = 'Expired';
  d.sessions = d.sessions.filter((x) => x.until > Date.now());
  d.requests = d.requests.filter((x) => x.until > Date.now());
}
export function platformConfig(d: Data) {
  const saved = d.platform.find((x) => x.id === 'billing');
  const razorpayKeyId = String(saved?.razorpayKeyId ?? process.env.RAZORPAY_KEY_ID ?? '').trim();
  const razorpayKeySecret = String(
    saved?.razorpayKeySecret ?? process.env.RAZORPAY_KEY_SECRET ?? '',
  ).trim();
  const enabled = saved ? !!saved.enabled : !!(razorpayKeyId && razorpayKeySecret);
  const tiers = {
    Trial: 0,
    Starter: Number(saved?.tiers?.Starter ?? 49900),
    Pro: Number(saved?.tiers?.Pro ?? 99900),
    Enterprise: Number(saved?.tiers?.Enterprise ?? 249900),
  };
  const limits = {
    Trial: Number(saved?.limits?.Trial ?? 1),
    Starter: Number(saved?.limits?.Starter ?? 1),
    Pro: Number(saved?.limits?.Pro ?? 3),
    Enterprise: Number(saved?.limits?.Enterprise ?? 10),
  };
  const cycleDays = Number(saved?.cycleDays ?? 30);
  return {
    id: 'billing',
    enabled,
    configured: !!(razorpayKeyId && razorpayKeySecret),
    razorpayKeyId,
    razorpayKeySecret,
    tiers,
    limits,
    cycleDays,
    updatedAt: saved?.updatedAt || '',
    updatedBy: saved?.updatedBy || '',
  };
}
const TIER_RANK: Record<string, number> = { Trial: 0, Starter: 1, Pro: 2, Enterprise: 3 };
export function ownerLibraryLimit(d: Data, ownerId: string) {
  const cfg = platformConfig(d);
  const mine = d.libs.filter((l) => l.owner === ownerId);
  const best = mine.reduce(
    (top, l) => ((TIER_RANK[l.tier] ?? 0) > (TIER_RANK[top] ?? 0) ? l.tier : top),
    'Trial',
  );
  const limit = Number(cfg.limits[best as keyof typeof cfg.limits] ?? 1);
  return { tier: best, used: mine.length, limit };
}
export function visible(d: Data, u: Row, selected?: string) {
  const { id: uid, role } = u,
    admin = role === 'admin',
    student = role === 'student';
  const allowed = d.libs.filter((l) => admin || (student ? u.lib === l.id : l.owner === uid));
  const lib = allowed.find((l) => l.id === selected) || allowed[0];
  const lid = lib?.id;
  const pub = (l: Row) => ({
    id: l.id,
    name: l.name,
    address: l.address,
    status: l.status,
    description: l.description,
  });
  const safe = (v: Row) => {
    const {
      password,
      reset,
      resetUntil,
      emailOtp,
      emailOtpUntil,
      emailOtpAttempts,
      emailOtpSentAt,
      ...user
    } = v;
    return user;
  };
  const suspended = lib && lib.status !== 'Active' && !admin;
  const scoped = (k: keyof Data) => (lid && !suspended ? own(d[k], lid) : []);
  const personal = (k: keyof Data) => scoped(k).filter((x) => !student || x.user === uid);
  const allBookings = scoped('bookings');
  const sums = new Map<string, number[]>();
  for (const p of scoped('payments')) {
    const a = sums.get(p.booking) || [0, 0];
    if (p.state === 'Settled') a[0] += p.amount;
    if (p.state === 'Review' || (p.state === 'Checkout' && (p.provider || p.until > Date.now())))
      a[1] += p.amount;
    sums.set(p.booking, a);
  }
  const bookings = personal('bookings').map((b) => {
    const [paid, waiting] = sums.get(b.id) || [0, 0];
    return {
      ...b,
      paid,
      waiting,
      due:
        b.state === 'Confirmed'
          ? Math.max(0, b.price + b.registration + (b.lockerAmount || 0) - b.discount - paid)
          : 0,
      status:
        b.state === 'Confirmed'
          ? b.end < today()
            ? 'Expired'
            : b.start > today()
              ? 'Upcoming'
              : 'Active'
          : b.state === 'Requested' && !pending(b)
            ? 'Lapsed'
            : b.state,
    };
  });
  const summary = admin
    ? d.libs.map((l) => {
        const ownerUser = d.users.find((x) => x.id === l.owner);
        return {
          ...pub(l),
          tier: l.tier,
          owner: ownerUser?.name || 'Unknown',
          ownerId: l.owner,
          ownerRole: ownerUser?.role || 'owner',
          isAdminOwned: ownerUser?.role === 'admin',
          phone: ownerUser?.phone || '—',
          students: own(d.users, l.id).filter((x) => x.role === 'student' && x.active).length,
          seats: desks(d, l.id).length,
          net: own(d.payments, l.id).reduce((s, p) => s + (p.state === 'Settled' ? p.amount : 0), 0),
        };
      })
    : [];

  const pcfg = platformConfig(d);
  const platform = student
    ? null
    : admin
      ? {
          enabled: pcfg.enabled,
          configured: pcfg.configured,
          razorpayKeyId: pcfg.razorpayKeyId,
          hasSecret: !!pcfg.razorpayKeySecret,
          secretHint: pcfg.razorpayKeySecret ? '••••' + pcfg.razorpayKeySecret.slice(-4) : '',
          cycleDays: pcfg.cycleDays,
          tiers: pcfg.tiers,
          limits: pcfg.limits,
          updatedAt: pcfg.updatedAt,
          updatedBy: pcfg.updatedBy,
        }
      : {
          enabled: pcfg.enabled,
          configured: pcfg.configured,
          cycleDays: pcfg.cycleDays,
          tiers: pcfg.tiers,
          limits: pcfg.limits,
          quota: ownerLibraryLimit(d, uid),
        };
  const platformPayments = admin
    ? d.platformPayments.slice(-200).reverse()
    : !student && lid
      ? d.platformPayments.filter((x) => x.lib === lid).slice(-50).reverse()
      : [];

  return {
    today: today(),
    me: safe(u),
    lib: suspended ? pub(lib) : lib || null,
    libs: allowed.map(pub),
    summary,
    suspended,
    branches: student ? d.libs.filter((l) => l.status === 'Active').map(pub) : [],
    gateway: pcfg.enabled && pcfg.configured,
    platform,
    platformPayments,
    smtp: !!process.env.SMTP_URL,
    students: student
      ? [safe(u)]
      : scoped('users')
          .filter((x) => x.role === 'student')
          .map(safe),
    rooms: scoped('rooms'),
    shifts: scoped('shifts'),
    plans: scoped('plans'),
    bookings,
    busy: allBookings.filter(live).map(({ seat, start, end, startTime, endTime, state, user, id }) => ({
      seat,
      start,
      end,
      startTime,
      endTime,
      state,
      mine: user === uid,
      id: !student || user === uid ? id : undefined,
    })),
    payments: personal('payments'),
    visits: personal('visits'),
    tickets: personal('tickets'),
    locations: scoped('locations'),
    expenses: student ? [] : scoped('expenses'),
    audit: student ? [] : scoped('audit').slice(-500).reverse(),
    posts: scoped('posts').filter((p) => !student || p.active),
    messages: d.messages.filter((x) => x.user === uid).reverse(),
    mailIssues: student ? 0 : scoped('mail').filter((x) => x.attempts > 0).length,
  };
}
