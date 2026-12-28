import { id, type Data, type Row } from './store.ts';
import { createUser, receipt, branch } from './actions.ts';
import { today, token, notify } from './core.ts';
export function seed(d: Data) {
  const owner = createUser(
    d,
    {
      name: 'Aarav Deshmukh',
      phone: '9876543210',
      email: 'owner@banyan.example',
      password: 'owner123',
    },
    'owner',
  );
  const admin = createUser(
    d,
    {
      name: 'Platform Admin',
      phone: '9999999999',
      email: 'admin@folio.example',
      password: 'admin123',
    },
    'admin',
  );
  owner.sample = true;
  admin.sample = true;
  const l = branch(d, owner, 'Banyan Reading Room', 'Model Colony, Pune'),
    lib = l.id;
  Object.assign(l, {
    code: 'LIB-7890',
    fee: 10000,
    tier: 'Pro',
    subscriptionUntil: today(25),
    description:
      'A quiet place for focused study, with individual desks, lockers and a reference corner.',
  });
  const names = [
    'Rohan Verma',
    'Ananya Kulkarni',
    'Meera Shah',
    'Sahil Joshi',
    'Kabir Patil',
    'Neha Rao',
    'Ishaan More',
    'Aditi Nair',
    'Aryan Jain',
    'Riya Singh',
    'Nikhil Pawar',
    'Sara Khan',
    'Dev Jadhav',
    'Ira Kulkarni',
    'Aniket Shinde',
    'Manasi Desai',
    'Maya Kale',
    'Vedant Roy',
    'Tejas Sen',
    'Samira Patel',
    'Anuj Kadam',
    'Gauri Shah',
    'Mahesh Rao',
    'Sana Ali',
    'Ravi Joshi',
    'Kiran More',
    'Amit Khatri',
    'Shruti Jain',
    'Yash Singh',
    'Tanvi Verma',
    'Adi Roy',
    'Vini Desai',
    'Jay Patil',
    'Tara Sharma',
    'Sam More',
    'Pooja Rao',
    'Virat Pawar',
    'Vidya Kapoor',
    'Kunal Mane',
    'Nisha Jadhav',
    'Raj Patil',
    'Namrata Shah',
    'Sanket More',
    'Kiara Nair',
    'Ashwin Jagtap',
    'Uma Singh',
    'Sanjay Kale',
    'Anita Paul',
  ];
  const first = createUser(
    d,
    {
      name: names[0],
      phone: '9123456780',
      email: 'rohan@banyan.example',
      password: 'student123',
      gender: 'Male',
    },
    'student',
    lib,
  );
  const users = [
    first,
    ...names.slice(1).map((name, i) => ({
      ...first,
      name,
      id: id(),
      phone: String(9000000001 + i),
      email: 'student' + (i + 2) + '@banyan.example',
      emailVerified: true,
      gender: i % 2 ? 'Male' : 'Female',
      created: today(-i - 2),
      password: 'disabled',
    })),
  ];
  d.users.push(...users.slice(1));
  const rooms = ['Quiet Hall', 'Window Hall', 'Study Cabins'].map((name, n) => {
    let count = 0;
    const cells = Array.from({ length: 36 }, (_, i) => {
      const row = Math.floor(i / 9);
      if (i % 9 === 4) return i === 31 ? { type: 'Door', label: 'Entry' } : { type: 'Aisle' };
      count++;
      return {
        type: 'Desk',
        id: id(),
        label: 'ABC'[n] + String(count).padStart(2, '0'),
        reserved: count >= 30,
        maintenance: count === 28 && n !== 1,
        socket: true,
        category: n === 2 ? 'Cabin' : count % 5 === 0 ? 'Locker' : 'Standard',
        orientation:
          row === 1 ? 'DOUBLE_TOP' : row === 2 ? 'DOUBLE_BOTTOM' : row === 0 ? 'SINGLE_NORTH' : 'SINGLE_SOUTH',
      };
    });
    return {
      lib,
      id: id(),
      building: 'Banyan',
      floor: n === 0 ? 'Ground floor' : 'First floor',
      name,
      cols: 9,
      rows: 4,
      cells,
    };
  });
  d.rooms.push(...rooms);
  const shifts = ['Morning', 'Afternoon', 'Evening'].map((name, i) => ({
    id: id(),
    name,
    startTime: ['06:00', '12:00', '17:00'][i],
    endTime: ['12:00', '17:00', '23:00'][i],
    active: true,
    lib,
  }));
  d.shifts.push(...shifts);
  shifts.forEach((s, i) =>
    [30, 90].forEach((days) =>
      d.plans.push({
        id: id(),
        name: days === 30 ? 'Monthly' : 'Quarterly',
        price: (800 + 100 * i) * (days === 30 ? 100 : 260),
        days,
        shift: s.id,
        lib,
        active: true,
      }),
    ),
  );
  const stamp = (off: number, k: number) =>
    new Date(Date.parse(today(off) + 'T09:00:00+05:30') + k * 65000).toISOString();
  const seats = rooms.flatMap((r) =>
    r.cells.filter((c) => c.type === 'Desk' && !c.maintenance && !c.reserved),
  ) as Row[];
  for (let i = 0; i < 45; i++) {
    const user = users[i].id,
      s = shifts[i % 3],
      seat = seats[(i * 7) % seats.length],
      price = d.plans[2 * (i % 3)].price;
    const age = [
      0, 3, 1, 5, 2, 6, 0, 6, 2, 2, 3, 4, 0, 0, 1, 6, 1, 5, 1, 3, 2, 1, 2, 6, 3, 2, 4, 0, 0, 1, 4, 4, 5,
      0, 2, 3, 4, 4, 26, 28, 27, 28, 0, 0, 0,
    ][i];
    const b: Row = {
      id: id(),
      lib,
      user,
      seat: seat.id,
      label: seat.label,
      planId: d.plans[2 * (i % 3)].id,
      plan: 'Monthly',
      shift: s.name,
      shiftId: s.id,
      startTime: s.startTime,
      endTime: s.endTime,
      start: today(-age),
      end: today(29 - age),
      price,
      discount: 0,
      registration: 0,
      notes: '',
      state: i >= 42 ? 'Requested' : 'Confirmed',
      hold: Date.now() + 86400000,
      pass: token(),
      at: stamp(-age, i),
      channel: i >= 42 ? 'Student' : 'Desk',
    };
    d.bookings.push(b);
    if (i >= 42) continue;
    const amount = i % 7 === 0 ? price - 30000 : price;
    const r = receipt(
      d,
      b,
      amount,
      ['UPI', 'Cash', 'Card'][i % 3],
      i === 3 || i === 9 ? 'Review' : 'Settled',
      'TEST-' + i,
    );
    r.at = stamp(-age, i);
    r.number = 'FR-' + (1021 + i);
    if (i > 0 && i < 7)
      d.visits.push({
        id: id(),
        lib,
        user,
        booking: b.id,
        day: today(),
        entry: stamp(0, i),
        shift: s.name,
        location: 'Front desk',
        limit: Date.parse(today() + 'T' + s.endTime + ':00+05:30'),
      });
  }
  d.locations.push({ id: id(), lib, name: 'Front desk' });
  d.expenses.push({
    id: id(),
    lib,
    category: 'Utilities',
    title: 'Reading room electricity',
    amount: 260000,
    date: today(-2),
    actor: owner.name,
  });
  d.posts.push(
    {
      id: id(),
      lib,
      kind: 'Rule',
      title: 'Quiet hours',
      body: 'Take calls outside the study halls and keep devices on silent.',
      active: true,
      at: stamp(-10, 0),
    },
    {
      id: id(),
      lib,
      kind: 'Notice',
      title: 'Extended study hours',
      body: 'The evening shift is open until 11 pm. Please show your pass on arrival.',
      active: true,
      at: stamp(-1, 0),
    },
  );
  notify(
    d,
    lib,
    first.id,
    'Welcome to Banyan',
    'Your entry pass is ready. Show the QR at the front desk.',
    false,
  );
  d.platform.push({
    id: 'billing',
    enabled: true,
    razorpayKeyId: 'rzp_test_PREVIEWONLY',
    razorpayKeySecret: 'preview_secret_disabled',
    cycleDays: 30,
    tiers: {
      Trial: 0,
      Starter: 49900,
      Pro: 99900,
      Enterprise: 249900,
    },
    updatedAt: stamp(-5, 0),
    updatedBy: admin.name,
  });
  d.platformPayments.push(
    {
      id: id(),
      lib,
      libName: l.name,
      user: owner.id,
      tier: 'Pro',
      days: 30,
      amount: 99900,
      number: 'PL-PRV1002',
      state: 'Settled',
      ref: 'plink_preview_002',
      at: stamp(-5, 0),
      paidAt: stamp(-5, 0),
    },
    {
      id: id(),
      lib,
      libName: l.name,
      user: owner.id,
      tier: 'Starter',
      days: 30,
      amount: 49900,
      number: 'PL-PRV0901',
      state: 'Settled',
      ref: 'plink_preview_001',
      at: stamp(-35, 0),
      paidAt: stamp(-35, 0),
    },
  );
  notify(
    d,
    lib,
    owner.id,
    'New admissions',
    'Three students have requested seats. Review their requests in Bookings.',
    false,
  );
}
