import { useState } from 'react';
import {
  Armchair,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Users,
  Wallet,
  IndianRupee,
  Clock3,
  Plus,
  QrCode,
  Eye,
  EyeOff,
  CheckCircle2,
  Banknote,
  Receipt,
  Landmark,
  Building2,
  CalendarClock,
  ChevronRight,
} from 'lucide-react';
import { useApp, Title, Btn, Person, fmt, iso, add, sum, sorted, cash, Grid, Badge, Empty } from './ui';
export function metrics(d) {
  const date = d.today;
  const payments = d.payments.filter((x) => x.state === 'Settled');
  const bookings = d.bookings.filter((b) => b.status === 'Active');
  const ending = bookings.filter(
    (b) =>
      b.end <= add(date, d.lib.remind) &&
      !d.bookings.some(
        (x) => x.prior === b.id && ['Upcoming', 'Requested', 'Active'].includes(x.status),
      ),
  );
  const desks = d.rooms.flatMap((r) => r.cells.filter((c) => c.type === 'Desk'));
  const n = new Set(bookings.map((b) => b.seat)).size;
  const held = new Set(
    d.bookings
      .filter(
        (b) => b.status === 'Requested' && b.start <= date && !bookings.some((v) => v.seat === b.seat),
      )
      .map((b) => b.seat),
  ).size;
  const locked = desks.filter((x) => x.maintenance).length;
  const due = d.bookings.filter((x) => x.due > 0);
  return { date, payments, bookings, ending, desks, n, locked, held, due };
}
function Stats({ list }) {
  return (
    <section className="stats">
      {list.map(([Icon, title, value, note, tone, click]) => (
        <button key={title} onClick={click} disabled={!click}>
          <div className="row">
            <i className={'tile ' + tone}>
              <Icon size={18} />
            </i>
            {title}
            {click && <ArrowUpRight size={15} />}
          </div>
          <strong>{value}</strong>
          <small>{note}</small>
        </button>
      ))}
    </section>
  );
}
function Chart({ masked = false }) {
  const { d } = useApp(),
    [days, N] = useState(7),
    [hover, H] = useState(-1);
  const { payments } = metrics(d);
  const data = Array.from({ length: days }, (_, i) => {
    const date = add(d.today, i - days + 1);
    return {
      date,
      value: sum(
        payments.filter((x) => iso(x.at) === date),
        (p) => p.amount,
      ),
    };
  });
  const max = Math.max(100, ...data.map((x) => x.value)),
    min = Math.min(0, ...data.map((x) => x.value)),
    step = Math.ceil((max - min) / 40000) * 10000,
    base = Math.floor(min / step) * step,
    top = Math.ceil(max / step) * step;
  const x = (i) => (i * 600) / (days - 1),
    y = (v) => 155 - ((v - base) / (top - base)) * 145;
  const pts = data.map(({ value }, i) => [x(i), y(value)]);
  const path = pts.reduce(
    (s, [xx, yy], i) =>
      i
        ? s +
          ' C' +
          (xx + x(i - 1)) / 2 +
          ' ' +
          pts[i - 1][1] +
          ' ' +
          (xx + x(i - 1)) / 2 +
          ' ' +
          yy +
          ' ' +
          xx +
          ' ' +
          yy
        : 'M0 ' + yy,
    '',
  );
  return (
    <section className="card chart">
      <div className="between">
        <h2>Collections</h2>
        <select
          aria-label="Report period"
          value={days}
          onChange={(e) => {
            N(+e.target.value);
            H(-1);
          }}
        >
          {[7, 14, 30].map((x) => (
            <option key={x} value={x}>
              Last {x} days
            </option>
          ))}
        </select>
      </div>
      <div className="total">{masked ? '₹ •••••' : cash(sum(data, (x) => x.value))}</div>
      {masked ? (
        <Empty>Amounts hidden</Empty>
      ) : (
        <div className="plot" onMouseLeave={() => H(-1)}>
          {Array.from({ length: 1 + (top - base) / step }, (_, i) => (
            <div key={i} style={{ top: y(top - i * step) }} className="tick">
              <span>{cash(top - i * step)}</span>
            </div>
          ))}
          <svg
            viewBox="0 0 600 160"
            preserveAspectRatio="none"
            role="img"
            aria-label="Daily net payments"
          >
            <defs>
              <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#58997a" stopOpacity=".26" />
                <stop offset="1" stopColor="#58997a" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <path d={path + ' L600 155 H0Z'} fill="url(#ink)" />
            <path
              d={path}
              stroke="#287457"
              strokeWidth="2.6"
              vectorEffect="non-scaling-stroke"
              fill="none"
            />
          </svg>
          {data.map((v, i) => (
            <button
              key={v.date}
              aria-label={fmt(v.date) + ' ' + cash(v.value)}
              style={{ left: (i / (days - 1)) * 100 + '%', width: Math.min(12, 100 / days) + '%' }}
              onMouseEnter={() => H(i)}
              onFocus={() => H(i)}
              onBlur={() => H(-1)}
              onClick={() => H(i)}
            >
              {(days === 7 || i === hover || i === days - 1) && <i style={{ top: y(v.value) }} />}
              {(i % (days === 7 ? 1 : days === 14 ? 3 : 6) === 0 || (i === days - 1 && days !== 14)) && (
                <span>{fmt(v.date)}</span>
              )}
              {i === hover && <b style={{ top: y(v.value) - 40 }}>{cash(v.value)}</b>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
function Usage() {
  const { d, go } = useApp();
  const { n, locked, held, desks } = metrics(d),
    total = desks.length,
    free = total - n - locked - held;
  const parts = [
    ['Booked', n, '#205f49'],
    ['Available', free, '#a6c4ae'],
    ['On hold', held, '#d6a05c'],
    ['Maintenance', locked, '#e0dfd8'],
  ];
  let a = 0;
  const color = parts
    .map(([, v, c]) => {
      const start = a;
      a += (360 * v) / (total || 1);
      return c + ' ' + start + 'deg ' + a + 'deg';
    })
    .join(',');
  return (
    <section className="card usage">
      <div className="between">
        <h2>Seat occupancy</h2>
        <Btn kind="plain" icon={ArrowUpRight} title="Open seats" onClick={() => go('Seat map')} />
      </div>
      <div className="util">
        <div className="ring" style={{ background: total ? 'conic-gradient(' + color + ')' : '#eee' }}>
          <div>
            <strong>{Math.round((n / (total || 1)) * 100)}%</strong>
            <small>Booked</small>
          </div>
        </div>
        <div className="keys">
          {parts.map(([name, val, col]) => (
            <div className="row" key={name}>
              <i style={{ background: col }} />
              {name}
              <b>{val}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="between bottom">
        <span>Across {d.rooms.length} rooms today</span>
        <button className="link" onClick={() => go('Seat map')}>
          Seat map <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
}
function Heading({ title, page }) {
  const { go } = useApp();
  return (
    <div className="between pad">
      <h2>{title}</h2>
      <button className="link" onClick={() => go(page)}>
        View all <ArrowRight size={14} />
      </button>
    </div>
  );
}
export function Home() {
  const { d, student, go, open, admin } = useApp(),
    [mask, hide] = useState(false);
  const { date, payments, bookings, due, ending, desks, n } = metrics(d);
  if (student) return <StudentHome />;
  const pending = d.bookings.filter((b) => b.status === 'Requested'),
    review = d.payments.filter((x) => x.state === 'Review'),
    tickets = d.tickets.filter((x) => x.state === 'Open');
  const actions = [
    [CalendarClock, 'Memberships ending soon', ending.length, 'Bookings', 'Expiring'],
    [Users, 'Seat requests', pending.length, 'Bookings', 'Requested'],
    [Receipt, 'Payments to verify', review.length, 'Payments', 'Review'],
    [Clock3, 'Open enquiries', tickets.length, 'Support', 'Open'],
  ];
  const paid = payments.filter((x) => iso(x.at) === date);
  const list = [
    [
      Users,
      'Students',
      d.students.filter((s) => s.active).length,
      bookings.length + ' active bookings',
      'green',
      () => go('Students'),
    ],
    [
      Armchair,
      'Desks booked',
      n + ' / ' + desks.length,
      'Across all shifts today',
      'clay',
      () => go('Seat map'),
    ],
    [
      Wallet,
      'Collected today',
      mask ? '₹ •••••' : cash(sum(paid, (x) => x.amount)),
      paid.length + ' settled transactions',
      'sage',
      () => go('Payments'),
    ],
    [
      Clock3,
      'Outstanding',
      mask ? '₹ •••••' : cash(sum(due, (b) => b.due)),
      due.length + ' unpaid bookings',
      'gold',
      () => go('Payments', 'Due'),
    ],
  ];
  return (
    <>
      <Title
        title="Overview"
        sub={
          new Date(date).toLocaleDateString('en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }) +
          '  ·  ' +
          d.lib.name
        }
      >
        <Btn
          kind="plain"
          icon={mask ? Eye : EyeOff}
          title="Toggle amounts"
          onClick={() => hide(!mask)}
        />
        <Btn icon={Users} onClick={() => open('student')}>
          Add student
        </Btn>
        <Btn icon={Plus} kind="primary" onClick={() => open('book')}>
          New booking
        </Btn>
      </Title>
      {admin && (
        <div className="hint">
          <button className="link" onClick={() => go('Libraries')}>
            Manage all libraries <ArrowRight size={16} />
          </button>
        </div>
      )}
      {!desks.length && (
        <div className="hint">
          Set up your first room in Seat map, then add a shift and a price plan.{' '}
          <button className="link" onClick={() => go('Seat map')}>
            Set up seats
          </button>
        </div>
      )}
      <Stats list={list} />
      <div className="split">
        <Chart masked={mask} />
        <Usage />
      </div>
      <div className="split">
        <section className="card flush">
          <Heading title="Recent bookings" page="Bookings" />
          <Grid
            compact
            rows={sorted(d.bookings).slice(0, 4)}
            onRow={(b) => open('detail', b)}
            cols={[
              ['Student', (b) => <Person id={b.user} sub={b.shift + ' shift'} />],
              ['Desk', (b) => <b>{b.label}</b>],
              ['End date', (b) => fmt(b.end)],
              ['Status', (b) => <Badge>{b.status}</Badge>],
              [
                '',
                (b) => (
                  <Btn
                    kind="plain"
                    title="View booking"
                    icon={ChevronRight}
                    onClick={() => open('detail', b)}
                  />
                ),
              ],
            ]}
          />
        </section>
        <section className="card">
          <h2>Needs attention</h2>
          <div className="todo">
            {actions.map(([I, k, c, p, f]) => (
              <button key={k} onClick={() => go(p, f)}>
                <I size={17} />
                {k}
                <b>{c}</b>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
function StudentHome() {
  const { d, go, open } = useApp(),
    { bookings, due, payments } = metrics(d),
    b = bookings[0];
  return (
    <>
      <section className="student-hero">
        <div>
          <small>{b ? '● ACTIVE RESERVATION PASS' : 'STUDY LIBRARY'}</small>
          <h1>{b ? 'Desk ' + b.label : 'Hello, ' + d.me.name.split(' ')[0]}</h1>
          <p>
            {b
              ? b.shift + ' (' + b.startTime + ' – ' + b.endTime + ') · Valid until ' + fmt(b.end, true)
              : d.lib.name + ' · ' + d.lib.address}
          </p>
        </div>
        <div className="row wrap">
          {b ? (
            <Btn icon={QrCode} onClick={() => open('pass', b)}>
              Entry QR Pass
            </Btn>
          ) : (
            <Btn kind="primary" icon={Plus} onClick={() => open('book')}>
              Book a desk
            </Btn>
          )}
        </div>
      </section>
      <Stats
        list={[
          [
            IndianRupee,
            'Total Paid',
            cash(sum(payments, (p) => p.amount)),
            'After refunds',
            'sage',
            () => go('Payments'),
          ],
          [
            Clock3,
            'Pending Due',
            cash(sum(due, (x) => x.due)),
            due.length ? due.length + ' unpaid booking' + (due.length === 1 ? '' : 's') : 'All settled',
            due.length ? 'clay' : 'green',
            () => go('Payments', 'Due'),
          ],
          [
            Armchair,
            'Desk Status',
            b ? '#' + b.label : 'No desk',
            b ? b.status : 'Pick a desk',
            'gold',
            () => (b ? open('detail', b) : go('Seat map')),
          ],
        ]}
      />
      <div className="qa-grid">
        <button type="button" className="qa-tile" onClick={() => go('Seat map')}>
          <Armchair size={22} />
          <div>
            <b>Interactive Floor</b>
            <small>Pick your desk & pod</small>
          </div>
        </button>
        <button type="button" className="qa-tile" onClick={() => go('Explore libraries')}>
          <CalendarDays size={22} />
          <div>
            <b>Find Libraries</b>
            <small>Join, switch, or leave branch</small>
          </div>
        </button>
        <button
          type="button"
          className="qa-tile"
          onClick={() => (b ? open('pass', b) : go('Entry pass'))}
        >
          <QrCode size={22} />
          <div>
            <b>Gate QR Pass</b>
            <small>Show pass at entrance</small>
          </div>
        </button>
        <button type="button" className="qa-tile" onClick={() => go('My membership')}>
          <Users size={22} />
          <div>
            <b>My Membership</b>
            <small>Profile, security & privacy</small>
          </div>
        </button>
      </div>
      <section className="card flush">
        <Heading title="From the library" page="Notice board" />
        {sorted(d.posts)
          .slice(0, 3)
          .map((x) => (
            <div className="post pad" key={x.id}>
              {x.image && <img src={x.image} alt={x.title} />}
              <b>{x.title}</b>
              <p>{x.body}</p>
            </div>
          ))}
        {!d.posts.length && <Empty />}
      </section>
    </>
  );
}
export function Network() {
  const { d, open, act, switchBranch } = useApp(),
    xs = d.summary,
    adminLibs = xs.filter((x) => x.isAdminOwned),
    ownerLibs = xs.filter((x) => !x.isAdminOwned),
    pps = d.platformPayments || [];
  const cols = [
    [
      'Library',
      (x) => (
        <>
          <b>{x.name}</b>
          <small>{x.address}</small>
        </>
      ),
      (x) => x.name,
    ],
    ['Owner', (x) => (x.isAdminOwned ? x.owner + ' (Admin)' : x.owner), (x) => x.owner],
    ['Phone', (x) => x.phone],
    ['Students', (x) => x.students],
    ['Seats', (x) => x.seats],
    ['Plan', (x) => x.tier],
    ['Status', (x) => <Badge>{x.status}</Badge>, (x) => x.status],
    [
      'Actions',
      (x) => (
        <div className="row wrap">
          <Btn onClick={() => switchBranch(x.id)}>Open</Btn>
          <Btn onClick={() => open('manage', x)}>Manage</Btn>
          <Btn
            kind="danger"
            onClick={() =>
              open('confirm', x, {
                op: 'deleteLibrary',
                title: 'Delete library',
                label:
                  'Permanently delete "' +
                  x.name +
                  '" along with its rooms, shifts, plans, student accounts, bookings, and payment records? The owner/admin login account will be kept.',
              })
            }
          >
            Delete
          </Btn>
        </div>
      ),
    ],
  ];
  return (
    <>
      <Title title="Libraries" sub="Platform administration">
        <Btn icon={Banknote} onClick={() => open('platformBilling', d.platform || {})}>
          Razorpay & billing
        </Btn>
        <Btn kind="primary" icon={Plus} onClick={() => open('newLibrary')}>
          Add library
        </Btn>
      </Title>
      <div className="hint">
        Platform Razorpay billing:{' '}
        <b>{d.platform?.enabled && d.platform?.configured ? 'Enabled' : 'Not enabled'}</b>
        {d.platform?.razorpayKeyId ? ' · Key ' + d.platform.razorpayKeyId : ''}
        {d.platform?.limits
          ? ' · Library limits: Trial ' +
            d.platform.limits.Trial +
            ' · Starter ' +
            d.platform.limits.Starter +
            ' · Pro ' +
            d.platform.limits.Pro +
            ' · Enterprise ' +
            d.platform.limits.Enterprise +
            ' · Admin: Unlimited'
          : ''}
      </div>
      <Stats
        list={[
          [Landmark, 'My libraries', adminLibs.length, 'Admin-owned · Unlimited', 'green'],
          [
            Users,
            'Owner libraries',
            ownerLibs.length,
            ownerLibs.filter((x) => x.status === 'Pending').length + ' pending approval',
            'sage',
          ],
          [Armchair, 'Capacity', sum(xs, (x) => x.seats), 'Total desks', 'gold'],
          [Banknote, 'Collections', cash(sum(xs, (x) => x.net)), 'After refunds', 'clay'],
        ]}
      />
      {!xs.length && (
        <div className="card stack">
          <h2>No libraries yet</h2>
          <p>
            Your clean database is ready. Click <b>Add library</b> (or have a library owner
            register and verify their email OTP) to unlock <b>Overview</b>, <b>Seat map</b>,{' '}
            <b>Students</b>, <b>Bookings</b>, <b>Payments</b>, and all other workspace sections.
          </p>
          <div className="row wrap">
            <Btn kind="primary" icon={Plus} onClick={() => open('newLibrary')}>
              Add first library
            </Btn>
            <Btn icon={Banknote} onClick={() => open('platformBilling', d.platform || {})}>
              Configure Razorpay & billing
            </Btn>
          </div>
        </div>
      )}
      {adminLibs.length > 0 && (
        <section className="card flush">
          <div className="pad between">
            <h2>My libraries (Admin-owned)</h2>
            <small>{adminLibs.length} total · Unlimited</small>
          </div>
          <Grid rows={adminLibs} name="admin-libraries" cols={cols} />
        </section>
      )}
      {ownerLibs.length > 0 && (
        <section className="card flush">
          <div className="pad between">
            <h2>Owner libraries (Platform)</h2>
            <small>{ownerLibs.length} total</small>
          </div>
          <Grid rows={ownerLibs} name="owner-libraries" cols={cols} />
        </section>
      )}
      {pps.length > 0 && (
        <section className="card flush">
          <div className="pad between">
            <h2>Platform subscription payments (Owner → Admin)</h2>
          </div>
          <Grid
            compact
            rows={pps}
            cols={[
              ['Reference', (x) => x.number],
              ['Library', (x) => x.libName || '—'],
              ['Plan', (x) => x.tier],
              ['Amount', (x) => cash(x.amount)],
              ['Status', (x) => <Badge>{x.state}</Badge>],
              [
                'Actions',
                (x) =>
                  x.provider && x.state !== 'Settled' ? (
                    <Btn onClick={() => act('platformReconcile', { id: x.id })}>
                      Check settlement
                    </Btn>
                  ) : (
                    fmt(x.paidAt || x.at)
                  ),
              ],
            ]}
          />
        </section>
      )}
    </>
  );
}
export function Finance() {
  const { d } = useApp(),
    { payments } = metrics(d);
  const [start, A] = useState(add(d.today, -29)),
    [end, Z] = useState(d.today);
  const items = sorted(
    [
      ...payments.map((p) => ({
        ...p,
        amount: p.amount,
        title: p.number,
        date: iso(p.at),
        kind: p.amount < 0 ? 'Refund' : 'Collection',
        channel: p.mode,
      })),
      ...d.expenses.map((e) => ({ ...e, amount: -e.amount, channel: e.category, kind: 'Expense' })),
    ].filter((x) => x.date >= start && x.date <= end),
  );
  const net = (k) =>
    sum(
      items.filter((x) => x.kind === k),
      (x) => x.amount,
    );
  return (
    <>
      <Title title="Reports" sub="Cash flow by transaction date">
        <input type="date" aria-label="From" value={start} onChange={(e) => A(e.target.value)} />
        to
        <input type="date" aria-label="To" value={end} onChange={(e) => Z(e.target.value)} />
      </Title>
      <Stats
        list={[
          [IndianRupee, 'Collected', cash(net('Collection')), 'Gross payments', 'green'],
          [Receipt, 'Refunds', cash(-net('Refund')), 'Returned', 'gold'],
          [Wallet, 'Expenses', cash(-net('Expense')), 'Operating costs', 'clay'],
          [
            Building2,
            'Net cash flow',
            cash(sum(items, (x) => x.amount)),
            'After costs and refunds',
            'sage',
          ],
        ]}
      />
      <section className="card flush">
        <Grid
          name="cash-flow"
          rows={items}
          cols={[
            ['Date', (x) => x.date],
            ['Type', (x) => x.kind],
            ['Reference', (x) => x.title],
            ['Channel / category', (x) => x.channel],
            ['Amount', (x) => cash(x.amount), (x) => x.amount / 100],
          ]}
        />
      </section>
    </>
  );
}
