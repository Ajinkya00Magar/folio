// Read the supplied version 1 MongoDB schemas without creating collections or indexes.
import mongoose from 'mongoose';
import { Admission } from './models/Admission.ts';
import { Library } from './models/Library.ts';
import { Seat } from './models/Seat.ts';
import { RoomMatrix } from './models/RoomMatrix.ts';
import { Shift } from './models/Shift.ts';
import { FeeReceipt } from './models/FeeReceipt.ts';
import { User } from './models/User.ts';
import { open, run, close, id, type Row } from './store.ts';
import { token, need, plus, when } from './core.ts';
import { createUser } from './actions.ts';
const uri = process.env.LEGACY_MONGODB_URI;
need(uri, 'Set LEGACY_MONGODB_URI to a read-only copy of your previous database.');
const day = (x: Date) => new Date(+x + 19800000).toISOString().slice(0, 10);
const paise = (x: number) => Math.round((x || 0) * 100);
await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
try {
  const [users, libs, seats, matrices, shifts, admissions, receipts] = await Promise.all([
    User.find().lean(),
    Library.find().lean(),
    Seat.find().lean(),
    RoomMatrix.find().lean(),
    Shift.find().lean(),
    Admission.find().lean(),
    FeeReceipt.find().lean(),
  ]);
  need(libs.length > 0, 'No legacy libraries found.');
  await open();
  const counts = await run(true, (d) => {
    need(
      !Object.values(d).some((rows) => rows.length),
      'Destination must be empty. Set FOLIO_DB or MONGODB_URI to a new database.',
    );
    for (const u of users) {
      const lid =
        u.libraryId || admissions.find((b) => String(b.studentId) === String(u._id))?.libraryId;
      d.users.push({
        id: String(u._id),
        name: u.name,
        role: u.role === 'STUDENT' ? 'student' : u.role === 'SUPER_ADMIN' ? 'admin' : 'owner',
        phone: u.phone,
        email: u.email || '',
        lib: u.role === 'STUDENT' && lid ? String(lid) : undefined,
        password: u.passwordHash,
        created: day(u.createdAt),
        gender: 'Unspecified',
        active: u.isActive && u.role !== 'STAFF',
      });
    }
    if (!d.users.some((x) => x.role === 'admin'))
      createUser(
        d,
        { phone: process.env.ADMIN_PHONE, name: 'Folio Admin', password: process.env.ADMIN_PASSWORD },
        'admin',
      );
    for (const l of libs) {
      const lib = String(l._id);
      d.libs.push({
        id: lib,
        owner: String(l.ownerId),
        name: l.name,
        description: l.description,
        address: [l.address.street, l.address.city, l.address.state, l.address.pincode].join(', '),
        code: l.uniqueCode,
        status: l.status === 'ACTIVE' ? 'Active' : l.status === 'PENDING' ? 'Pending' : 'Suspended',
        fee: 0,
        remind: 3,
        tier:
          l.subscriptionPlan === 'ENTERPRISE'
            ? 'Enterprise'
            : l.subscriptionPlan === 'PRO'
              ? 'Pro'
              : l.subscriptionPlan === 'STARTER'
                ? 'Starter'
                : 'Trial',
        created: day(l.createdAt),
      });
      for (const text of l.rules || [])
        d.posts.push({
          id: id(),
          title: 'Library rule',
          kind: 'Rule',
          lib,
          active: true,
          body: text,
          at: when(),
        });
      const groups = new Map<string, typeof seats>();
      for (const s of seats.filter((x) => String(x.libraryId) === lib && x.isActive)) {
        const k = [s.buildingWing, s.floorName, s.hallName].join('|');
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(s);
      }
      for (const group of groups.values()) {
        const first = group[0],
          building = first.buildingWing,
          floor = first.floorName,
          name = first.hallName;
        const layout = matrices.find(
          (m) => String(m.libraryId) === lib && m.buildingName === building && m.roomName === name,
        );
        const cols = Math.max(layout?.totalCols || 1, ...group.map((s) => s.column)),
          rows = Math.max(layout?.totalRows || 1, ...group.map((s) => s.row));
        need(
          cols <= 24 && rows <= 24,
          'Room exceeds 24 × 24. Split it into smaller rooms before import.',
        );
        const cells: any[] = Array.from({ length: cols * rows }, () => ({ type: 'Aisle' }));
        for (const c of layout?.grid || []) {
          const i = c.row * cols + c.col;
          if (i >= 0 && i < cells.length)
            cells[i] = {
              type:
                (
                  {
                    DOOR: 'Door',
                    WALL: 'Wall',
                    WATER: 'Water',
                    RECEPTION: 'Reception',
                    RESTROOM: 'Restroom',
                    STAIRS: 'Stairs',
                    BOOKSHELF: 'Shelves',
                  } as Record<string, string>
                )[c.facilityType || c.type] || 'Aisle',
            };
        }
        for (const seat of group) {
          const i = (seat.row - 1) * cols + seat.column - 1;
          need(
            cells[i] && cells[i].type !== 'Desk',
            'Resolve duplicate or invalid legacy desk coordinates first.',
          );
          cells[i] = {
            type: 'Desk',
            id: String(seat._id),
            label: seat.seatNumber,
            reserved: seat.category === 'GIRLS_ONLY',
            category:
              seat.category === 'PREMIUM_CABIN'
                ? 'Cabin'
                : seat.category === 'WITH_LOCKER'
                  ? 'Locker'
                  : 'Standard',
            maintenance: seat.isUnderMaintenance,
            socket: seat.hasSocket,
          };
        }
        d.rooms.push({ lib, id: id(), building, floor, name, cols, rows, cells });
      }
    }
    for (const s of shifts) {
      const lib = String(s.libraryId),
        shift = String(s._id);
      d.shifts.push({
        lib,
        id: shift,
        name: s.name,
        startTime: s.startTime,
        endTime: s.endTime,
        active: s.isActive,
        overnight: s.endTime <= s.startTime,
      });
      d.plans.push({
        id: id(),
        lib,
        name: 'Monthly',
        shift,
        days: 30,
        price: paise(s.monthlyFee),
        active: s.isActive,
      });
      if (s.quarterlyFee)
        d.plans.push({
          id: id(),
          lib,
          name: 'Quarterly',
          shift,
          days: 90,
          price: paise(s.quarterlyFee),
          active: s.isActive,
        });
    }
    for (const a of admissions) {
      const lib = String(a.libraryId),
        user = String(a.studentId),
        seat = String(a.seatId),
        shiftId = String(a.shiftId);
      const s = d.shifts.find((x) => x.id === shiftId),
        student = d.users.find((x) => x.id === user);
      need(
        s && s.lib === lib && student?.lib === lib,
        'Unmatched student or shift. Resolve multi-library student accounts before import.',
      );
      const b: Row = {
        id: String(a._id),
        lib,
        user,
        seat,
        shiftId,
        label: seats.find((x) => String(x._id) === seat)?.seatNumber || 'Archived',
        planId: d.plans.find((p) => p.shift === shiftId)?.id,
        plan: 'Legacy',
        shift: s.name,
        startTime: s.startTime,
        endTime: s.endTime,
        start: day(a.startDate),
        end: plus(day(a.endDate), -1),
        state:
          a.status === 'CANCELLED'
            ? 'Cancelled'
            : a.status === 'PENDING_APPROVAL'
              ? 'Requested'
              : 'Confirmed',
        hold: Date.now() + 86400000,
        pass: token(),
        channel: 'Import',
        price: paise(a.totalBilled ?? a.monthlyFee),
        discount: paise(a.discountAmount),
        registration: 0,
        locker: a.lockerNumber,
        notes: a.notes,
        at: a.createdAt.toISOString(),
      };
      d.bookings.push(b);
    }
    for (const r of receipts) {
      const b = d.bookings.find((b) => b.id === String(r.admissionId));
      need(
        b && b.user === String(r.studentId) && b.lib === String(r.libraryId),
        'Receipt does not match a booking.',
      );
      d.payments.push({
        id: String(r._id),
        booking: b.id,
        lib: b.lib,
        user: b.user,
        number: r.receiptNumber,
        mode: { CASH: 'Cash', UPI: 'UPI', BANK_TRANSFER: 'Bank', CARD: 'Card', ONLINE: 'Online' }[
          r.paymentMode
        ],
        amount: paise(r.paidAmount),
        ref: r.transactionReference || '',
        at: r.paymentDate.toISOString(),
        state:
          r.verificationStatus === 'PENDING_VERIFICATION'
            ? 'Review'
            : r.verificationStatus === 'REJECTED'
              ? 'Rejected'
              : 'Settled',
      });
    }
    return {
      libraries: d.libs.length,
      users: d.users.length,
      rooms: d.rooms.length,
      bookings: d.bookings.length,
      receipts: d.payments.length,
    };
  });
  console.log('Imported to the new Folio store. Reconcile balances and dates before use.', counts);
} finally {
  await mongoose.disconnect();
  await close();
}
