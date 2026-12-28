import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { id, type Data, type Row } from './store.ts';
import {
  balance,
  checkBooking,
  date,
  desks,
  digest,
  email,
  get,
  live,
  maintenance,
  money,
  need,
  notify,
  num,
  one,
  opt,
  own,
  ownerLibraryLimit,
  phone,
  picture,
  platformConfig,
  plus,
  str,
  today,
  token,
  when,
} from './core.ts';
import { parseTimeToMinutes } from './shiftOverlap.ts';
type Fields = Record<string, any>;
export function hash(p: string) {
  need(
    typeof p === 'string' && p.length >= 8 && Buffer.byteLength(p) <= 72,
    'Use a password of 8 to 72 bytes.',
  );
  return bcrypt.hashSync(p, 10);
}
export function createUser(
  d: Data,
  p: Fields,
  role: string,
  lib?: string,
  opts?: { requireEmail?: boolean; active?: boolean },
) {
  const tel = phone(p.phone);
  const addr = email(p.email);
  if (opts?.requireEmail) need(addr, 'Enter a valid email address.');
  need(!d.users.some((u) => u.phone === tel), 'This mobile number already has an account.');
  if (opts?.requireEmail)
    need(!d.users.some((u) => u.email === addr), 'This email address already has an account.');
  const u: Row = {
    id: id(),
    lib,
    phone: tel,
    name: str(p.name, 70),
    email: addr,
    emailVerified: opts?.active === false ? false : true,
    gender: one(p.gender || 'Unspecified', ['Female', 'Male', 'Other', 'Unspecified']),
    password: hash(p.password),
    role,
    active: opts?.active ?? true,
    created: today(),
    parent: opt(p.parent),
    address: opt(p.address),
    photo: picture(p.photo),
  };
  d.users.push(u);
  return u;
}
export function issueEmailOtp(d: Data, u: Row, lib = '') {
  const otp = String(randomInt(100000, 1000000));
  u.emailVerified = false;
  u.emailOtp = digest(otp);
  u.emailOtpUntil = Date.now() + 600000;
  u.emailOtpAttempts = 0;
  u.emailOtpSentAt = Date.now();
  if (u.email && process.env.SMTP_URL)
    d.mail.push({
      lib: lib || u.lib || '',
      id: id(),
      to: u.email,
      title: 'Your Folio verification OTP',
      body:
        'Your 6-digit Folio email verification code is ' +
        otp +
        '. It expires in 10 minutes. If you did not request this, ignore this message.',
      next: Date.now(),
      attempts: 0,
    });
  return otp;
}
export function branch(d: Data, owner: Row, name: string, address: string, status = 'Active') {
  const l = {
    id: id(),
    owner: owner.id,
    name: str(name),
    address: str(address, 200),
    code: 'FL-' + token().slice(0, 7).toUpperCase(),
    fee: 0,
    remind: 3,
    tier: 'Trial',
    status,
    created: today(),
  };
  d.libs.push(l);
  return l;
}
export function receipt(
  d: Data,
  b: Row,
  amount: number,
  mode: string,
  state: string,
  ref = '',
  proof = '',
) {
  const p: Row = {
    id: id(),
    lib: b.lib,
    user: b.user,
    booking: b.id,
    at: when(),
    number: 'F-' + token().slice(0, 10).toUpperCase(),
    amount,
    mode,
    state,
    ref,
    proof,
  };
  d.payments.push(p);
  return p;
}
function save(rows: Row[], target: Row | undefined, lib: string, fields: Fields) {
  if (target) {
    Object.assign(target, fields);
    return target;
  }
  const obj: Row = { id: id(), lib, at: when(), ...fields };
  rows.push(obj);
  return obj;
}
export function execute(d: Data, u: Row, a: string, p: Fields): Fields {
  maintenance(d);
  const admin = u.role === 'admin',
    student = u.role === 'student';
  const staff = () => need(!student, 'Staff only.', 403);
  const libid = student ? u.lib : p.lib;
  const l = d.libs.find((x) => x.id === libid);
  const lib = l?.id || '';
  const scoped = (k: keyof Data) => own(d[k], lib);
  const target = (k: keyof Data) => get(scoped(k), p.id);
  const audit = (action: string, detail = '', lid = lib) =>
    d.audit.push({
      id: id(),
      lib: lid,
      at: when(),
      actor: u.name,
      actorId: u.id,
      action,
      detail,
      ref: opt(p.id),
    });
  const mine = (item: Row) => {
    need(!student || item.user === u.id, 'Access denied.', 403);
    return item;
  };
  const ownBranch = admin || (l && l.owner === u.id) || (student && u.lib === lib);
  if (a === 'join') {
    need(student && !u.lib, 'Already enrolled. Leave your current library first to switch.');
    const dest = d.libs.find((v) => v.status === 'Active' && v.code === str(p.code).toUpperCase());
    need(dest, 'Invalid library code.');
    u.lib = dest.id;
    audit('Joined library', u.name, dest.id);
    return {};
  }
  if (a === 'leaveLibrary') {
    need(student && u.lib, 'You are not enrolled in any library.');
    const activeBs = scoped('bookings').filter((b) => b.user === u.id && live(b) && b.end >= today());
    if (activeBs.length) {
      need(
        !activeBs.some((b) => balance(d, b).waiting > 0),
        'Resolve pending payment verifications before leaving.',
      );
      need(
        p.force === true,
        'You have an active or held desk (' + activeBs[0].label + '). Confirm to vacate and leave.',
        409,
      );
      for (const b of activeBs) {
        b.state = 'Cancelled';
        for (const v of scoped('visits').filter((v) => v.booking === b.id && !v.exit)) v.exit = when();
      }
    }
    const oldLib = u.lib;
    u.lib = undefined;
    audit('Left library', u.name, oldLib);
    return { message: 'Left library successfully' };
  }
  if (a === 'seen') {
    for (const n of d.messages) if (n.user === u.id) n.seen = true;
    return {};
  }
  if (a === 'password') {
    need(bcrypt.compareSync(String(p.old || ''), u.password), 'Current password does not match.');
    u.password = hash(p.password);
    d.sessions = d.sessions.filter((s) => s.user !== u.id || s.id === p.session);
    delete u.reset;
    return {};
  }
  if (a === 'profile') {
    u.name = str(p.name);
    u.email = email(p.email);
    u.address = opt(p.address);
    u.photo = picture(p.photo);
    return {};
  }
  if (a === 'newLibrary') {
    staff();
    let owner: Row;
    if (admin) {
      const mode = p.ownerMode || (p.phone ? 'new' : 'self');
      if (mode === 'self') {
        owner = u;
      } else if (mode === 'existing') {
        const tel = phone(p.phone);
        const found = d.users.find((x) => x.phone === tel && (x.role === 'owner' || x.role === 'admin'));
        need(found, 'No owner or admin account found with this mobile number.', 404);
        owner = found;
      } else {
        const tel = phone(p.phone);
        const existing = d.users.find((x) => x.phone === tel);
        if (existing && (existing.role === 'owner' || existing.role === 'admin')) {
          owner = existing;
        } else {
          owner = createUser(d, p, 'owner');
        }
      }
    } else {
      owner = u;
      const quota = ownerLibraryLimit(d, u.id);
      need(
        quota.used < quota.limit,
        'Your ' +
          quota.tier +
          ' plan allows up to ' +
          quota.limit +
          (quota.limit === 1 ? ' library' : ' libraries') +
          '. Upgrade your plan in Settings → Platform subscription to add more.',
        403,
      );
    }
    const b = branch(d, owner, p.library, p.address, admin ? 'Active' : 'Pending');
    audit('Created library', b.name, b.id);
    if (owner.id !== u.id)
      notify(
        d,
        b.id,
        owner.id,
        'Library created',
        b.name +
          ' • Sign in with your mobile number at ' +
          (process.env.PUBLIC_URL || 'the Folio portal') +
          '.',
      );
    return { lib: b.id };
  }
  if (a === 'deleteLibrary') {
    need(admin, 'Admin only.', 403);
    const targetLib = get(d.libs, p.id);
    const lid = targetLib.id;
    const removedStudents = new Set(
      d.users.filter((x) => x.role === 'student' && x.lib === lid).map((x) => x.id),
    );
    d.libs = d.libs.filter((x) => x.id !== lid);
    d.users = d.users.filter((x) => !removedStudents.has(x.id));
    d.sessions = d.sessions.filter((s) => !removedStudents.has(s.user));
    for (const key of [
      'rooms',
      'shifts',
      'plans',
      'bookings',
      'payments',
      'visits',
      'expenses',
      'posts',
      'messages',
      'tickets',
      'locations',
      'audit',
      'mail',
      'platformPayments',
    ] as const) {
      d[key] = d[key].filter((row) => row.lib !== lid);
    }
    audit('Deleted library', targetLib.name, '');
    return { message: 'Deleted library ' + targetLib.name };
  }
  if (a === 'platformSettings') {
    need(admin, 'Admin only.', 403);
    const prev = platformConfig(d);
    const keyId = opt(p.razorpayKeyId, 120);
    const newSecret = opt(p.razorpayKeySecret, 200);
    const razorpayKeySecret = newSecret || prev.razorpayKeySecret;
    const enabled = !!p.enabled;
    if (keyId) need(/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId), 'Key ID must start with rzp_test_ or rzp_live_.');
    if (enabled) {
      need(keyId, 'Enter a Razorpay Key ID before enabling billing.');
      need(razorpayKeySecret, 'Enter a Razorpay Key Secret before enabling billing.');
    }
    const tiers = {
      Trial: 0,
      Starter: money(p.starter ?? prev.tiers.Starter / 100),
      Pro: money(p.pro ?? prev.tiers.Pro / 100),
      Enterprise: money(p.enterprise ?? prev.tiers.Enterprise / 100),
    };
    const limits = {
      Trial: num(p.limitTrial ?? prev.limits.Trial, 1, 100),
      Starter: num(p.limitStarter ?? prev.limits.Starter, 1, 100),
      Pro: num(p.limitPro ?? prev.limits.Pro, 1, 100),
      Enterprise: num(p.limitEnterprise ?? prev.limits.Enterprise, 1, 1000),
    };
    const cycleDays = num(p.cycleDays ?? prev.cycleDays, 1, 365);
    const updated = {
      id: 'billing',
      enabled,
      razorpayKeyId: keyId,
      razorpayKeySecret,
      tiers,
      limits,
      cycleDays,
      updatedAt: when(),
      updatedBy: u.name,
    };
    const idx = d.platform.findIndex((x) => x.id === 'billing');
    if (idx >= 0) d.platform[idx] = updated;
    else d.platform.push(updated);
    audit('Updated platform Razorpay settings', enabled ? 'Enabled' : 'Disabled');
    return { message: 'Platform Razorpay settings saved' };
  }
  need(l && ownBranch, 'Select an authorised library.', 403);
  if (a === 'platformCheckout') {
    staff();
    const cfg = platformConfig(d);
    need(cfg.enabled && cfg.configured, 'Platform online billing is not enabled yet. Contact the administrator.');
    const tier = one(p.tier, ['Starter', 'Pro', 'Enterprise']);
    const amount = cfg.tiers[tier];
    need(amount > 0, 'This tier has no price configured.');
    const r: Row = {
      id: id(),
      lib: l.id,
      libName: l.name,
      user: u.id,
      tier,
      days: cfg.cycleDays,
      amount,
      number: 'PL-' + token().slice(0, 8).toUpperCase(),
      state: 'Checkout',
      until: Date.now() + 1800000,
      at: when(),
    };
    d.platformPayments.push(r);
    audit('Started platform payment', tier + ' • ₹' + amount / 100);
    return { id: r.id };
  }
  if (a === 'manage') {
    need(admin, 'Admin only.', 403);
    l.status = one(p.status, ['Active', 'Suspended', 'Pending']);
    l.tier = one(p.tier, ['Trial', 'Starter', 'Pro', 'Enterprise']);
    audit('Updated branch', l.status + ' • ' + l.tier);
    return {};
  }
  need(l.status === 'Active' || admin, 'Library access is pending or suspended.', 403);
  switch (a) {
    case 'settings': {
      staff();
      const oldQr = l.qr;
      Object.assign(l, {
        name: str(p.name),
        address: str(p.address, 200),
        description: opt(p.description, 600),
        fee: money(p.fee),
        remind: num(p.remind, 1, 60),
        qr: picture(p.qr),
        chart: picture(p.chart),
        logo: picture(p.logo),
        upi: opt(p.upi),
      });
      if (oldQr !== l.qr) audit('Replaced payment QR');
      audit('Updated library settings', 'Registration ₹' + l.fee / 100);
      break;
    }
    case 'student': {
      staff();
      let v: Row;
      if (p.id) {
        v = target('users');
        need(v.role === 'student');
        if (v.gender !== p.gender && p.gender !== 'Female')
          need(
            !scoped('bookings').some(
              (b) =>
                b.user === v.id &&
                live(b) &&
                b.end >= today() &&
                desks(d, lib).find((x) => x.id === b.seat)?.reserved,
            ),
            'Transfer the student out of restricted seating first.',
          );
        const tel = phone(p.phone);
        need(!d.users.some((x) => x.id !== v.id && x.phone === tel), 'Phone already in use.');
        Object.assign(v, {
          name: str(p.name),
          phone: tel,
          email: email(p.email),
          gender: one(p.gender, ['Male', 'Female', 'Other', 'Unspecified']),
          parent: opt(p.parent),
          address: opt(p.address),
          photo: picture(p.photo),
        });
      } else v = createUser(d, p, 'student', lib);
      v.active = p.active !== false;
      if (!v.active) d.sessions = d.sessions.filter((s) => s.user !== v.id);
      audit('Saved student', v.name);
      return { id: v.id };
    }
    case 'reset': {
      staff();
      const v = target('users');
      need(v.role === 'student' && v.active);
      const code = token();
      v.reset = digest(code);
      v.resetUntil = Date.now() + 1800000;
      const url = process.env.PUBLIC_URL || '';
      if (v.email && process.env.SMTP_URL)
        d.mail.push({
          lib,
          id: id(),
          to: v.email,
          title: 'Set your Folio password',
          body: url + '/#reset=' + code,
          attempts: 0,
          next: Date.now(),
        });
      audit('Issued one-use password link', v.name);
      return { code };
    }
    case 'shift': {
      staff();
      const start = parseTimeToMinutes(p.startTime),
        end = parseTimeToMinutes(p.endTime);
      need(
        start !== null && end !== null && start < 1440 && end < 1440 && (end > start || p.overnight),
        'Set valid times and enable overnight for a next-day end.',
      );
      const v = save(d.shifts, p.id ? target('shifts') : undefined, lib, {
        name: str(p.name),
        startTime: str(p.startTime),
        endTime: str(p.endTime),
        active: !!p.active,
        overnight: !!p.overnight,
      });
      audit('Saved shift', v.name);
      break;
    }
    case 'plan': {
      staff();
      const s = get(scoped('shifts'), p.shift);
      const v = save(d.plans, p.id ? target('plans') : undefined, lib, {
        name: str(p.name),
        shift: s.id,
        days: num(p.days, 1, 730),
        price: money(p.price),
        active: !!p.active,
      });
      audit('Saved plan', v.name + ' • ₹' + v.price / 100);
      break;
    }
    case 'remove': {
      staff();
      const k = one(p.kind, [
        'plans',
        'shifts',
        'posts',
        'expenses',
        'locations',
        'rooms',
        'users',
      ] as const);
      const v = target(k);
      if (k === 'users') {
        need(v.role === 'student');
        need(
          !scoped('bookings').some((b) => b.user === v.id && live(b) && b.end >= today()),
          'End open memberships first.',
        );
        v.active = false;
        v.archived = true;
        d.sessions = d.sessions.filter((s) => s.user !== v.id);
      } else {
        if (k === 'shifts')
          need(!scoped('plans').some((x) => x.shift === v.id), 'Remove associated plans first.');
        if (k === 'rooms')
          need(
            !scoped('bookings').some(
              (b) => live(b) && b.end >= today() && v.cells.some((c: Row) => c.id === b.seat),
            ),
            'Transfer existing bookings first.',
          );
        d[k] = d[k].filter((x) => x.id !== v.id);
      }
      audit('Removed from ' + k, v.name || v.title || v.category);
      break;
    }
    case 'room': {
      staff();
      const old = p.id ? target('rooms') : undefined;
      const rows = num(p.rows, 1, 30),
        cols = num(p.cols, 1, 30);
      need(Array.isArray(p.cells) && p.cells.length === rows * cols);
      const bldg = str(p.building),
        flr = str(p.floor),
        rmName = str(p.name);
      need(
        !scoped('rooms').some(
          (x) =>
            x !== old &&
            x.building.toLowerCase() === bldg.toLowerCase() &&
            x.floor.toLowerCase() === flr.toLowerCase() &&
            x.name.toLowerCase() === rmName.toLowerCase(),
        ),
        'A room with this building, floor, and name already exists.',
        409,
      );
      const names = new Set(
        scoped('rooms')
          .filter((x) => x !== old)
          .flatMap((x) => x.cells.map((c: Row) => c.label).filter(Boolean)),
      );
      const ids = new Set();
      const cells = p.cells.map((c: Row) => {
        const type = one(c.type, [
          'Desk',
          'Empty',
          'Aisle',
          'Door',
          'Wall',
          'Water',
          'Stairs',
          'Shelves',
          'Reception',
          'Restroom',
        ]);
        if (type !== 'Desk') {
          const label = opt(c.label, 40);
          return label ? { type, label } : { type };
        }
        const label = str(c.label, 12).toUpperCase();
        need(!names.has(label), 'Duplicate desk ' + label + '.');
        names.add(label);
        const prev = old?.cells.find((x: Row) => x.id && x.id === c.id);
        const desk = {
          id: prev?.id || id(),
          type,
          label,
          reserved: !!c.reserved,
          maintenance: !!c.maintenance,
          socket: !!c.socket,
          category: one(c.category || 'Standard', ['Standard', 'Cabin', 'Locker']),
          orientation: one(c.orientation || 'SINGLE', [
            'SINGLE',
            'SINGLE_NORTH',
            'SINGLE_SOUTH',
            'SINGLE_WEST',
            'SINGLE_EAST',
            'DOUBLE_TOP',
            'DOUBLE_BOTTOM',
          ]),
        };
        need(!ids.has(desk.id), 'Duplicate desk.');
        ids.add(desk.id);
        return desk;
      });
      const room = save(d.rooms, old, lib, {
        name: rmName,
        building: bldg,
        floor: flr,
        cols,
        rows,
        cells,
      });
      if (old)
        for (const b of scoped('bookings').filter((b) => live(b) && b.end >= today())) {
          const desk = desks(d, lib).find((c) => c.id === b.seat);
          need(
            desk && !desk.maintenance && (!desk.reserved || get(d.users, b.user).gender === 'Female'),
            'Desk ' + b.label + ' has an incompatible booking. Move it first.',
          );
          b.label = desk.label;
        }
      audit('Saved room', room.name);
      return { id: room.id };
    }
    case 'toggleMaintenance': {
      staff();
      const seatId = str(p.seat, 80);
      let targetDesk: Row | undefined;
      for (const rm of scoped('rooms')) {
        const found = rm.cells.find((c: Row) => c.type === 'Desk' && c.id === seatId);
        if (found) {
          targetDesk = found;
          break;
        }
      }
      need(targetDesk, 'Desk not found.', 404);
      const nextState = !targetDesk.maintenance;
      if (nextState)
        need(
          !scoped('bookings').some((b) => b.seat === seatId && live(b) && b.end >= today()),
          'Desk ' + targetDesk.label + ' has an active or held booking. Move or cancel it first.',
          409,
        );
      targetDesk.maintenance = nextState;
      audit(
        nextState ? 'Marked desk under maintenance' : 'Cleared desk maintenance',
        targetDesk.label,
      );
      return {
        maintenance: nextState,
        message: nextState
          ? 'Desk ' + targetDesk.label + ' marked under maintenance'
          : 'Desk ' + targetDesk.label + ' is back in service',
      };
    }
    case 'book':
    case 'renew': {
      const source = a === 'renew' ? mine(target('bookings')) : null;
      if (source) need(source.state === 'Confirmed', 'Only confirmed memberships can renew.');
      const plan = get(scoped('plans'), p.plan),
        s = get(scoped('shifts'), plan.shift);
      need(plan.active && s.active, 'This plan is unavailable.');
      let user = source?.user || (student ? u.id : p.user);
      if (!student && !source && p.newStudent) {
        const pw = opt(p.studentPassword, 72) || 'WK-' + token().slice(0, 12);
        const created = createUser(
          d,
          {
            name: p.studentName,
            phone: p.studentPhone,
            email: opt(p.studentEmail, 140),
            gender: p.studentGender || 'Unspecified',
            password: pw,
            parent: opt(p.parent),
            address: opt(p.address),
          },
          'student',
          lib,
          { requireEmail: false, active: true },
        );
        if (!opt(p.studentPassword, 72)) created.password = 'disabled';
        user = created.id;
        audit('Added walk-in student', created.name);
      }
      const seat = get(desks(d, lib), source?.seat || p.seat);
      const start = source ? (source.end >= today() ? plus(source.end, 1) : today()) : date(p.start);
      need(start >= today(), 'Choose today or a future date.');
      const previous = scoped('bookings').filter((x) => x.user === user && live(x));
      if (l.fee && !previous.some((x) => x.state === 'Confirmed'))
        need(
          !previous.length,
          'Approve or decline the first registration before creating another booking.',
          409,
        );
      const registration = previous.length ? 0 : l.fee;
      const discount = student ? 0 : money(p.discount || 0);
      const lockerAmount = student ? 0 : money(p.lockerAmount || 0);
      need(discount <= plan.price + lockerAmount, 'Discount exceeds total charge.');
      const b: Row = {
        id: id(),
        lib,
        user,
        seat: seat.id,
        label: seat.label,
        plan: plan.name,
        planId: plan.id,
        shift: s.name,
        shiftId: s.id,
        startTime: s.startTime,
        endTime: s.endTime,
        start,
        end: plus(start, plan.days - 1),
        price: plan.price,
        discount,
        lockerAmount,
        registration,
        notes: opt(p.notes, 500),
        state: student ? 'Requested' : 'Confirmed',
        hold: Date.now() + 86400000,
        pass: token(),
        at: when(),
        channel: student ? 'Student' : p.newStudent ? 'Walk-in' : 'Desk',
        prior: source?.id,
        locker: opt(p.locker),
      };
      checkBooking(d, b);
      d.bookings.push(b);
      const paid = student ? 0 : money(p.paid || 0);
      if (!student && p.ref)
        need(
          !scoped('payments').some((x) => x.ref === opt(p.ref) && x.state !== 'Rejected'),
          'This reference has already been used.',
        );
      need(paid <= plan.price + lockerAmount - discount, 'Collection exceeds the balance.');
      if (paid + registration && !student) {
        const pay = receipt(
          d,
          b,
          paid + registration,
          one(p.mode, ['Cash', 'UPI', 'Card', 'Bank']),
          'Settled',
          opt(p.ref),
        );
        pay.fee = registration;
        pay.lockerAmount = lockerAmount;
      }
      notify(
        d,
        lib,
        student ? l.owner : user,
        student ? 'New seat request' : 'Membership confirmed',
        b.label + ' • ' + b.start + ' to ' + b.end,
      );
      audit(
        source ? 'Renewed membership' : 'New booking',
        seat.label +
          ' • ' +
          plan.name +
          (lockerAmount ? ' • locker ₹' + lockerAmount / 100 : '') +
          ' • discount ₹' +
          discount / 100,
      );
      return { id: b.id, userId: user };
    }
    case 'adjustBilling': {
      staff();
      const b = target('bookings');
      need(b.state === 'Confirmed', 'Only confirmed bookings can adjust billing.');
      const discount = money(p.discount ?? b.discount / 100);
      const lockerAmount = money(p.lockerAmount ?? (b.lockerAmount || 0) / 100);
      const { paid } = balance(d, b);
      const newTotal = b.price + b.registration + lockerAmount - discount;
      need(discount <= b.price + lockerAmount, 'Discount exceeds plan and locker fee.');
      need(
        newTotal >= paid,
        'Adjusted total (₹' + newTotal / 100 + ') cannot be less than already paid (₹' + paid / 100 + ').',
      );
      b.discount = discount;
      b.lockerAmount = lockerAmount;
      b.notes = opt(p.notes ?? b.notes, 500);
      b.locker = opt(p.locker ?? b.locker);
      audit(
        'Adjusted booking billing',
        b.label + ' • discount ₹' + discount / 100 + ' • locker ₹' + lockerAmount / 100,
      );
      return { message: 'Billing updated' };
    }
    case 'approve':
    case 'reject':
    case 'cancel':
    case 'transfer':
    case 'remind': {
      const b = mine(target('bookings'));
      if (a !== 'cancel' || b.state !== 'Requested') staff();
      if (a === 'remind') {
        notify(d, lib, b.user, 'Membership reminder', str(p.body, 1000));
        audit('Sent reminder', b.label);
        break;
      }
      need(live(b) && b.end >= today(), 'Booking is closed.');
      if (a === 'approve' || a === 'reject') {
        need(b.state === 'Requested');
        if (a === 'approve') checkBooking(d, b);
        b.state = a === 'approve' ? 'Confirmed' : 'Rejected';
        if (a === 'approve' && p.paid !== undefined && Number(p.paid) > 0) {
          const amt = money(p.paid);
          const { due } = balance(d, b);
          need(amt <= due, 'Collection exceeds balance due.');
          const ref = opt(p.ref);
          if (ref)
            need(
              !scoped('payments').some((x) => x.ref === ref && x.state !== 'Rejected'),
              'This reference has already been used.',
            );
          const pay = receipt(
            d,
            b,
            amt,
            one(p.mode || 'Cash', ['Cash', 'UPI', 'Card', 'Bank']),
            'Settled',
            ref,
          );
          audit('Payment on approval', pay.number + ' • ₹' + amt / 100);
        }
      } else if (a === 'cancel') {
        need(!balance(d, b).waiting, 'Reconcile pending payments before cancelling.');
        b.state = 'Cancelled';
      } else {
        const seat = get(desks(d, lib), p.seat);
        const dur = Date.parse(b.end) - Date.parse(b.start);
        if (p.start !== b.start) {
          b.start = date(p.start);
          need(b.start >= today(), 'Use a future date.');
          b.end = plus(b.start, dur / 86400000);
        }
        b.seat = seat.id;
        b.label = seat.label;
        checkBooking(d, b);
      }
      if (a === 'transfer') b.reminded = false;
      if (!live(b) || a === 'transfer')
        for (const v of scoped('visits').filter((v) => v.booking === b.id && !v.exit)) v.exit = when();
      audit('Booking • ' + a, b.label);
      notify(
        d,
        lib,
        b.user,
        'Booking update',
        b.label + ' • ' + b.state + ' • ' + b.start + ' to ' + b.end,
      );
      break;
    }
    case 'pay':
    case 'checkout': {
      const b = mine(target('bookings'));
      need(b.state === 'Confirmed', 'Confirm the booking before collection.');
      const amt = money(p.amount),
        { due, waiting } = balance(d, b);
      need(amt > 0 && amt <= due - waiting, 'Check amount and pending collections.', 409);
      const checkout = a === 'checkout';
      if (checkout)
        need(
          false,
          'Student payments are verified manually by the library owner. Razorpay is reserved for platform billing.',
          400,
        );
      const mode = checkout
        ? 'Razorpay'
        : one(p.mode, student ? ['UPI', 'Bank'] : ['Cash', 'UPI', 'Card', 'Bank']);
      const ref = opt(p.ref);
      if (student && !checkout) need(ref, 'Enter a payment reference.');
      if (ref)
        need(
          !scoped('payments').some((x) => x.ref === ref && x.state !== 'Rejected'),
          'This reference has already been used.',
        );
      const r = receipt(
        d,
        b,
        amt,
        mode,
        checkout ? 'Checkout' : student ? 'Review' : 'Settled',
        ref,
        picture(p.proof),
      );
      if (checkout) r.until = Date.now() + 1800000;
      if (student && !checkout)
        notify(d, lib, l.owner, 'Payment awaiting review', b.label + ' • ₹' + amt / 100);
      if (!student && !checkout)
        notify(d, lib, b.user, 'Payment received', r.number + ' • ₹' + amt / 100);
      audit('Payment • ' + r.state, r.number + ' • ₹' + amt / 100);
      return { id: r.id };
    }
    case 'verify': {
      staff();
      const r = target('payments');
      need(r.state === 'Review', 'Payment already reviewed.', 409);
      const b = get(scoped('bookings'), r.booking);
      if (p.accept) need(balance(d, b).due >= r.amount, 'Amount exceeds outstanding balance.');
      r.state = p.accept ? 'Settled' : 'Rejected';
      r.reviewer = u.id;
      r.reviewed = when();
      notify(d, lib, r.user, 'Payment ' + r.state.toLowerCase(), r.number + ' • ₹' + r.amount / 100);
      audit('Payment • ' + r.state, r.number);
      break;
    }
    case 'reference': {
      staff();
      const r = target('payments');
      need(!r.provider && r.state === 'Settled' && r.amount > 0, 'Only manual receipts can be edited.');
      const ref = str(p.ref, 150);
      need(
        !scoped('payments').some((x) => x.id !== r.id && x.ref === ref && x.state !== 'Rejected'),
        'Reference already used.',
      );
      audit('Updated receipt reference', r.number + ' • ' + (r.ref || 'none') + ' → ' + ref);
      r.ref = ref;
      break;
    }
    case 'refund': {
      staff();
      const r = target('payments');
      const b = get(scoped('bookings'), r.booking);
      const amt = money(p.amount);
      need(
        r.amount > 0 &&
          r.state === 'Settled' &&
          amt > 0 &&
          amt <=
            r.amount +
              scoped('payments')
                .filter((x) => x.original === r.id)
                .reduce((n, x) => n + x.amount, 0),
        'Refund exceeds this receipt.',
      );
      const refund = receipt(d, b, -amt, r.mode, 'Settled', str(p.ref));
      refund.original = r.id;
      notify(d, lib, b.user, 'Refund recorded', '₹' + amt / 100 + ' against ' + r.number);
      audit('Recorded refund', r.number + ' • ₹' + amt / 100);
      break;
    }
    case 'visit': {
      staff();
      const b = p.pass ? scoped('bookings').find((x) => x.pass === p.pass) : target('bookings');
      need(b, 'Pass not recognised.');
      const open = scoped('visits').find((x) => x.booking === b.id && !x.exit);
      if (open) {
        open.exit = when();
        open.overtime = Math.max(0, Math.floor((Date.now() - open.limit) / 60000));
        audit('Checked out', b.label);
        return { message: 'Checked out • ' + b.label };
      }
      const overnight = b.endTime <= b.startTime;
      const day =
        overnight && new Date(Date.now() + 19800000).toISOString().slice(11, 16) < b.endTime
          ? today(-1)
          : today();
      need(b.state === 'Confirmed' && day >= b.start && day <= b.end, 'Membership is not valid today.');
      const loc = p.location ? get(scoped('locations'), p.location).name : 'Front desk';
      d.visits.push({
        lib,
        id: id(),
        user: b.user,
        booking: b.id,
        entry: when(),
        day,
        shift: b.shift,
        location: loc,
        limit: Date.parse(plus(day, overnight ? 1 : 0) + 'T' + b.endTime + ':00+05:30'),
      });
      audit('Checked in', b.label);
      return { message: 'Checked in • ' + b.label };
    }
    case 'location':
      staff();
      save(d.locations, undefined, lib, { name: str(p.name) });
      audit('Added location', p.name);
      break;
    case 'expense': {
      staff();
      const amount = money(p.amount);
      need(amount > 0, 'Amount must be positive.');
      save(d.expenses, p.id ? target('expenses') : undefined, lib, {
        date: date(p.date),
        category: str(p.category),
        title: str(p.title),
        amount,
        actor: u.name,
      });
      audit('Saved expense', p.title + ' • ₹' + amount / 100);
      break;
    }
    case 'post': {
      staff();
      const kind = one(p.kind, ['Banner', 'Notice', 'Rule']);
      const image = picture(p.image);
      need(kind !== 'Banner' || image, 'Add a banner image.');
      save(d.posts, p.id ? target('posts') : undefined, lib, {
        kind,
        title: str(p.title),
        body: opt(p.body, 1500),
        image,
        active: !!p.active,
      });
      audit('Published content', p.title);
      break;
    }
    case 'send': {
      staff();
      const list = scoped('users').filter(
        (v) =>
          v.active &&
          v.role === 'student' &&
          (p.all || (Array.isArray(p.recipients) && p.recipients.includes(v.id))),
      );
      need(list.length, 'Choose at least one recipient.');
      for (const v of list) notify(d, lib, v.id, str(p.title), str(p.body, 1500));
      audit('Sent message', list.length + ' students • ' + p.title);
      break;
    }
    case 'ticket': {
      need(student);
      save(d.tickets, undefined, lib, {
        user: u.id,
        title: str(p.title),
        category: str(p.category),
        body: str(p.body, 1200),
        state: 'Open',
      });
      notify(d, lib, l.owner, 'New support request', p.title);
      audit('Opened support request');
      break;
    }
    case 'resolve': {
      staff();
      const r = target('tickets');
      need(r.state === 'Open');
      r.reply = str(p.reply, 1200);
      r.state = 'Resolved';
      r.resolver = u.name;
      r.resolved = when();
      notify(d, lib, r.user, r.title, r.reply);
      audit('Resolved support request');
      break;
    }
    default:
      need(false, 'Unknown operation.', 404);
  }
  return {};
}
