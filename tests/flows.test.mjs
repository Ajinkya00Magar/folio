import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { conflicts } from '../backend/src/interval.ts';
import { plus } from '../backend/src/core.ts';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-test-'));
const base = 'http://127.0.0.1:19254/api/';
let server;
function account() {
  let cookie = '';
  const call = async (endpoint, body, key = randomUUID(), expected = 200) => {
    const r = await fetch(base + endpoint, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', 'X-Request-Id': key, cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json();
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    assert.equal(r.status, expected, endpoint + ' ' + JSON.stringify(data).slice(0, 160));
    return data;
  };
  const a = {
    call,
    state: () => call('state'),
    login: (phone, password) => call('auth/login', { phone, password }),
    do: (op, body = {}, status = 200, key) => call('do/' + op, { ...body, lib: a.lib }, key, status),
  };
  return a;
}
let owner = account(),
  student = account(),
  admin = account(),
  other = account(),
  d,
  booking;
before(async () => {
  const env = {
    ...process.env,
    FOLIO_DB: path.join(dir, 'test.db'),
    PORT: '19254',
    HOST: '127.0.0.1',
    NODE_ENV: 'test',
    SMTP_URL: '',
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    DEMO: 'true',
    DEMO_SEED_DB: 'true',
    MONGODB_URI: process.env.FOLIO_TEST_MONGO || '',
  };
  server = spawn(process.execPath, ['--import', 'tsx', 'backend/src/server.ts'], {
    env,
    stdio: 'inherit',
  });
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + 'welcome')).ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(100);
  }
  assert.ok(ready);
  await owner.login('9876543210', 'owner123');
  await student.login('9123456780', 'student123');
  await admin.login('9999999999', 'admin123');
  d = await owner.state();
  owner.lib = d.lib.id;
  admin.lib = d.lib.id;
});
after(() => {
  server?.kill();
  fs.rmSync(dir, { recursive: true, force: true });
});
test('Sessions, roles and enrolment privacy', async () => {
  assert.equal(d.rooms.length, 3);
  const s = await student.state();
  assert.equal(s.students.length, 1);
  assert.ok(!s.me.password && s.bookings.every((b) => b.user === s.me.id));
  await student.do('expense', { amount: 100 }, 403);
  await owner.do('manage', { status: 'Active' }, 403);
  const temp = account();
  await temp.login('9123456780', 'student123');
  await temp.call('auth/logout', {});
  await temp.call('state', null, undefined, 401);
});
test('Pending money does not settle dues. Verification is final and refunds are bounded', async () => {
  const b = (await student.state()).bookings[0];
  assert.equal(b.due, 30000);
  const key = randomUUID(),
    params = { id: b.id, amount: 200, mode: 'UPI', ref: 'FLOW-001' };
  const r = await student.do('pay', params, 200, key);
  assert.equal((await student.do('pay', params, 200, key)).id, r.id);
  const before = (await student.state()).bookings[0];
  assert.equal(before.waiting, 20000);
  assert.equal(before.due, 30000);
  await owner.do('pay', { id: b.id, amount: 200, mode: 'Cash' }, 409);
  await owner.do('verify', { id: r.id, accept: true });
  await owner.do('verify', { id: r.id, accept: true }, 409);
  assert.equal((await student.state()).bookings[0].due, 10000);
  await owner.do('refund', { id: r.id, amount: 50, ref: 'test refund' });
  await owner.do('refund', { id: r.id, amount: 151, ref: 'too much' }, 400);
  assert.equal((await student.state()).bookings[0].due, 15000);
});
test('New student, plan, inclusive dates, registration fee, instalments and discount', async () => {
  const u = await owner.do('student', {
    name: 'Test Member',
    phone: '8111199999',
    password: 'password99',
    gender: 'Male',
  });
  await owner.do('plan', { name: 'Custom', shift: d.shifts[0].id, active: true, price: 300, days: 17 });
  const plan = (await owner.state()).plans.find((r) => r.name === 'Custom');
  const p = { plan: plan.id, user: u.id, start: d.today, paid: 200, mode: 'Cash' };
  await owner.do('book', { ...p, seat: d.rooms[0].cells.find((c) => c.reserved).id }, 409);
  const id = (await owner.do('book', { ...p, seat: d.rooms[0].cells.find((c) => c.label === 'A02').id }))
    .id;
  booking = (await owner.state()).bookings.find((b) => b.id === id);
  assert.equal(booking.end, plus(d.today, 16));
  assert.deepEqual([booking.registration, booking.paid, booking.due], [10000, 30000, 10000]);
  await owner.do('pay', { id, amount: 0, mode: 'Cash' }, 409);
  for (const remaining of [5000, 0]) {
    await owner.do('pay', { id, amount: 50, mode: 'Cash' });
    assert.equal((await owner.state()).bookings.find((x) => x.id === id).due, remaining);
  }
  const r = await owner.do('renew', { id, plan: plan.id, paid: 250, discount: 50, mode: 'Cash' });
  const next = (await owner.state()).bookings.find((x) => x.id === r.id);
  assert.equal(next.start, plus(booking.end, 1));
  assert.equal(next.due, 0);
  assert.equal(next.registration, 0);
  await owner.do('transfer', { id, seat: d.rooms[0].cells[0].id, start: d.today }, 409);
  assert.equal((await owner.state()).bookings.find((x) => x.id === id).seat, booking.seat);
});
test('Concurrent claims for one desk leave a single booking', async () => {
  const p = {
    start: plus(d.today, 70),
    plan: d.plans[0].id,
    seat: d.rooms[0].cells[0].id,
    lib: owner.lib,
    mode: 'Cash',
  };
  const out = await Promise.allSettled(
    d.students.slice(0, 2).map((u) => owner.do('book', { ...p, user: u.id })),
  );
  assert.equal(out.filter((x) => x.status === 'fulfilled').length, 1);
  assert.match(out.find((x) => x.status === 'rejected').reason.message, /409|already has a booking/);
  assert.equal(
    (await owner.state()).bookings.filter((b) => b.start === p.start && b.seat === p.seat).length,
    1,
  );
});
test('Adjacent shifts share a desk and overnight shifts conflict on the next day', () => {
  const a = { start: '2026-12-20', end: '2026-12-20', startTime: '22:00', endTime: '06:00' };
  assert.ok(!conflicts(a, { ...a, startTime: '01:00', endTime: '05:00' }));
  const b = { start: '2026-12-21', end: '2026-12-21', startTime: '05:59', endTime: '09:00' };
  assert.ok(conflicts(a, b));
  assert.ok(!conflicts(a, { ...b, startTime: '06:00' }));
});
test('QR payload, attendance, expiry reminder and rejection', async () => {
  const b = (await student.state()).bookings[0];
  assert.ok((await student.call('qr', { text: b.pass })).image.startsWith('data:image/png'));
  await owner.do('visit', { pass: b.pass });
  await owner.do('visit', { id: b.id });
  const s = await student.state();
  assert.ok(s.visits.at(-1).exit);
  await owner.do('remind', { id: b.id, body: 'Please renew' });
  assert.equal((await student.state()).messages[0].body, 'Please renew');
  const r = d.bookings.find((x) => x.status === 'Requested');
  await owner.do('reject', { id: r.id });
  assert.equal((await owner.state()).bookings.find((x) => x.id === r.id).status, 'Rejected');
});
test('Support, notices, messages, expense and audit trail', async () => {
  await student.do('ticket', { category: 'Technical', body: 'Need help', title: 'Support test' });
  const ticket = (await owner.state()).tickets.at(-1);
  await owner.do('resolve', { id: ticket.id, reply: 'Resolved today' });
  await owner.do('post', { kind: 'Rule', title: 'Silent', body: 'Quiet', active: true });
  await owner.do('send', { title: 'Hello', body: 'Welcome', recipients: [ticket.user] });
  await owner.do('expense', { title: 'Rent', amount: 1200, date: d.today, category: 'Rent' });
  const s = await student.state();
  assert.equal(s.tickets.at(-1).state, 'Resolved');
  assert.ok(s.posts.some((x) => x.title === 'Silent'));
  assert.equal(s.messages[0].title, 'Hello');
  assert.equal(s.expenses.length, 0);
  assert.ok((await owner.state()).audit.some((a) => a.action === 'Saved expense'));
});
test('Owner onboarding, admin activation and cross-library isolation', async () => {
  const reg = await other.call('auth/register', {
    name: 'Other',
    email: 'other@example.org',
    phone: '8111199998',
    password: 'password99',
    role: 'owner',
    address: 'Example',
    library: 'South',
  });
  assert.equal(reg.needsVerification, true);
  assert.ok(reg.devOtp);
  await other.call('auth/login', { phone: '8111199998', password: 'password99' }, undefined, 403);
  await other.call('auth/verify-otp', { email: 'other@example.org', otp: '000000' }, undefined, 400);
  await other.call('auth/verify-otp', { email: 'other@example.org', otp: reg.devOtp });
  const a = await other.state();
  assert.ok(a.suspended);
  admin.lib = a.lib.id;
  await admin.do('manage', { status: 'Active', tier: 'Pro' });
  other.lib = owner.lib;
  await other.do('cancel', { id: booking.id }, 403);
  assert.equal((await other.state()).students.length, 0);
  other.lib = a.lib.id;
  await other.do('cancel', { id: booking.id }, 404);
});
test('A student can self-register, request a desk and receive a confirmed pass', async () => {
  const newcomer = account();
  const reg = await newcomer.call('auth/register', {
    name: 'Nina Singh',
    role: 'student',
    gender: 'Female',
    email: 'nina@example.org',
    code: 'LIB-7890',
    phone: '8111199988',
    password: 'example88',
  });
  assert.equal(reg.needsVerification, true);
  await newcomer.call('auth/verify-otp', { email: 'nina@example.org', otp: reg.devOtp });
  const state = await newcomer.state();
  const r = await newcomer.do('book', {
    seat: state.rooms[0].cells.find((c) => c.reserved).id,
    plan: state.plans[0].id,
    start: state.today,
  });
  const pending = (await newcomer.state()).bookings[0];
  assert.equal(pending.status, 'Requested');
  await newcomer.do('approve', { id: r.id }, 403);
  await owner.do('approve', { id: r.id });
  const approved = (await newcomer.state()).bookings[0];
  assert.equal(approved.status, 'Active');
  assert.equal(approved.registration, 10000);
  assert.ok(approved.pass.length >= 32);
});
test('Reset links are single-use and revoke existing sessions', async () => {
  const temp = account();
  await temp.login('9123456780', 'student123');
  const { me } = await temp.state();
  const { code } = await owner.do('reset', { id: me.id });
  const recovery = account();
  await recovery.call('auth/reset', { code, password: 'replacementPass' });
  await recovery.call('auth/reset', { code, password: 'secondAttempt' }, undefined, 400);
  await temp.call('state', null, undefined, 401);
  await temp.login(me.phone, 'replacementPass');
});
test('Desk layout changes cannot invalidate an active booking', async () => {
  const room = structuredClone(d.rooms[0]);
  const c = room.cells.find((x) => x.label === 'A01');
  c.maintenance = true;
  await owner.do('room', room, 400);
  const actual = (await owner.state()).rooms.find((r) => r.id === room.id);
  assert.equal(actual.cells.find((x) => x.id === c.id).maintenance, false);
});
