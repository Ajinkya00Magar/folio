import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  Armchair,
  Users,
  CalendarDays,
  ScanLine,
  Wallet,
  Receipt,
  Settings2,
  CalendarClock,
  Megaphone,
  ChartNoAxesCombined,
  History,
  Menu,
  Bell,
  Search,
  LogOut,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  BookOpen,
  Building2,
  QrCode,
  UserRound,
  LifeBuoy,
  CheckCircle2,
  KeyRound,
  Plus,
  Landmark,
} from 'lucide-react';
import {
  Brand,
  Context,
  Avatar,
  Btn,
  Field,
  Modal,
  api,
  requestId,
  Scan,
  Title,
  Person,
  Empty,
} from './ui';
import { Home, Network, Finance } from './overview';
import { MapView, LayoutEditor, Book } from './desks';
import { Records, Editor, Details } from './records';
import './style.css';
const routes = {
  Overview: LayoutDashboard,
  'Seat map': Armchair,
  Students: Users,
  Bookings: CalendarDays,
  Attendance: ScanLine,
  Payments: Wallet,
  Expenses: Receipt,
  Reports: ChartNoAxesCombined,
  'Plans & shifts': CalendarClock,
  'Notice board': Megaphone,
  Support: LifeBuoy,
  Settings: Settings2,
  'Activity log': History,
  Libraries: Landmark,
  'Entry pass': QrCode,
  'Explore libraries': Search,
  'My membership': UserRound,
  Inbox: Bell,
  Account: UserRound,
};
const staff = [
  ['Workspace', 'Overview', 'Seat map', 'Students', 'Bookings', 'Attendance'],
  ['Finance', 'Payments', 'Expenses', 'Reports'],
  ['Library', 'Plans & shifts', 'Notice board', 'Support', 'Settings', 'Activity log'],
];
const member = [
  [
    'My library',
    'Overview',
    'Explore libraries',
    'Seat map',
    'Entry pass',
    'My membership',
    'Payments',
    'Bookings',
    'Attendance',
    'Notice board',
    'Inbox',
    'Support',
  ],
];
function Login({ welcome, refresh }) {
  const params = new URLSearchParams(location.search),
    reset = location.hash.startsWith('#reset=') ? location.hash.slice(7) : '';
  const [mode, M] = useState(reset ? 'reset' : params.has('join') ? 'student' : 'login');
  const [v, V] = useState({ code: params.get('join') || '', gender: 'Unspecified' }),
    [error, E] = useState(''),
    [info, I] = useState(''),
    [devOtp, O] = useState(''),
    [busy, B] = useState(false);
  const change = (k, x) => V((old) => ({ ...old, [k]: x }));
  const field = (k, label, props = {}) => (
    <Field {...{ label, value: v[k], set: (x) => change(k, x), required: true, ...props }} />
  );
  const join = mode === 'student' || mode === 'owner';
  const verify = mode === 'verify';
  const submit = async (payload) => {
    if (busy) return;
    E('');
    I('');
    B(true);
    try {
      if ((join || mode === 'reset') && payload.password !== payload.confirmPassword) {
        E('Passwords do not match.');
        B(false);
        return;
      }
      const endpoint = join ? 'register' : verify ? 'verify-otp' : mode;
      const res = await api('auth/' + endpoint, payload);
      if (res.needsVerification) {
        V((old) => ({ ...old, email: res.email || old.email, otp: '' }));
        O(res.devOtp || '');
        I('We sent a 6-digit OTP to ' + (res.email || 'your email') + '. Verify it to activate your account.');
        M('verify');
        return;
      }
      history.replaceState(null, '', '/');
      await refresh('', true);
    } catch (e) {
      if (e.data?.needsVerification) {
        V((old) => ({ ...old, email: e.data.email || old.email, otp: '' }));
        E(e.message);
        M('verify');
      } else E(e.message);
    } finally {
      B(false);
    }
  };
  const resend = async () => {
    if (busy || !v.email) return;
    E('');
    I('');
    B(true);
    try {
      const res = await api('auth/resend-otp', { email: v.email });
      O(res.devOtp || '');
      I('A fresh 6-digit OTP has been sent to ' + res.email + '.');
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  const explore = async (role) => {
    if (busy) return;
    E('');
    B(true);
    try {
      await api('demo/start', { role });
      history.replaceState(null, '', '/');
      await refresh('', true);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  return (
    <div className="login">
      <section className="photo">
        <img src="reading-room.jpg" alt="A sunlit study hall" />
        <div>
          <Brand />
          <h1>Room to focus.</h1>
          <p>Study spaces, memberships and payments in one place.</p>
        </div>
      </section>
      <main>
        <div className="auth">
          <div className="mobilebrand">
            <Brand />
          </div>
          {welcome.library?.logo && (
            <img className="logo" src={welcome.library.logo} alt="Library logo" />
          )}
          <h1>
            {join
              ? 'Create your account'
              : verify
                ? 'Verify your email'
                : reset
                  ? 'Choose a password'
                  : 'Welcome back'}
          </h1>
          <p>
            {welcome.library?.name ||
              (join
                ? 'All fields including email and mobile number are required.'
                : verify
                  ? 'Enter the 6-digit OTP to activate your Folio account.'
                  : 'Sign in to your library workspace.')}
          </p>
          {welcome.library?.description && <p>{welcome.library.description}</p>}
          {join && (
            <div className="seg">
              {['student', 'owner'].map((t) => (
                <button key={t} onClick={() => M(t)} className={mode === t ? 'on' : ''}>
                  {t === 'owner' ? 'Library owner' : 'Student'}
                </button>
              ))}
            </div>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              submit({ ...v, role: mode, code: reset || v.code });
            }}
          >
            {verify && (
              <>
                {field('email', 'Email address', { type: 'email', placeholder: 'you@example.com' })}
                {field('otp', '6-digit OTP', {
                  type: 'text',
                  inputMode: 'numeric',
                  pattern: '[0-9]{6}',
                  maxLength: 6,
                  placeholder: 'Enter 6-digit code',
                  autoComplete: 'one-time-code',
                })}
                {devOtp && (
                  <div className="hint">
                    <b>Local dev mode (SMTP not configured):</b> Your verification OTP is{' '}
                    <code>{devOtp}</code>
                  </div>
                )}
              </>
            )}
            {join && (
              <>
                {field('name', 'Full name')}
                {field('email', 'Email address', { type: 'email', placeholder: 'you@example.com' })}
                {mode === 'owner' ? (
                  <>
                    {field('library', 'Library name')}
                    {field('address', 'Address')}
                  </>
                ) : (
                  <>
                    {field('gender', 'Gender', { choices: ['Unspecified', 'Female', 'Male', 'Other'] })}
                    {field('code', 'Library code', { placeholder: 'e.g. LIB-7890' })}
                    <Scan
                      onRead={(text) => {
                        let code = text;
                        try {
                          code = new URL(text).searchParams.get('join') || text;
                        } catch {
                          try {
                            code = JSON.parse(text).code || text;
                          } catch {
                            code = text;
                          }
                        }
                        change('code', code);
                      }}
                    />
                  </>
                )}
              </>
            )}
            {!reset && !verify &&
              field('phone', 'Mobile number', {
                type: 'tel',
                pattern: '[0-9]{10}',
                placeholder: '10-digit number',
                autoComplete: 'username',
              })}
            {!verify &&
              field('password', 'Password', {
                type: 'password',
                minLength: mode === 'login' ? 1 : 8,
                placeholder: mode === 'login' ? 'Enter your password' : 'At least 8 characters',
                autoComplete: mode === 'login' ? 'current-password' : 'new-password',
              })}
            {(join || mode === 'reset') &&
              field('confirmPassword', 'Confirm password', {
                type: 'password',
                minLength: 8,
                placeholder: 'Re-enter your password',
                autoComplete: 'new-password',
              })}
            {info && <div className="hint">{info}</div>}
            {error && <div className="error">{error}</div>}
            <Btn type="submit" kind="primary" disabled={busy}>
              {busy
                ? 'Please wait…'
                : join
                  ? 'Create account & send OTP'
                  : verify
                    ? 'Verify & activate account'
                    : reset
                      ? 'Reset password'
                      : 'Sign in'}{' '}
              <ArrowRight size={18} />
            </Btn>
            {verify && (
              <Btn disabled={busy || !v.email} onClick={resend}>
                Resend OTP
              </Btn>
            )}
          </form>
          {!reset && (
            <button
              className="link"
              onClick={() => {
                M(join || verify ? 'login' : 'student');
                E('');
                I('');
                O('');
              }}
            >
              {join || verify ? 'Already registered? Sign in' : 'New to Folio? Create an account'}
            </button>
          )}
          {welcome.demo && mode === 'login' && (
            <div className="demo">
              <small>Experience with sample data (no login required)</small>
              <div className="row">
                {[
                  ['Owner', 'owner', Building2],
                  ['Student', 'student', BookOpen],
                  ['Admin', 'admin', KeyRound],
                ].map(([n, role, I]) => (
                  <Btn key={n} disabled={busy} icon={I} onClick={() => explore(role)}>
                    {n}
                  </Btn>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
function App() {
  const [d, D] = useState(),
    [welcome, W] = useState({}),
    [page, P] = useState('Overview'),
    [modal, M] = useState(null),
    [notice, T] = useState(''),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [drawer, L] = useState(false),
    [collapsed, C] = useState(() => {
      try {
        return localStorage.getItem('folio_sidebar') === 'closed';
      } catch {
        return false;
      }
    }),
    [branch, S] = useState(''),
    [focus, F] = useState(''),
    [q, Q] = useState(''),
    [offline, O] = useState(false);
  const timer = useRef(),
    lock = useRef(false),
    version = useRef(0),
    attempt = useRef({});
  const toast = (msg) => {
    T(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(''), 3500);
  };
  const toggleSidebar = () => {
    C((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('folio_sidebar', next ? 'closed' : 'open');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const open = (kind, data = {}, extra) => {
    E('');
    M(kind ? { kind, data, extra } : null);
    L(false);
  };
  const go = (s, f = '') => {
    open(null);
    P(s);
    F(f);
    Q('');
    window.scrollTo(0, 0);
  };
  async function refresh(lib = branch, login = false) {
    const ver = ++version.current;
    try {
      const state = await api('state?lib=' + encodeURIComponent(lib));
      if (ver !== version.current) return;
      D(state);
      if (login && state.me.role === 'admin') go('Libraries');
      O(false);
    } catch (e) {
      if (e.message.includes('Sign in')) {
        D(null);
        S('');
        go('Overview');
      } else O(true);
    }
  }
  useEffect(() => {
    api('welcome?code=' + encodeURIComponent(new URLSearchParams(location.search).get('join') || ''))
      .then((w) => {
        W(w);
        if (w.signedIn || w.sandbox) refresh('');
        else D(null);
      })
      .catch(() => O(true));
  }, []);
  useEffect(() => {
    if (!d) return;
    const tick = setInterval(() => {
      if (!document.hidden && !lock.current) refresh(branch);
    }, 30000);
    return () => clearInterval(tick);
  }, [!!d, branch]);
  async function act(op, payload = {}, done) {
    if (lock.current) return;
    B(true);
    E('');
    lock.current = true;
    const payload2 = { ...payload, lib: d.lib?.id };
    const fp = op + JSON.stringify(payload2);
    if (attempt.current.fp !== fp) attempt.current = { fp, key: requestId() };
    try {
      const r = await api('do/' + op, payload2, attempt.current.key);
      attempt.current = {};
      open(null);
      if (r.lib) S(r.lib);
      await refresh(r.lib || branch);
      toast(
        r.message ||
          {
            send: 'Message sent',
            book: 'Booking saved',
            renew: 'Renewal saved',
            pay: 'Payment recorded',
            remove: 'Removed',
            refund: 'Refund recorded',
          }[op] ||
          'Changes saved',
      );
      done?.(r);
    } catch (e) {
      E(e.message);
      toast(e.message);
      return false;
    } finally {
      lock.current = false;
      B(false);
    }
    return true;
  }
  async function logout() {
    try {
      await api(d?.sandbox ? 'demo/stop' : 'auth/logout', {});
      ++version.current;
      S('');
      go('Overview');
      D(null);
      history.replaceState(null, '', '/');
      W(await api('welcome'));
    } catch {
      toast('Unable to sign out. Check your connection.');
    }
  }
  if (!d)
    return d === null ? (
      <Login welcome={welcome} refresh={refresh} />
    ) : (
      <div className="loading">
        <Brand />
        {offline ? <Btn onClick={() => refresh('')}>Reconnect</Btn> : 'Opening your workspace…'}
      </div>
    );
  const { me, lib } = d,
    student = me.role === 'student',
    admin = me.role === 'admin';
  const switchBranch = (i) => {
    S(i);
    go('Overview');
    refresh(i);
  };
  const nav = student
    ? member
    : admin
      ? lib
        ? [['Platform', 'Libraries'], ...staff]
        : [['Platform', 'Libraries']]
      : staff;
  const links = nav.flatMap((g) => g.slice(1)),
    unread = d.messages.filter((m) => !m.seen).length;
  const hits = d.students
    .filter(
      (u) => !student && [u.name, u.phone, u.email].join(' ').toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, 4);
  const pages = links.filter((l) => l.toLowerCase().includes(q.toLowerCase()));
  const bHits = d.bookings.filter((b) => b.label.toLowerCase().includes(q.toLowerCase())).slice(0, 3);
  const modalName =
    modal?.extra?.title ||
    {
      detail: 'Booking details',
      book: 'New booking',
      renew: 'Renew membership',
      transfer: 'Move booking',
      room: 'Room designer',
      reference: 'Edit receipt reference',
      payment: 'Payment details',
      profile: 'Student record',
      confirm: 'Confirm action',
      qr: 'Library access',
      account: 'Your account',
      pass: 'Entry pass',
      resetLink: 'Password setup',
      message: 'Send message',
      pay: 'Collect payment',
      refund: 'Record refund',
      request: 'Submit payment',
      visit: 'Check attendance',
      remind: 'Send reminder',
      newLibrary: 'Add library',
      manage: 'Manage library',
      adjustBilling: 'Adjust fee & discount',
      privacy: 'Privacy policy',
      platformBilling: 'Razorpay & platform billing',
      resolve: 'Reply to student',
      password: 'Change password',
      join: 'Join a library',
    }[modal?.kind] ||
    (modal ? (modal.data.id ? 'Edit ' : 'Add ') + modal.kind : '');
  return (
    <Context.Provider
      value={{
        d,
        student,
        admin,
        open,
        go,
        act,
        busy,
        error,
        toast,
        focus,
        switchBranch,
        logout,
        welcome,
        refresh,
      }}
    >
      {drawer && <button className="backdrop" aria-label="Close navigation" onClick={() => L(false)} />}
      <aside className={(drawer ? 'open' : '') + (collapsed ? ' collapsed' : '')}>
        <Brand />
        <div className="switch">
          <span className="branchicon">
            {lib?.logo ? <img src={lib.logo} alt="" /> : <Building2 size={17} />}
          </span>
          <div>
            <b>{lib?.name || 'Platform'}</b>
            <small>{lib?.code || 'All libraries'}</small>
          </div>
          {d.libs.length > 1 && (
            <>
              <ChevronDown size={15} />
              <select
                aria-label="Switch library"
                value={lib?.id || ''}
                onChange={(e) => switchBranch(e.target.value)}
              >
                {d.libs.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <nav>
          {nav.map(([title, ...items]) => (
            <section key={title}>
              <h5>{title}</h5>
              {items.map((k) => {
                const Icon = routes[k],
                  count =
                    k === 'Bookings' && !student
                      ? d.bookings.filter((x) => x.status === 'Requested').length
                      : k === 'Support' && !student
                        ? d.tickets.filter((x) => x.state === 'Open').length
                        : 0;
                return (
                  <button key={k} onClick={() => go(k)} className={page === k ? 'active' : ''}>
                    <Icon size={18} />
                    {k}
                    {count > 0 && <em>{count}</em>}
                  </button>
                );
              })}
            </section>
          ))}
        </nav>
        <div className="userbar">
          <button onClick={() => open('account')} className="row">
            <Avatar u={me} />
            <div>
              <b>{me.name}</b>
              <small>
                {d.sandbox ? 'Preview · ' : ''}
                {admin ? 'Super admin' : student ? 'Student' : 'Library owner'}
              </small>
            </div>
          </button>
          <Btn
            icon={LogOut}
            title={d.sandbox ? 'Exit preview' : 'Sign out'}
            kind="plain"
            onClick={logout}
          />
        </div>
      </aside>
      <button
        type="button"
        className={'rail-arrow' + (drawer ? ' drawer-open' : '') + (collapsed ? ' collapsed' : '')}
        aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
        title={collapsed ? 'Open sidebar' : 'Close sidebar'}
        aria-expanded={!collapsed}
        onClick={() => (window.innerWidth <= 1100 ? L((v) => !v) : toggleSidebar())}
      >
        {drawer ? (
          <ChevronLeft size={15} />
        ) : collapsed ? (
          <ChevronRight size={15} />
        ) : (
          <ChevronLeft size={15} />
        )}
      </button>
      <div className={'workspace' + (collapsed ? ' wide' : '')}>
        <header>
          <Btn icon={Menu} kind="plain hamburger" title="Menu" onClick={() => L(true)} />
          <div className="row crumb">
            <span>Folio</span>
            <ChevronRight size={13} />
            <b>{admin && !lib ? 'Libraries' : page}</b>
          </div>
          <div className="search global">
            <Search size={17} />
            <input
              value={q}
              placeholder={student ? 'Search your library' : 'Search students, desks or pages'}
              onChange={(e) => Q(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') Q('');
              }}
            />
            {q && (
              <div className="results">
                {pages.map((k) => (
                  <button key={k} onClick={() => go(k)}>
                    {k}
                  </button>
                ))}
                {hits.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      Q('');
                      open('profile', u);
                    }}
                  >
                    <Person id={u.id} />
                  </button>
                ))}
                {bHits.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      Q('');
                      open('detail', b);
                    }}
                  >
                    {b.label} · {b.plan} · {b.status}
                  </button>
                ))}
                {!(pages.length + hits.length + bHits.length) && <Empty>No matches</Empty>}
              </div>
            )}
          </div>
          {!student && lib && (
            <Btn
              kind="plain deskonly"
              icon={QrCode}
              title="Library QR codes"
              onClick={() => open('qr')}
            />
          )}
          {!(admin && !lib) && (
            <button className="bell" aria-label="Inbox" onClick={() => go('Inbox')}>
              <Bell size={19} />
              {unread > 0 && <i />}
            </button>
          )}
          <button title="Your profile" onClick={() => open('account')}>
            <Avatar u={me} />
          </button>
        </header>
        {d.sandbox && (
          <div className="sandbox-bar" role="status">
            <span>
              <b>Sample preview</b> · Exploring isolated dummy data. Nothing here affects your live
              database.
            </span>
            <Btn kind="plain" onClick={logout}>
              Exit preview
            </Btn>
          </div>
        )}
        <main key={page + branch + focus}>
          {offline && <div className="error">Connection lost. Showing the last synced view.</div>}
          {page === 'Libraries' || (admin && !lib) ? (
            <Network />
          ) : d.suspended ? (
            <Empty>Library {lib.status.toLowerCase()}. Contact the platform administrator.</Empty>
          ) : !lib ? (
            <>
              <Title title="Your library">
                <Btn icon={Plus} onClick={() => open(student ? 'join' : 'newLibrary')}>
                  {student ? 'Join library' : 'Add library'}
                </Btn>
              </Title>
              {d.branches.map((l) => (
                <div key={l.id} className="card">
                  <b>{l.name}</b>
                  <p>{l.address}</p>
                </div>
              ))}
            </>
          ) : page === 'Overview' ? (
            <Home />
          ) : page === 'Reports' ? (
            <Finance />
          ) : page === 'Seat map' ? (
            <MapView />
          ) : (
            <Records page={page} />
          )}
        </main>
        <div className="mobile-nav">
          {(admin && !lib
            ? ['Libraries']
            : student
              ? ['Overview', 'Seat map', 'Entry pass', 'Payments']
              : ['Overview', 'Seat map', 'Bookings', 'Payments']
          ).map((k) => {
            const Icon = routes[k];
            return (
              <button key={k} className={k === page ? 'here' : ''} onClick={() => go(k)}>
                <Icon size={19} />
                {k}
              </button>
            );
          })}
          <button onClick={() => L(true)}>
            <Menu size={19} />
            More
          </button>
        </div>
      </div>
      {modal && (
        <Modal
          key={modal.kind + (modal.data.id || '')}
          title={modalName}
          close={() => open(null)}
          large={['room', 'book', 'renew', 'transfer'].includes(modal.kind)}
          extraClass={modal.kind === 'room' ? 'xlarge' : ''}
        >
          {modal.kind === 'room' ? (
            <LayoutEditor room={modal.data} />
          ) : ['book', 'renew', 'transfer'].includes(modal.kind) ? (
            <Book {...modal} />
          ) : [
              'detail',
              'payment',
              'profile',
              'qr',
              'account',
              'pass',
              'resetLink',
              'confirm',
              'privacy',
            ].includes(modal.kind) ? (
            <Details {...modal} />
          ) : (
            <Editor {...modal} />
          )}
        </Modal>
      )}
      {notice && !modal && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
