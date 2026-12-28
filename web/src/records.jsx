import { useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  ArrowRight,
  Printer,
  Check,
  X,
  QrCode,
  Send,
  MessageSquare,
  ScanLine,
  UserPlus,
  KeyRound,
  LogOut,
} from 'lucide-react';
import {
  useApp,
  Btn,
  Title,
  Grid,
  Field,
  Form,
  Upload,
  Scan,
  Code,
  Person,
  Avatar,
  Badge,
  Empty,
  cash,
  fmt,
  iso,
  find,
  options,
  time,
  sorted,
  sum,
} from './ui';
import { metrics } from './overview';
const modeList = ['Cash', 'UPI', 'Card', 'Bank'];
const roleNames = { owner: 'Library owner', admin: 'Super admin', student: 'Student' };
const names = (x) => x.name;
function RowActions({ kind, item, table }) {
  const { open } = useApp();
  return (
    <div className="row">
      <Btn icon={Pencil} title="Edit" onClick={() => open(kind, item)} />
      <Btn
        kind="danger"
        icon={Trash2}
        title="Remove"
        onClick={() => open('confirm', item, { op: 'remove', kind: table })}
      />
    </div>
  );
}
function Notices() {
  const { d, student, open } = useApp();
  return (
    <>
      <Title title="Notice board" sub="Announcements, banners and library rules">
        {!student && (
          <>
            <Btn icon={Send} onClick={() => open('message')}>
              Send message
            </Btn>
            <Btn kind="primary" icon={Plus} onClick={() => open('post')}>
              New post
            </Btn>
          </>
        )}
      </Title>
      <div className="cards">
        {sorted(d.posts).map((p) => (
          <div key={p.id} className="card stack">
            <div className="between">
              <small>
                {p.kind} · {fmt(p.at, true)}
                {!p.active && ' · Hidden'}
              </small>
              {!student && <RowActions kind="post" item={p} table="posts" />}
            </div>
            {p.image && <img className="banner" src={p.image} alt={p.title} />}
            <h2>{p.title}</h2>
            <p>{p.body}</p>
          </div>
        ))}
      </div>
      {!d.posts.length && <Empty />}
    </>
  );
}
export function Records({ page }) {
  const { d, student, open, act, focus, go, busy } = useApp(),
    { ending, due } = metrics(d);
  const [tab, T] = useState(focus || 'All'),
    [day, Y] = useState(''),
    [mode, H] = useState('All modes');
  const member = (v) => find(d.students, v.user);
  const person = [
    'Student',
    (v) => <Person id={v.user} />,
    (v) => member(v).name + ' ' + member(v).phone,
  ];
  const status = ['Status', (x) => <Badge>{x.status || x.state}</Badge>, (x) => x.status || x.state];
  const amount = ['Amount', (x) => <b>{cash(x.amount)}</b>, (x) => x.amount / 100];
  const date = ['Date', (x) => fmt(x.at || x.date, true), (x) => x.date || x.at];
  const plus = (kind, label, icon = Plus) => (
    <Btn kind="primary" icon={icon} onClick={() => open(kind)}>
      {label}
    </Btn>
  );
  const group = (name, rows, cols, props = {}) => (
    <section className="card flush">
      <Grid {...{ name, rows, cols, ...props }} />
    </section>
  );
  const filters = (list = [], withDate = true) => (
    <>
      {list.length > 0 && <Field label="Filter" choices={['All', ...list]} value={tab} set={T} />}
      {withDate && <Field label="Date" value={day} type="date" set={Y} />}
    </>
  );
  const byDay = (x) => !day || day === (x.day || x.date || iso(x.at));
  const byTab = (x) => tab === 'All' || (x.status || x.state) === tab;
  const label = (t, sub, children) => (
    <Title title={t} sub={sub}>
      {children}
    </Title>
  );
  if (page === 'Notice board') return <Notices />;
  if (page === 'Settings')
    return (
      <>
        {label(
          'Settings',
          'Library profile and booking policies',
          <>
            <Btn icon={QrCode} onClick={() => open('qr')}>
              QR codes
            </Btn>
            {!student && plus('newLibrary', 'Add library')}
          </>,
        )}
        <section className="card">
          <Editor kind="settings" data={d.lib} />
        </section>
        <div className="card stack">
          <h2>Services</h2>
          <p>
            In-app reminders enabled · {d.smtp ? 'Email configured' : 'Email not configured'} · Student
            payments: manual verification · Platform billing:{' '}
            {d.gateway ? 'Razorpay configured' : 'Pending setup'}
          </p>
          {d.mailIssues > 0 && (
            <div className="error">{d.mailIssues} email deliveries need attention.</div>
          )}
        </div>
        {!student && (
          <section className="card stack">
            <div className="between">
              <h2>Platform subscription</h2>
              <Badge>{d.lib.tier || 'Trial'}</Badge>
            </div>
            <p>
              Current plan: <b>{d.lib.tier || 'Trial'}</b>
              {d.lib.subscriptionUntil ? ' · Paid until ' + fmt(d.lib.subscriptionUntil, true) : ''}
              {d.platform?.quota
                ? ' · Libraries used: ' +
                  d.platform.quota.used +
                  ' / ' +
                  d.platform.quota.limit +
                  ' (' +
                  d.platform.quota.tier +
                  ' limit)'
                : d.me.role === 'admin'
                  ? ' · Libraries: Unlimited (Admin)'
                  : ''}
              . Student payments are verified manually by you; Razorpay is used only for your platform
              subscription.
            </p>
            {d.platform?.enabled && d.platform?.configured ? (
              <div className="row wrap">
                {['Starter', 'Pro', 'Enterprise'].map((tier) => (
                  <Btn
                    key={tier}
                    kind={tier === 'Pro' ? 'primary' : ''}
                    disabled={busy}
                    onClick={() =>
                      act('platformCheckout', { tier }, (r) => {
                        if (r.url) window.open(r.url, '_blank', 'noreferrer');
                      })
                    }
                  >
                    Pay {tier} · {cash(d.platform.tiers[tier])} / {d.platform.cycleDays || 30}d
                    {d.platform.limits?.[tier] ? ' · up to ' + d.platform.limits[tier] + ' lib' + (d.platform.limits[tier] === 1 ? '' : 's') : ''}
                  </Btn>
                ))}
              </div>
            ) : (
              <div className="hint">
                Platform Razorpay billing has not been enabled by the administrator yet.
              </div>
            )}
            {(d.platformPayments || []).length > 0 && (
              <Grid
                compact
                rows={d.platformPayments}
                cols={[
                  ['Ref', (x) => x.number],
                  ['Plan', (x) => x.tier],
                  ['Amount', (x) => cash(x.amount)],
                  ['Status', (x) => <Badge>{x.state}</Badge>],
                  [
                    'Actions',
                    (x) => (
                      <div className="row">
                        {x.url && x.state === 'Checkout' && (
                          <a className="btn primary" href={x.url} target="_blank" rel="noreferrer">
                            Pay link
                          </a>
                        )}
                        {x.provider && x.state !== 'Settled' && (
                          <Btn onClick={() => act('platformReconcile', { id: x.id })}>
                            Check settlement
                          </Btn>
                        )}
                      </div>
                    ),
                  ],
                ]}
              />
            )}
          </section>
        )}
      </>
    );
  if (page === 'Inbox')
    return (
      <>
        {label(
          'Inbox',
          'Reminders and updates',
          <>
            <Btn icon={Check} onClick={() => act('seen')}>
              Mark all read
            </Btn>
            {!student && plus('message', 'Send message', Send)}
          </>,
        )}
        {d.messages.map((x) => (
          <div className="card post" key={x.id}>
            <small>
              {fmt(x.at, true)} · {time(x.at)} {!x.seen && ' · Unread'}
            </small>
            <h2>{x.title}</h2>
            <p>{x.body}</p>
          </div>
        ))}
        {!d.messages.length && <Empty />}
      </>
    );
  if (page === 'Explore libraries') {
    const lib = d.lib;
    return (
      <>
        {label('Explore libraries', 'Join by library code or QR, view your active branch, or switch.')}
        {lib && (
          <section className="card stack">
            <div className="between wrap">
              <div>
                <small>ACTIVE JOINED BRANCH</small>
                <h2>{lib.name}</h2>
                <p>
                  {lib.address} · Code <b>{lib.code}</b>
                </p>
              </div>
              <Badge>{lib.code}</Badge>
            </div>
            <div className="row wrap">
              <Btn kind="primary" onClick={() => go('Seat map')}>
                View Desks
              </Btn>
              <Btn
                kind="danger"
                onClick={() =>
                  open('confirm', { id: lib.id }, {
                    op: 'leaveLibrary',
                    title: 'Leave library',
                    label:
                      'Leave ' +
                      lib.name +
                      '? Any active desk held by you will be vacated and cancelled.',
                  })
                }
              >
                Leave Library
              </Btn>
            </div>
          </section>
        )}
        {!lib && (
          <section className="card stack">
            <h2>Join a library by code or QR</h2>
            <Btn kind="primary" icon={Plus} onClick={() => open('join')}>
              Enter code / scan QR
            </Btn>
          </section>
        )}
        <section className="card stack">
          <h2>Available Branches</h2>
          {(d.branches || []).filter((b) => b.id !== lib?.id).length ? (
            (d.branches || [])
              .filter((b) => b.id !== lib?.id)
              .map((b) => (
                <div className="between hint" key={b.id}>
                  <div>
                    <b>{b.name}</b>
                    <small>{b.address}</small>
                  </div>
                  <Badge>{b.status}</Badge>
                </div>
              ))
          ) : (
            <p>
              You are connected to the only active branch right now. Leave your current library to
              join another by code or QR.
            </p>
          )}
        </section>
      </>
    );
  }
  if (page === 'My membership') {
    const me = d.me;
    const activePass = d.bookings.find((b) => b.status === 'Active');
    const totalPaid = sum(
      d.payments.filter((p) => p.state === 'Settled'),
      (p) => p.amount,
    );
    const totalDue = sum(d.bookings, (b) => b.due);
    return (
      <>
        {label('My membership', 'Account details, active pass, security, and legal.')}
        <section className="card stack">
          <div className="between wrap">
            <div className="row">
              <Avatar u={me} />
              <div>
                <h2>{me.name}</h2>
                <small>{me.phone}</small>
              </div>
            </div>
            <Badge>Active Member</Badge>
          </div>
          <Btn icon={Pencil} onClick={() => open('account')}>
            Edit Profile
          </Btn>
        </section>
        <section className="card stack">
          <h2>Account Details</h2>
          <Lines
            rows={[
              ['Full Name', me.name],
              ['Mobile Number', me.phone],
              ['Email Address', me.email || '—'],
              ['Gender', me.gender || 'Unspecified'],
              ['Member ID', me.id.slice(0, 8).toUpperCase()],
              ['Member Since', fmt(me.created, true)],
              ['Total Paid', cash(totalPaid)],
              ['Pending Due', cash(totalDue)],
            ]}
          />
        </section>
        {activePass && (
          <section className="card stack">
            <div className="between">
              <h2>Active Study Space Pass</h2>
              <Badge>{activePass.status}</Badge>
            </div>
            <p>
              <b>Desk {activePass.label}</b> · {activePass.shift} ({activePass.startTime} –{' '}
              {activePass.endTime}) · Valid through {fmt(activePass.end, true)}
            </p>
            <Btn kind="primary" icon={QrCode} onClick={() => open('pass', activePass)}>
              Open Entry QR Pass
            </Btn>
          </section>
        )}
        <section className="card stack">
          <h2>Account, Security & Legal</h2>
          <div className="row wrap">
            <Btn onClick={() => go('Payments')}>Payment & Transaction History</Btn>
            <Btn onClick={() => go('Explore libraries')}>Switch / Manage Branch</Btn>
            <Btn icon={KeyRound} onClick={() => open('password')}>
              Change Password
            </Btn>
            <Btn onClick={() => open('privacy')}>Privacy Policy</Btn>
            <Btn kind="danger" icon={LogOut} onClick={() => open('account')}>
              Sign Out
            </Btn>
          </div>
        </section>
      </>
    );
  }
  if (page === 'Entry pass')
    return (
      <>
        {label('Entry pass', 'Present the current QR at the library desk.')}
        {d.bookings
          .filter((b) => b.status === 'Active')
          .map((b) => (
            <section key={b.id} className="card pass">
              <Details kind="pass" data={b} />
            </section>
          ))}
        {!d.bookings.some((b) => b.status === 'Active') && <Empty>No active membership today.</Empty>}
      </>
    );
  if (page === 'Students') {
    const rows = d.students
      .filter((s) => !s.archived)
      .map((s) => {
        const bs = d.bookings.filter((x) => x.user === s.id);
        return {
          ...s,
          desk: bs
            .filter((x) => x.status === 'Active')
            .map((x) => x.label)
            .join(', '),
          due: sum(bs, (x) => x.due),
          state: s.active ? 'Active' : 'Inactive',
        };
      });
    const pendingCount = rows.filter((s) =>
      d.bookings.some((b) => b.user === s.id && b.status === 'Requested'),
    ).length;
    const activeCount = rows.filter((s) => s.active).length;
    const totalDue = sum(rows, (s) => s.due);
    return (
      <>
        {label(
          'Students',
          rows.length + ' registered members',
          plus('student', 'Add student', UserPlus),
        )}
        <div className="stats">
          <div className="stat card">
            <b>{rows.length}</b>
            <small>Total</small>
          </div>
          <div className="stat card">
            <b>{activeCount}</b>
            <small>Active</small>
          </div>
          <div className="stat card">
            <b>{pendingCount}</b>
            <small>Pending</small>
          </div>
          <div className="stat card">
            <b>{cash(totalDue)}</b>
            <small>Total Due</small>
          </div>
        </div>
        {group(
          page,
          rows.filter(
            (s) =>
              (byTab(s) ||
                (tab === 'Pending' &&
                  d.bookings.some((b) => b.user === s.id && b.status === 'Requested')) ||
                (tab === 'Expired' &&
                  d.bookings.some((b) => b.user === s.id && b.status === 'Expired')) ||
                (tab === 'With dues' && s.due) ||
                (tab === 'No desk' && !s.desk)) &&
              (!day || day === s.created),
          ),
          [
            ['Student', (s) => <Person id={s.id} />, (s) => s.name + ' ' + s.phone],
            ['Desk', (s) => s.desk || '—'],
            ['Email', (s) => s.email || '—'],
            ['Joined', (s) => fmt(s.created, true), (s) => s.created],
            ['Due', (s) => cash(s.due), (s) => s.due / 100],
            status,
            ['Actions', (s) => <Btn onClick={() => open('profile', s)}>View</Btn>],
          ],
          {
            tools: filters(['Active', 'Inactive', 'Pending', 'With dues', 'Expired', 'No desk']),
            search: 'Name, email, mobile or desk',
            onRow: (s) => open('profile', s),
          },
        )}
      </>
    );
  }
  if (page === 'Bookings')
    return (
      <>
        {label('Bookings', 'Seat assignments, approvals and renewals', plus('book', 'New booking'))}
        {group(
          page,
          sorted(
            d.bookings.filter(
              (x) => (byTab(x) || (tab === 'Expiring' && ending.includes(x))) && byDay(x),
            ),
          ),
          [
            ...(!student ? [person] : []),
            ['Desk', (x) => <b>{x.label}</b>, (x) => x.label],
            [
              'Plan',
              (x) => (
                <>
                  {x.plan}
                  <small>
                    {x.shift} · {x.startTime} – {x.endTime}
                  </small>
                </>
              ),
              (x) => x.plan + ' ' + x.shift,
            ],
            [
              'Term',
              (x) => (
                <>
                  {fmt(x.start)} – {fmt(x.end, true)}
                  <small>
                    {x.channel} · {fmt(x.at)}
                  </small>
                </>
              ),
              (x) => x.start + ' to ' + x.end,
            ],
            [
              'Charge',
              (x) => cash(x.price + x.registration - x.discount),
              (x) => (x.price + x.registration - x.discount) / 100,
            ],
            ['Due', (x) => cash(x.due), (x) => x.due / 100],
            status,
            ['Actions', (x) => <Btn onClick={() => open('detail', x)}>View</Btn>],
          ],
          {
            tools: filters([
              'Requested',
              'Active',
              'Expiring',
              'Upcoming',
              'Expired',
              'Cancelled',
              'Rejected',
              'Lapsed',
            ]),
            onRow: (x) => open('detail', x),
          },
        )}
      </>
    );
  if (page === 'Plans & shifts')
    return (
      <>
        {label(
          'Plans & shifts',
          'Manage buildings, rooms, time slots, and pricing plans.',
          <>
            <Btn onClick={() => open('room')} icon={Plus}>
              Add room
            </Btn>
            <Btn onClick={() => open('shift')} icon={Plus}>
              Add shift
            </Btn>
            {plus('plan', 'Add plan')}
          </>,
        )}
        <section className="card stack">
          <div className="between">
            <h2>Buildings & Floors</h2>
            <small>{d.rooms.length} room{d.rooms.length === 1 ? '' : 's'}</small>
          </div>
          {d.rooms.length ? (
            d.rooms.map((rm) => (
              <div className="between hint" key={rm.id}>
                <div>
                  <b>
                    {rm.building} · {rm.floor} · {rm.name}
                  </b>
                  <small>
                    {rm.rows}×{rm.cols} grid · {rm.cells.filter((c) => c.type === 'Desk').length}{' '}
                    desks
                  </small>
                </div>
                <Btn icon={Pencil} onClick={() => open('room', rm)}>
                  Edit Grid
                </Btn>
              </div>
            ))
          ) : (
            <Empty>No rooms yet</Empty>
          )}
        </section>
        <h2>Subscription plans</h2>
        {group('plans', d.plans, [
          ['Plan', names],
          ['Shift', (x) => find(d.shifts, x.shift).name],
          ['Duration', (x) => x.days + ' days'],
          ['Price', (x) => cash(x.price), (x) => x.price / 100],
          [
            'Status',
            (x) => <Badge>{x.active ? 'Active' : 'Inactive'}</Badge>,
            (x) => (x.active ? 'Active' : 'Inactive'),
          ],
          ['Actions', (x) => <RowActions kind="plan" item={x} table="plans" />],
        ])}
        <h2>Daily shifts</h2>
        {group('shifts', d.shifts, [
          ['Shift', names],
          ['Starts', (x) => x.startTime],
          ['Ends', (x) => x.endTime],
          [
            'Duration',
            (x) =>
              (
                ((Date.parse('2026-01-01T' + x.endTime + 'Z') -
                  Date.parse('2026-01-01T' + x.startTime + 'Z') +
                  86400000) %
                  86400000) /
                  3600000 || 24
              ).toFixed(2) + ' hours',
          ],
          [
            'Status',
            (x) => <Badge>{x.active ? 'Active' : 'Inactive'}</Badge>,
            (x) => (x.active ? 'Active' : 'Inactive'),
          ],
          ['Actions', (x) => <RowActions kind="shift" item={x} table="shifts" />],
        ])}
      </>
    );
  if (page === 'Payments') {
    const settled = d.payments.filter((v) => v.state === 'Settled');
    return (
      <>
        {label(
          'Payments',
          'Net collections ' +
            cash(sum(settled, (x) => x.amount)) +
            ' · Outstanding ' +
            cash(sum(due, (x) => x.due)),
          !student && <Btn onClick={() => go('Reports')}>Financial reports</Btn>,
        )}
        <div className="stats">
          <div className="stat card">
            <b>{cash(sum(settled, (x) => x.amount))}</b>
            <small>Total Paid</small>
          </div>
          <div className="stat card">
            <b>{cash(sum(due, (x) => x.due))}</b>
            <small>Remaining Due</small>
          </div>
          <div className="stat card">
            <b>{d.payments.length}</b>
            <small>Receipts</small>
          </div>
        </div>
        {due.length > 0 && tab !== 'Due' && (
          <section className="card stack">
            <div className="between">
              <h2>Pending Dues & Unpaid Bookings</h2>
              <button type="button" className="link" onClick={() => T('Due')}>
                View all ({due.length})
              </button>
            </div>
            {due.slice(0, 3).map((v) => (
              <div className="between hint" key={v.id}>
                <div>
                  <b>
                    Desk {v.label} · {v.shift}
                  </b>
                  <small>
                    {find(d.students, v.user).name} · Paid {cash(v.paid)} · Remaining{' '}
                    {cash(v.due)}
                  </small>
                </div>
                <Btn
                  kind="primary"
                  disabled={v.waiting >= v.due}
                  onClick={() => open(student ? 'request' : 'pay', v)}
                >
                  {student ? 'Pay' : 'Collect'}
                </Btn>
              </div>
            ))}
          </section>
        )}
        <div className="seg wrap">
          {[
            'All',
            'Due',
            'Review',
            'Settled',
            'Refund',
            'Rejected',
            'Failed',
            'Checkout',
            'Expired',
          ].map((k) => (
            <button
              key={k}
              onClick={() => {
                T(k);
                Y('');
              }}
              className={k === tab ? 'on' : ''}
            >
              {k}
            </button>
          ))}
        </div>
        {tab === 'Due'
          ? group('dues', due, [
              ...(!student ? [person] : []),
              ['Desk', (x) => x.label],
              ['Charge', (x) => cash(x.price + x.registration - x.discount)],
              ['Net paid', (x) => cash(x.paid)],
              ['Awaiting verification', (x) => cash(x.waiting)],
              ['Due', (x) => cash(x.due)],
              [
                'Actions',
                (v) => (
                  <Btn
                    disabled={v.waiting >= v.due}
                    onClick={() => open(student ? 'request' : 'pay', v)}
                  >
                    {student ? 'Pay' : 'Collect'}
                  </Btn>
                ),
              ],
            ])
          : group(
              page,
              sorted(
                d.payments.filter(
                  (x) =>
                    (byTab(x) || (tab === 'Refund' && x.amount < 0)) &&
                    byDay(x) &&
                    (mode === 'All modes' || mode === x.mode),
                ),
              ),
              [
                ['Receipt', (x) => x.number],
                ...(!student ? [person] : []),
                date,
                ['Method', (x) => x.mode],
                amount,
                ['Status', (x) => <Badge>{x.amount < 0 ? 'Refund' : x.state}</Badge>, (x) => x.state],
                [
                  'Actions',
                  (x) => (
                    <div className="row wrap" onClick={(e) => e.stopPropagation()}>
                      {!student && x.state === 'Review' && (
                        <>
                          <Btn
                            kind="primary"
                            icon={Check}
                            onClick={() => act('verify', { id: x.id, accept: true })}
                          >
                            Approve
                          </Btn>
                          <Btn
                            kind="danger"
                            icon={X}
                            onClick={() => act('verify', { id: x.id, accept: false })}
                          >
                            Not approved
                          </Btn>
                        </>
                      )}
                      <Btn onClick={() => open('payment', x)}>View</Btn>
                    </div>
                  ),
                ],
              ],
              {
                tools: (
                  <>
                    {filters()}
                    <Field
                      label="Method"
                      value={mode}
                      choices={['All modes', ...modeList, 'Razorpay']}
                      set={H}
                    />
                  </>
                ),
                onRow: (x) => open('payment', x),
              },
            )}
        {tab !== 'Due' && due.length > 0 && (
          <button className="link" onClick={() => T('Due')}>
            View {due.length} unpaid bookings <ArrowRight size={15} />
          </button>
        )}
      </>
    );
  }
  if (page === 'Attendance')
    return (
      <>
        {label(
          'Attendance',
          d.visits.filter((v) => !v.exit).length + ' currently checked in',
          !student && (
            <>
              <Btn icon={Plus} onClick={() => open('location')}>
                Add location
              </Btn>
              {plus('visit', 'Check in / out', ScanLine)}
            </>
          ),
        )}
        {group(
          page,
          sorted(d.visits.filter(byDay)),
          [
            ...(!student ? [person] : []),
            ['Date', (x) => x.day],
            ['Shift', (x) => x.shift],
            ['Entry', (x) => time(x.entry), (x) => x.entry],
            ['Exit', (x) => time(x.exit), (x) => x.exit],
            ['Overtime', (x) => (x.overtime || 0) + ' min'],
            ['Location', (x) => x.location],
            ['Status', (x) => <Badge>{x.exit ? 'Out' : 'In'}</Badge>, (x) => (x.exit ? 'Out' : 'In')],
            ...(!student
              ? [
                  [
                    'Actions',
                    (x) =>
                      !x.exit && <Btn onClick={() => act('visit', { id: x.booking })}>Check out</Btn>,
                  ],
                ]
              : []),
          ],
          { tools: filters() },
        )}
      </>
    );
  if (page === 'Support')
    return (
      <>
        {label(
          'Support',
          'Library enquiries and replies',
          student && plus('ticket', 'New enquiry', MessageSquare),
        )}
        {group(
          page,
          sorted(d.tickets.filter((x) => byTab(x) && byDay(x))),
          [
            ...(!student ? [person] : []),
            ['Enquiry', (x) => x.title],
            ['Category', (x) => x.category],
            date,
            status,
            [
              'Actions',
              (x) => <Btn onClick={() => open('resolve', x, { title: 'Support enquiry' })}>View</Btn>,
            ],
          ],
          { tools: filters(['Open', 'Resolved']) },
        )}
      </>
    );
  if (page === 'Expenses')
    return (
      <>
        {label(
          'Expenses',
          'Total recorded ' + cash(sum(d.expenses, (x) => x.amount)),
          plus('expense', 'Add expense'),
        )}
        {group(
          page,
          sorted(d.expenses.filter(byDay)),
          [
            date,
            ['Description', (x) => x.title],
            ['Category', (x) => x.category],
            ['Recorded by', (x) => x.actor],
            amount,
            ['Actions', (x) => <RowActions kind="expense" item={x} table="expenses" />],
          ],
          { tools: filters() },
        )}
      </>
    );
  if (page === 'Activity log')
    return (
      <>
        {label('Activity log', 'Latest 500 library changes')}
        {group(
          page,
          d.audit.filter(byDay),
          [
            ['When', (x) => fmt(x.at, true) + ' · ' + time(x.at), (x) => x.at],
            ['Account', (x) => x.actor],
            ['Action', (x) => x.action],
            ['Details', (x) => x.detail],
            ['Reference', (x) => x.ref || '—'],
          ],
          { tools: filters() },
        )}
      </>
    );
}
function Lines({ rows }) {
  return (
    <div className="lines">
      {rows.map(([k, v]) => (
        <div className="between" key={k}>
          <span>{k}</span>
          <b>{v ?? '—'}</b>
        </div>
      ))}
    </div>
  );
}
export function Details({ kind, data: x, extra }) {
  const { d, student, open, act, go, logout, welcome, error, busy } = useApp();
  const { lib, me } = d;
  const [which, W] = useState('Library QR');
  const confirm = (op, label, kind) => open('confirm', x, { op, label, kind });
  if (kind === 'confirm')
    return (
      <div className="stack">
        <p>{extra.label || 'Remove this record from ' + extra.kind + '?'}</p>
        {extra.op === 'cancel' && (
          <p>Any settled payment stays on the ledger. Record refunds separately.</p>
        )}
        <Btn disabled={busy} kind="danger" onClick={() => act(extra.op, { kind: extra.kind, id: x.id, force: extra.op === 'leaveLibrary' ? true : undefined })}>
          Confirm
        </Btn>
        {error && <div className="error">{error}</div>}
      </div>
    );
  if (kind === 'privacy')
    return (
      <div className="stack">
        <p>
          <b>Folio Study Library</b> stores only the operational data required to manage reading
          rooms, memberships, attendance, and payments.
        </p>
        <h5>1. Account & Contact Data</h5>
        <p>
          Full name, email (verified by OTP), 10-digit mobile number, optional parent name,
          address, gender (for women-only seating rules), and optional profile photo. Passwords
          are stored strictly as salted bcrypt hashes. No government ID numbers or Aadhaar images
          are required.
        </p>
        <h5>2. Payments & Proofs</h5>
        <p>
          Student-to-library payments are recorded manually with optional transaction references
          and PNG/JPEG screenshots verified by the library owner. Platform subscription payments
          from owners to Folio are processed via Razorpay without storing card or bank details.
        </p>
        <h5>3. Camera & Photo Access</h5>
        <p>
          Camera access is used only when scanning library join QR codes or student entry passes,
          and stays on-device via local decoding.
        </p>
        <h5>4. Multi-Library Isolation</h5>
        <p>
          Each library branch&apos;s desks, students, bookings, payments, notices, and audit logs
          are strictly isolated by library ID and role permissions.
        </p>
      </div>
    );
  if (kind === 'resetLink')
    return (
      <div className="stack">
        <p>Share privately with the student. This link works once and expires in 30 minutes.</p>
        <input
          readOnly
          value={location.origin + '/#reset=' + x.code}
          onFocus={(e) => e.target.select()}
        />
      </div>
    );
  if (kind === 'account')
    return (
      <div className="stack">
        <div className="row">
          <Avatar u={me} />
          <div>
            <b>{me.name}</b>
            <small>
              {roleNames[me.role]} · {me.phone}
            </small>
          </div>
        </div>
        <Editor kind="profile" data={me} />
        <div className="row wrap">
          <Btn icon={KeyRound} onClick={() => open('password')}>
            Change password
          </Btn>
          <Btn onClick={() => open('privacy')}>Privacy policy</Btn>
          <Btn icon={LogOut} onClick={logout}>
            Sign out
          </Btn>
        </div>
      </div>
    );
  if (kind === 'qr')
    return (
      <div className="stack center">
        <div className="seg">
          {['Library QR', 'App access', 'Payment QR'].map((t) => (
            <button key={t} className={which === t ? 'on' : ''} onClick={() => W(t)}>
              {t}
            </button>
          ))}
        </div>
        <h2>{lib.name}</h2>
        {which === 'Payment QR' ? (
          lib.qr ? (
            <img src={lib.qr} className="banner" alt="Payment QR" />
          ) : (
            <p>Upload the payment image in Settings.</p>
          )
        ) : (
          <Code
            text={
              which === 'Library QR'
                ? (welcome.publicUrl || location.origin) + '/?join=' + lib.code
                : welcome.appUrl || welcome.publicUrl || location.origin
            }
            label={which}
          />
        )}
        <p>
          {which === 'Library QR'
            ? 'Join with code ' + lib.code
            : which === 'App access'
              ? 'Scan to open the app.'
              : lib.upi}
        </p>
        <Btn icon={Printer} onClick={() => print()}>
          Print
        </Btn>
      </div>
    );
  if (kind === 'profile') {
    const bs = d.bookings.filter((b) => b.user === x.id);
    const ps = sorted(d.payments.filter((p) => p.user === x.id));
    const totalBilled = sum(
      bs.filter((b) => b.state === 'Confirmed'),
      (b) => b.price + b.registration + (b.lockerAmount || 0) - b.discount,
    );
    const totalPaid = sum(bs, (b) => b.paid);
    const totalDue = sum(bs, (b) => b.due);
    return (
      <div className="stack">
        <div className="between">
          <Person id={x.id} />
          <Badge>{x.active ? 'Active' : 'Inactive'}</Badge>
        </div>
        <div className="bill">
          <span>
            Billed <b>{cash(totalBilled)}</b>
          </span>
          <span>
            Paid <b>{cash(totalPaid)}</b>
          </span>
          <span>
            Due <b>{cash(totalDue)}</b>
          </span>
        </div>
        <Lines
          rows={[
            ['Email', x.email || '—'],
            ['Member ID', x.id.slice(0, 8)],
            ['Address', x.address || '—'],
            ['Parent', x.parent || '—'],
            ['Gender', x.gender],
          ]}
        />
        {bs.length > 0 && (
          <>
            <h5>Bookings ({bs.length})</h5>
            {bs.map((b) => (
              <button className="between hint" key={b.id} onClick={() => open('detail', b)}>
                {b.label} · {b.shift} · {fmt(b.end)} <Badge>{b.status}</Badge>
              </button>
            ))}
          </>
        )}
        {ps.length > 0 && (
          <>
            <h5>Receipts ({ps.length})</h5>
            {ps.slice(0, 6).map((p) => (
              <button className="between hint" key={p.id} onClick={() => open('payment', p)}>
                {p.number} · {p.mode} · {cash(p.amount)} <Badge>{p.state}</Badge>
              </button>
            ))}
          </>
        )}
        <div className="row wrap">
          <a className="btn" href={'tel:' + x.phone}>
            Call
          </a>
          <Btn icon={Pencil} onClick={() => open('student', x)}>
            Edit
          </Btn>
          <Btn icon={Plus} onClick={() => open('book', { user: x.id })}>
            Book
          </Btn>
          <Btn disabled={busy} onClick={() => act('reset', { id: x.id }, (r) => open('resetLink', r))}>
            Password reset
          </Btn>
          <Btn
            kind="danger"
            icon={Trash2}
            onClick={() => confirm('remove', 'Archive this student and disable sign-in?', 'users')}
          >
            Archive
          </Btn>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
    );
  }
  if (kind === 'payment') {
    const p = find(d.payments, x.id),
      b = find(d.bookings, p.booking);
    return (
      <div className="stack receipt">
        <h2>{lib.name}</h2>
        <p>
          {p.state === 'Settled' ? (p.amount < 0 ? 'Refund' : 'Receipt') : 'Payment record'} · {p.number}
        </p>
        <Person id={p.user} />
        <Lines
          rows={[
            ['Date', fmt(p.at, true) + ' ' + time(p.at)],
            ['Desk', b.label],
            ['Method', p.mode],
            ['Reference', p.ref || '—'],
            ['Status', p.state],
            ['Registration included', cash(p.fee)],
            ['Amount', cash(p.amount)],
          ]}
        />
        {p.proof && <img className="banner" alt="Payment proof" src={p.proof} />}
        <div className="row wrap">
          {p.state === 'Review' && !student && (
            <>
              <Btn kind="primary" icon={Check} onClick={() => act('verify', { id: p.id, accept: true })}>
                Approve
              </Btn>
              <Btn kind="danger" icon={X} onClick={() => act('verify', { id: p.id, accept: false })}>
                Not approved
              </Btn>
            </>
          )}
          {p.provider && p.state !== 'Settled' && (
            <>
              {p.url && p.state === 'Checkout' && (
                <a className="btn primary" href={p.url} target="_blank" rel="noreferrer">
                  Pay online
                </a>
              )}
              <Btn onClick={() => act('reconcile', { id: p.id })}>Check settlement</Btn>
            </>
          )}
          {p.state === 'Settled' && (
            <>
              <Btn icon={Printer} onClick={() => print()}>
                Print / save PDF
              </Btn>
              {!student && p.amount > 0 && !p.provider && (
                <Btn onClick={() => open('reference', p)}>Edit reference</Btn>
              )}
              {!student && p.amount > 0 && <Btn onClick={() => open('refund', p)}>Record refund</Btn>}
            </>
          )}
          <Btn onClick={() => open('detail', b)}>Booking</Btn>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
    );
  }
  const b = find(d.bookings, x.id);
  if (!b.id) return <Empty>Booking unavailable</Empty>;
  if (kind === 'pass') {
    const daysLeft = Math.ceil((Date.parse(b.end) - Date.parse(d.today)) / 86400000);
    return (
      <div className="stack center">
        <h2>{lib.name}</h2>
        <Badge>{b.status}</Badge>
        <b>
          {me.name} · Desk {b.label}
        </b>
        <Code text={b.pass} label="Entry pass" />
        <p>
          {b.shift} · {b.startTime} – {b.endTime}
        </p>
        <small>
          Valid through {fmt(b.end, true)}
          {b.status === 'Active'
            ? daysLeft >= 0
              ? ' · ' + (daysLeft === 0 ? 'Ends today' : daysLeft + ' days left')
              : ' · Expired'
            : ''}
          {b.due > 0 ? ' · Due ' + cash(b.due) : ''}
        </small>
        <div className="row wrap">
          {b.due > 0 && b.state === 'Confirmed' && (
            <Btn kind="primary" onClick={() => open('request', b)}>
              Pay {cash(b.due)}
            </Btn>
          )}
          {b.state === 'Confirmed' && (
            <Btn onClick={() => open('renew', b)}>Renew membership</Btn>
          )}
        </div>
      </div>
    );
  }
  const active = ['Active', 'Upcoming'].includes(b.status),
    request = b.status === 'Requested';
  return (
    <div className="stack">
      <div className="between">
        <Person id={b.user} />
        <Badge>{b.status}</Badge>
      </div>
      <Lines
        rows={[
          ['Desk', b.label],
          ['Shift', b.shift + ' · ' + b.startTime + ' – ' + b.endTime],
          ['Membership', b.plan],
          ['Term', fmt(b.start, true) + ' – ' + fmt(b.end, true)],
          ['Locker', b.locker || '—'],
          ['Plan price', cash(b.price)],
          ...(b.lockerAmount ? [['Locker fee', cash(b.lockerAmount)]] : []),
          ['Discount', cash(b.discount)],
          ['Registration', cash(b.registration)],
          ['Net paid', cash(b.paid)],
          ['Awaiting verification', cash(b.waiting)],
          [
            request ? 'On approval' : 'Balance due',
            cash(
              request ? b.price + (b.lockerAmount || 0) + b.registration - b.discount : b.due,
            ),
          ],
        ]}
      />
      {b.notes && <p>{b.notes}</p>}
      {sorted(d.payments.filter((p) => p.booking === b.id)).map((p) => (
        <button key={p.id} className="between hint" onClick={() => open('payment', p)}>
          {p.number} · {cash(p.amount)} <Badge>{p.state}</Badge>
        </button>
      ))}
      <div className="row wrap">
        {!student && b.state === 'Confirmed' && (
          <Btn icon={Pencil} onClick={() => open('adjustBilling', b)}>
            Adjust billing
          </Btn>
        )}
        {request && !student && (
          <>
            <Btn kind="primary" onClick={() => act('approve', { id: b.id })}>
              Approve
            </Btn>
            <Btn kind="danger" onClick={() => confirm('reject', 'Decline this seat request?')}>
              Reject
            </Btn>
          </>
        )}
        {b.due > b.waiting && b.state === 'Confirmed' && (
          <Btn kind="primary" onClick={() => open(student ? 'request' : 'pay', b)}>
            {student ? 'Pay dues' : 'Collect payment'}
          </Btn>
        )}
        {b.state === 'Confirmed' && <Btn onClick={() => open('renew', b)}>Renew</Btn>}
        {active && !student && (
          <>
            <Btn onClick={() => open('transfer', b)}>Move seat / date</Btn>
            <Btn onClick={() => open('remind', b)}>Send reminder</Btn>
          </>
        )}
        {student && b.status === 'Active' && <Btn onClick={() => open('pass', b)}>Show pass</Btn>}
        {((active && !student) || (request && student)) && (
          <Btn
            kind="danger"
            onClick={() => confirm('cancel', 'Cancel this booking and release the seat?')}
          >
            Cancel booking
          </Btn>
        )}
        <Btn onClick={() => go('Bookings')}>All bookings</Btn>
      </div>
      {error && <div className="error">{error}</div>}
    </div>
  );
}
export function Editor({ kind, data: x }) {
  const { d, act, open, student } = useApp();
  const seed = {
    active: true,
    gender: 'Unspecified',
    date: d.today,
    days: 30,
    shift: d.shifts[0]?.id,
    recipients: [],
    mode: kind === 'request' ? 'UPI' : 'Cash',
    status: 'Active',
    kind: 'Notice',
    category: kind === 'ticket' ? 'Technical' : 'Utilities',
    location: d.locations[0]?.id,
    ...x,
  };
  const presets = {
    pay: { id: x.id, mode: 'Cash', amount: (x.due - x.waiting) / 100 },
    request: { id: x.id, mode: 'UPI', amount: (x.due - x.waiting) / 100 },
    refund: {
      id: x.id,
      amount:
        (x.amount +
          sum(
            d.payments.filter((p) => p.original === x.id),
            (p) => p.amount,
          )) /
        100,
    },
    expense: { ...seed, amount: x.amount ? x.amount / 100 : '' },
    settings: { ...seed, fee: x.fee / 100 },
    plan: { ...seed, price: x.price != null ? x.price / 100 : '' },
    remind: {
      id: x.id,
      body:
        'Your ' +
        x.plan +
        ' membership at ' +
        d.lib?.name +
        ' ends on ' +
        fmt(x.end, true) +
        '. Please renew to keep desk ' +
        x.label +
        '.',
    },
    visit: { location: d.locations[0]?.id || '' },
    manage: { id: x.id, tier: x.tier, status: x.status },
    platformBilling: {
      enabled: !!x.enabled,
      razorpayKeyId: x.razorpayKeyId || '',
      razorpayKeySecret: '',
      cycleDays: x.cycleDays || 30,
      starter: (x.tiers?.Starter ?? 49900) / 100,
      pro: (x.tiers?.Pro ?? 99900) / 100,
      enterprise: (x.tiers?.Enterprise ?? 249900) / 100,
      limitTrial: x.limits?.Trial ?? 1,
      limitStarter: x.limits?.Starter ?? 1,
      limitPro: x.limits?.Pro ?? 3,
      limitEnterprise: x.limits?.Enterprise ?? 10,
    },
    newLibrary: { ownerMode: 'self', library: '', address: '' },
    adjustBilling: {
      id: x.id,
      discount: (x.discount || 0) / 100,
      lockerAmount: (x.lockerAmount || 0) / 100,
      locker: x.locker || '',
      notes: x.notes || '',
    },
  };
  const [v, V] = useState(presets[kind] || seed),
    [filter, Q] = useState('');
  const change = (k, t) => V((old) => ({ ...old, [k]: t }));
  const f = (k, label, opts = {}) => (
    <Field key={k} label={label} value={v[k]} set={(t) => change(k, t)} required {...opts} />
  );
  const area = (k, label, required = true) => f(k, label, { as: 'area', wide: true, required });
  const select = (k, label, choices, wide = false) => f(k, label, { choices, wide });
  const check = (k, label) => (
    <label className="check">
      <input type="checkbox" checked={!!v[k]} onChange={() => change(k, !v[k])} />
      {label}
    </label>
  );
  const pic = (k, label) => <Upload value={v[k]} label={label} set={(s) => change(k, s)} />;
  const amount = (k = 'amount', label = 'Amount (₹)') =>
    f(k, label, { type: 'number', step: '.01', min: 0 });
  const active = check('active', 'Active');
  const password = f('password', 'Password', {
    type: 'password',
    minLength: 8,
    autoComplete: 'new-password',
  });
  const identity = (
    <>
      {f('name', 'Full name')}
      {f('phone', 'Mobile', { type: 'tel', pattern: '[0-9]{10}' })}
      {f('email', 'Email', { type: 'email', required: !x.id })}
      {!x.id && password}
    </>
  );
  const eligible = d.students.filter((s) => s.active && !s.archived);
  const visits = d.bookings.filter(
    (b) => b.status === 'Active' || d.visits.some((x) => x.booking === b.id && !x.exit),
  );
  if (kind === 'resolve' && (student || x.state === 'Resolved'))
    return (
      <div className="stack">
        <h2>{x.title}</h2>
        <p>{x.body}</p>
        <Badge>{x.state}</Badge>
        {x.reply && (
          <>
            <b>{x.resolver}</b>
            <p>{x.reply}</p>
          </>
        )}
      </div>
    );
  const submit = () => {
    if (
      kind === 'message' &&
      v.all &&
      !window.confirm('Send to all ' + eligible.length + ' active students?')
    )
      return;
    const op =
      kind === 'request'
        ? 'pay'
        : kind === 'message'
          ? 'send'
          : kind === 'platformBilling'
            ? 'platformSettings'
            : kind;
    act(op, v, (r) => {
      if (op === 'pay') open('payment', r);
      if (kind === 'room') open(null);
    });
  };
  return (
    <Form
      submit={submit}
      label={
        {
          request: 'Submit for verification',
          platformBilling: 'Save billing settings',
          pay: 'Record collection',
          refund: 'Record refund',
          message: 'Send message',
          visit: 'Check in / out',
          resolve: 'Reply & resolve',
          remind: 'Send reminder',
          ticket: 'Submit enquiry',
        }[kind]
      }
    >
      {kind === 'student' && (
        <>
          {identity}
          {select('gender', 'Gender', ['Unspecified', 'Female', 'Male', 'Other'])}
          {f('parent', 'Parent name', { required: false })}
          {area('address', 'Address', false)}
          {pic('photo', 'Profile photo')}
          {active}
        </>
      )}
      {kind === 'password' && (
        <>
          {f('old', 'Current password', { type: 'password' })}
          {password}
        </>
      )}
      {kind === 'profile' && (
        <>
          {f('name', 'Name')}
          {f('email', 'Email', { type: 'email', required: false })}
          {area('address', 'Address', false)}
          {pic('photo', 'Profile photo')}
        </>
      )}
      {kind === 'newLibrary' && (
        <>
          {d.me.role === 'admin' ? (
            <>
              <div className="wide seg">
                {[
                  ['self', 'My Admin account'],
                  ['existing', 'Existing owner'],
                  ['new', 'New owner'],
                ].map(([val, text]) => (
                  <button
                    type="button"
                    key={val}
                    className={(v.ownerMode || 'self') === val ? 'on' : ''}
                    onClick={() => change('ownerMode', val)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {(v.ownerMode || 'self') === 'self' && (
                <div className="wide hint">
                  Creates this library directly under your Super Admin account (unlimited libraries).
                </div>
              )}
              {v.ownerMode === 'existing' && (
                <>
                  <div className="wide hint">
                    Attach an additional library to an existing owner or admin account by mobile
                    number.
                  </div>
                  {f('phone', 'Owner mobile', { type: 'tel', pattern: '[0-9]{10}', wide: true })}
                </>
              )}
              {v.ownerMode === 'new' && identity}
            </>
          ) : (
            d.platform?.quota && (
              <div className="wide hint">
                Libraries used: <b>{d.platform.quota.used} / {d.platform.quota.limit}</b> on{' '}
                <b>{d.platform.quota.tier}</b> plan.
              </div>
            )
          )}
          {f('library', 'Library name')}
          {f('address', 'Address')}
        </>
      )}
      {kind === 'manage' && (
        <>
          {select('status', 'Branch status', ['Active', 'Pending', 'Suspended'])}
          {select('tier', 'Subscription', ['Trial', 'Starter', 'Pro', 'Enterprise'])}
        </>
      )}
      {kind === 'adjustBilling' && (
        <>
          <div className="wide hint">
            Desk {x.label} · Base plan {cash(x.price)} · Registration {cash(x.registration)} · Paid{' '}
            {cash(x.paid)}. Adjusted total cannot be below already settled amount.
          </div>
          {amount('lockerAmount', 'Locker fee (₹)')}
          {amount('discount', 'Discount (₹)')}
          {f('locker', 'Locker number', { required: false })}
          {area('notes', 'Notes', false)}
        </>
      )}
      {kind === 'platformBilling' && (
        <>
          <div className="wide hint">
            Configure your Razorpay account for <b>Owner → Admin</b> platform subscription payments.
            Saved directly in the database (no <code>.env</code> edits needed). Student payments
            remain manual verification by library owners.
          </div>
          {check('enabled', 'Enable Razorpay platform billing')}
          {f('razorpayKeyId', 'Razorpay Key ID', {
            wide: true,
            required: !!v.enabled,
            placeholder: 'rzp_test_... or rzp_live_...',
          })}
          {f('razorpayKeySecret', 'Razorpay Key Secret', {
            type: 'password',
            wide: true,
            required: !!v.enabled && !x.hasSecret,
            placeholder: x.hasSecret
              ? 'Saved (' + x.secretHint + ') — leave blank to keep current'
              : 'Enter Razorpay Key Secret',
            autoComplete: 'new-password',
          })}
          {f('cycleDays', 'Billing cycle (days)', { type: 'number', min: 1, max: 365 })}
          {amount('starter', 'Starter price (₹)')}
          {amount('pro', 'Pro price (₹)')}
          {amount('enterprise', 'Enterprise price (₹)')}
          <div className="wide hint">
            <b>Library limits per plan</b> (how many libraries an owner can create under one mobile
            number; Super Admin is always unlimited).
          </div>
          {f('limitTrial', 'Trial max libraries', { type: 'number', min: 1, max: 100 })}
          {f('limitStarter', 'Starter max libraries', { type: 'number', min: 1, max: 100 })}
          {f('limitPro', 'Pro max libraries', { type: 'number', min: 1, max: 100 })}
          {f('limitEnterprise', 'Enterprise max libraries', { type: 'number', min: 1, max: 1000 })}
        </>
      )}
      {kind === 'shift' && (
        <>
          {f('name', 'Shift name', { wide: true })}
          {f('startTime', 'Start time', { type: 'time' })}
          {f('endTime', 'End time', { type: 'time' })}
          {check('overnight', 'Ends next day')}
          {active}
        </>
      )}
      {kind === 'plan' && (
        <>
          {f('name', 'Plan name')}
          {select('shift', 'Shift', options(d.shifts))}
          {f('days', 'Days', { type: 'number', min: 1, max: 730 })}
          {amount('price', 'Price (₹)')}
          {active}
        </>
      )}
      {kind === 'location' && f('name', 'Location name', { wide: true })}
      {kind === 'visit' && (
        <>
          <Scan onRead={(pass) => V({ ...v, pass, id: '' })} />
          {f('pass', 'Entry pass code', { wide: true, required: false })}
          {!v.pass &&
            select(
              'id',
              'Or select an active booking',
              [
                ['', 'Choose student'],
                ...options(
                  visits,
                  (b) =>
                    b.label +
                    ' · ' +
                    find(d.students, b.user).name +
                    ' · ' +
                    b.shift +
                    (d.visits.some((t) => t.booking === b.id && !t.exit) ? ' (inside)' : ''),
                ),
              ],
              true,
            )}
          {select(
            'location',
            'Reader location',
            d.locations.length ? options(d.locations) : [['', 'Front desk']],
            true,
          )}
        </>
      )}
      {kind === 'expense' && (
        <>
          {f('title', 'Description')}
          {f('category', 'Category')}
          {f('date', 'Date', { type: 'date', max: d.today })}
          {amount()}
        </>
      )}
      {kind === 'settings' && (
        <>
          {f('name', 'Library name')}
          {f('address', 'Address')}
          {area('description', 'About your library', false)}
          {amount('fee', 'One-time registration fee (₹)')}
          {f('remind', 'Reminder days before expiry', { type: 'number', min: 1, max: 60 })}
          {f('upi', 'UPI ID', { required: false, wide: true })}
          <small className="wide">Upload PNG or JPEG images up to 1 MB each.</small>
          {pic('logo', 'Library logo')}
          {pic('qr', 'Payment QR')}
          {pic('chart', 'Room diagram')}
        </>
      )}
      {kind === 'post' && (
        <>
          {select('kind', 'Post type', ['Banner', 'Notice', 'Rule'])}
          {f('title', 'Title')}
          {area('body', 'Description', v.kind !== 'Banner')}
          {v.kind === 'Banner' && pic('image', 'Banner image')}
          {active}
        </>
      )}
      {kind === 'message' && (
        <>
          {check('all', 'All active students')}
          <div className="hint">{v.all ? eligible.length : v.recipients.length} recipients</div>
          {!v.all && (
            <div className="wide picker">
              <input value={filter} placeholder="Search students" onChange={(e) => Q(e.target.value)} />
              {eligible
                .filter((u) => (u.name + ' ' + u.phone).toLowerCase().includes(filter.toLowerCase()))
                .map((u) => (
                  <label className="check" key={u.id}>
                    <input
                      type="checkbox"
                      checked={v.recipients.includes(u.id)}
                      onChange={(e) =>
                        change(
                          'recipients',
                          e.target.checked
                            ? [...v.recipients, u.id]
                            : v.recipients.filter((i) => i !== u.id),
                        )
                      }
                    />
                    {u.name} · {u.phone}
                  </label>
                ))}
            </div>
          )}
          {f('title', 'Title', { wide: true })}
          {area('body', 'Message')}
        </>
      )}
      {kind === 'ticket' && (
        <>
          {select('category', 'Category', ['Technical', 'Billing', 'Membership', 'Facilities', 'Other'])}
          {f('title', 'Subject')}
          {area('body', 'Enquiry')}
        </>
      )}
      {kind === 'resolve' && (
        <>
          <div className="wide stack">
            <Person id={x.user} />
            <b>{x.title}</b>
            <p>{x.body}</p>
          </div>
          {area('reply', 'Reply')}
        </>
      )}
      {kind === 'remind' && area('body', 'Reminder')}
      {kind === 'join' && (
        <>
          <Scan
            onRead={(code) => {
              try {
                change('code', new URL(code).searchParams.get('join'));
              } catch {
                change('code', code);
              }
            }}
          />
          {f('code', 'Join code', { wide: true })}
        </>
      )}
      {kind === 'reference' && f('ref', 'Manual receipt reference', { wide: true })}
      {kind === 'refund' && (
        <>
          <div className="hint wide">
            Record money already returned outside Folio. This changes the ledger only. An active booking
            will show the refunded amount as due again.
          </div>
          {amount()}
          {f('ref', 'Refund reference or reason')}
        </>
      )}
      {['pay', 'request'].includes(kind) && (
        <>
          <div className="wide hint">
            Desk {x.label} · Outstanding {cash(x.due)} · Awaiting review {cash(x.waiting)}
          </div>
          {amount()}
          {select('mode', 'Method', student ? ['UPI', 'Bank'] : modeList)}
          {student && v.mode === 'UPI' && (
            <div className="wide center">
              {d.lib.qr && <img className="banner" src={d.lib.qr} alt="Library payment code" />}
              <p>{d.lib.upi || 'Confirm payment details with your library desk.'}</p>
            </div>
          )}
          {f('ref', 'Transaction reference', { wide: true, required: student })}
          {student && pic('proof', 'Payment screenshot')}
        </>
      )}
    </Form>
  );
}
