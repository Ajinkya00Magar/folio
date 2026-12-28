import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import nodemailer from 'nodemailer';
import { open, run, id, close, empty, type Data } from './store.ts';
import { seed } from './seed.ts';
import { branch, createUser, execute, hash, issueEmailOtp } from './actions.ts';
import {
  digest,
  email,
  get,
  maintenance,
  need,
  phone,
  platformConfig,
  plus,
  Problem,
  str,
  today,
  token,
  visible,
  when,
} from './core.ts';
const env = process.env,
  isVercel = !!env.VERCEL,
  prod = env.NODE_ENV === 'production' || isVercel,
  sandboxEnabled = env.DEMO === 'true' || (!prod && env.DEMO !== 'false'),
  seedDb = !prod && env.DEMO_SEED_DB === 'true';
let readyPromise: Promise<void> | undefined;
function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      if (isVercel && !env.MONGODB_URI)
        throw Error('Set MONGODB_URI in Vercel Environment Variables.');
      await open();
      await run(true, (d) => {
        if (prod && d.users.some((x) => x.sample))
          throw Error('Use a fresh production database. Demo accounts cannot be deployed.');
        if (!d.users.length) {
          if (seedDb) seed(d);
          else if (env.ADMIN_PHONE && env.ADMIN_PASSWORD)
            createUser(
              d,
              { phone: env.ADMIN_PHONE, name: 'Folio Admin', password: env.ADMIN_PASSWORD },
              'admin',
            );
        }
        maintenance(d);
      });
    })().catch((e) => {
      readyPromise = undefined;
      throw e;
    });
  }
  return readyPromise;
}
if (!isVercel) await ensureReady();
const app = express();
if (env.TRUST_PROXY === '1' || isVercel) app.set('trust proxy', 1);
app.use((_q, _s, next) => ensureReady().then(() => next(), next));
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'img-src': ["'self'", 'data:', 'blob:'],
        'upgrade-insecure-requests': prod ? [] : null,
      },
    },
    strictTransportSecurity: prod ? undefined : false,
  }),
  compression(),
  express.json({ limit: '6mb' }),
);
app.use('/api', (_q, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api/auth', rateLimit({ windowMs: 600000, limit: 50 }));
app.use('/api', rateLimit({ windowMs: 60000, limit: 350 }));
app.use((req, res, next) => {
  if (
    req.method === 'POST' &&
    (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site')
  )
    return void res.status(403).json({ error: 'Use the same site.' });
  next();
});
const wrap =
  (fn: (q: Request, s: Response) => Promise<any>) => (q: Request, s: Response, next: NextFunction) =>
    fn(q, s).catch(next);
const sid = (q: Request) => digest(q.headers.cookie?.match(/(?:^|; *)folio=([a-f0-9]{48})/)?.[1] || '');
const sandboxSid = (q: Request) =>
  digest(q.headers.cookie?.match(/(?:^|; *)folio_sandbox=([a-f0-9]{48})/)?.[1] || '');
type SandboxEntry = {
  data: Data;
  userId: string;
  role: 'owner' | 'student' | 'admin';
  until: number;
};
const sandboxes = new Map<string, SandboxEntry>();
const SANDBOX_TTL = 2 * 3600000;
function pruneSandboxes() {
  const now = Date.now();
  for (const [k, v] of sandboxes) if (v.until <= now) sandboxes.delete(k);
}
function activeSandbox(q: Request): SandboxEntry | undefined {
  if (!sandboxEnabled) return undefined;
  const key = sandboxSid(q);
  const entry = sandboxes.get(key);
  if (!entry) return undefined;
  if (entry.until <= Date.now()) {
    sandboxes.delete(key);
    return undefined;
  }
  return entry;
}
function current(d: Data, q: Request) {
  const session = d.sessions.find((s) => s.id === sid(q) && s.until > Date.now());
  const u = session && d.users.find((x) => x.id === session.user && x.active);
  need(u, 'Sign in to continue.', 401);
  return u;
}
app.get(
  '/health',
  wrap(async (_, s) => s.json(await run(false, () => ({ ok: true })))),
);
app.get(
  '/api/welcome',
  wrap(async (q, s) =>
    s.json(
      await run(false, (d) => {
        const l = d.libs.find(
          (l) => l.code === String(q.query.code || '').toUpperCase() && l.status === 'Active',
        );
        const realSignedIn = d.sessions.some((t) => t.id === sid(q) && t.until > Date.now());
        const sb = !realSignedIn ? activeSandbox(q) : undefined;
        return {
          signedIn: realSignedIn,
          sandbox: !!sb,
          demo: sandboxEnabled,
          publicUrl: env.PUBLIC_URL,
          appUrl: env.APP_URL,
          library: l && { name: l.name, logo: l.logo, description: l.description },
        };
      }),
    ),
  ),
);
app.post(
  '/api/demo/start',
  wrap(async (q, s) => {
    need(sandboxEnabled, 'Sample preview is disabled.', 403);
    pruneSandboxes();
    const role = q.body?.role;
    need(role === 'owner' || role === 'student' || role === 'admin', 'Choose a preview role.');
    sandboxes.delete(sandboxSid(q));
    const data = empty();
    seed(data);
    maintenance(data);
    const user = data.users.find((u) => u.role === role);
    need(user, 'Preview role unavailable.');
    const secret = token();
    sandboxes.set(digest(secret), {
      data,
      userId: user.id,
      role,
      until: Date.now() + SANDBOX_TTL,
    });
    if (q.headers.cookie?.includes('folio='))
      s.clearCookie('folio', { httpOnly: true, sameSite: 'lax', secure: prod });
    s.cookie('folio_sandbox', secret, {
      httpOnly: true,
      sameSite: 'lax',
      secure: prod,
      maxAge: SANDBOX_TTL,
    });
    s.json({ role, sandbox: true });
  }),
);
app.post(
  '/api/demo/stop',
  wrap(async (q, s) => {
    sandboxes.delete(sandboxSid(q));
    s.clearCookie('folio_sandbox', { httpOnly: true, sameSite: 'lax', secure: prod });
    s.json({});
  }),
);
app.post(
  '/api/auth/:op',
  wrap(async (q, s) => {
    const op = q.params.op,
      p = q.body,
      secret = token();
    const result = await run(true, (d) => {
      if (op === 'logout') {
        d.sessions = d.sessions.filter((x) => x.id !== sid(q));
        return { cookie: false };
      }
      let u: Data['users'][number] | undefined;
      if (op === 'register') {
        const owner = p.role === 'owner';
        const l = d.libs.find((x) => x.code === String(p.code).toUpperCase() && x.status === 'Active');
        need(owner || l, 'Check the library code.');
        u = createUser(d, p, owner ? 'owner' : 'student', owner ? undefined : l?.id, {
          requireEmail: true,
          active: false,
        });
        let libId = l?.id || '';
        if (owner) {
          const v = branch(d, u, p.library, p.address, 'Pending');
          libId = v.id;
        }
        const otp = issueEmailOtp(d, u, libId);
        return {
          cookie: false,
          needsVerification: true,
          email: u.email,
          phone: u.phone,
          ...(!prod && !env.SMTP_URL ? { devOtp: otp } : {}),
        };
      } else if (op === 'verify-otp') {
        const addr = email(p.email);
        const otp = str(p.otp, 6);
        need(/^\d{6}$/.test(otp), 'Enter the 6-digit OTP code.');
        u = d.users.find((x) => addr && x.email === addr);
        if (!u || !u.emailOtp) return { error: 'No pending verification found for this email.', status: 404 };
        if (u.emailVerified) return { error: 'Email is already verified. Sign in to continue.', status: 400 };
        if ((u.emailOtpAttempts || 0) >= 5)
          return { error: 'Too many invalid attempts. Request a new OTP.', status: 429 };
        if (!u.emailOtpUntil || u.emailOtpUntil <= Date.now())
          return { error: 'OTP has expired. Request a new code.', status: 400 };
        if (digest(otp) !== u.emailOtp) {
          u.emailOtpAttempts = (u.emailOtpAttempts || 0) + 1;
          return {
            error: 'Incorrect OTP. ' + (5 - u.emailOtpAttempts) + ' attempts remaining.',
            status: 400,
          };
        }
        u.emailVerified = true;
        u.active = true;
        delete u.emailOtp;
        delete u.emailOtpUntil;
        delete u.emailOtpAttempts;
        delete u.emailOtpSentAt;
        d.sessions.push({ id: digest(secret), user: u.id, until: Date.now() + 86400000 });
        return { cookie: true, role: u.role };
      } else if (op === 'resend-otp') {
        const addr = email(p.email);
        need(addr, 'Enter a valid email address.');
        u = d.users.find((x) => x.email === addr);
        need(u, 'Account not found for this email.', 404);
        need(!u.emailVerified, 'Email is already verified. Sign in to continue.');
        if (u.emailOtpSentAt && Date.now() - u.emailOtpSentAt < 30000)
          need(false, 'Please wait 30 seconds before requesting another OTP.', 429);
        const otp = issueEmailOtp(d, u, u.lib || '');
        return {
          cookie: false,
          sent: true,
          email: u.email,
          ...(!prod && !env.SMTP_URL ? { devOtp: otp } : {}),
        };
      } else if (op === 'reset') {
        u = d.users.find(
          (x) => x.reset === digest(str(p.code)) && x.resetUntil > Date.now() && x.active,
        );
        need(u, 'Reset link has expired.');
        u.password = hash(p.password);
        delete u.reset;
        d.sessions = d.sessions.filter((x) => x.user !== u!.id);
      } else {
        need(op === 'login');
        const tel = phone(p.phone);
        u = d.users.find((x) => x.phone === tel);
        need(u && bcrypt.compareSync(String(p.password), u.password), 'Incorrect mobile or password.', 401);
        if (u.emailVerified === false && !u.active)
          return {
            cookie: false,
            error: 'Please verify your email with the OTP before signing in.',
            needsVerification: true,
            email: u.email,
            status: 403,
          };
        need(u.active, 'Account disabled.', 401);
      }
      d.sessions.push({ id: digest(secret), user: u.id, until: Date.now() + 86400000 });
      return { cookie: true, role: u.role };
    });
    if ('error' in result && result.error) {
      const { error, status, ...extra } = result as any;
      return void s.status(status || 400).json({ error, ...extra });
    }
    const { cookie: setCookie, ...payload } = result as any;
    sandboxes.delete(sandboxSid(q));
    if (q.headers.cookie?.includes('folio_sandbox='))
      s.clearCookie('folio_sandbox', { httpOnly: true, sameSite: 'lax', secure: prod });
    if (setCookie || op === 'logout')
      s.cookie('folio', secret, {
        httpOnly: true,
        sameSite: 'lax',
        secure: prod,
        maxAge: op === 'logout' ? 0 : 86400000,
      });
    if ((op === 'register' || op === 'resend-otp') && env.SMTP_URL) {
      if (isVercel) await worker().catch((e) => console.error(e.message));
      else worker().catch((e) => console.error(e.message));
    }
    s.json(payload);
  }),
);
app.get(
  '/api/state',
  wrap(async (q, s) => {
    const lib = String(q.query.lib || '');
    const real = await run(false, (d) => {
      const session = d.sessions.find((t) => t.id === sid(q) && t.until > Date.now());
      const u = session && d.users.find((x) => x.id === session.user && x.active);
      return u ? { ...visible(d, u, lib), sandbox: false } : null;
    });
    if (real) return void s.json(real);
    const sb = activeSandbox(q);
    if (sb) {
      const u = sb.data.users.find((x) => x.id === sb.userId && x.active);
      need(u, 'Preview session ended.', 401);
      return void s.json({ ...visible(sb.data, u, lib), sandbox: true, smtp: false });
    }
    need(false, 'Sign in to continue.', 401);
  }),
);
app.post(
  '/api/qr',
  wrap(async (q, s) => {
    const text = str(q.body.text, 700);
    s.json({
      image: await QRCode.toDataURL(text, { width: 520, margin: 3, errorCorrectionLevel: 'M' }),
    });
  }),
);
async function gateway(path: string, creds: { keyId: string; keySecret: string }, payload?: any) {
  const auth = Buffer.from(creds.keyId + ':' + creds.keySecret).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/payment_links' + path, {
    method: payload ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  need(r.ok, 'Unable to verify with Razorpay. Check the configured Key ID and Key Secret.', 502);
  return (await r.json()) as any;
}
async function syncPlatformPayment(pid: string, create = false) {
  const { r, creds } = await run(false, (d) => {
    const cfg = platformConfig(d);
    need(cfg.configured, 'Razorpay credentials are not configured by the admin.');
    return {
      r: get(d.platformPayments, pid),
      creds: { keyId: cfg.razorpayKeyId, keySecret: cfg.razorpayKeySecret },
    };
  });
  if (r.state === 'Settled') return;
  const v = create
    ? await gateway('', creds, {
        amount: r.amount,
        currency: 'INR',
        description: 'Folio platform plan • ' + r.tier + ' (' + r.number + ')',
        reference_id: r.id,
        expire_by: Math.floor(r.until / 1000),
        accept_partial: false,
      })
    : await gateway('/' + str(r.provider), creds);
  need(
    v.reference_id === r.id && v.currency === 'INR' && v.amount === r.amount,
    'Provider returned unexpected details.',
  );
  await run(true, (d) => {
    const p = get(d.platformPayments, r.id);
    if (p.state === 'Settled') return;
    p.checked = Date.now();
    if (create) {
      p.provider = v.id;
      p.url = v.short_url;
    }
    if (v.status === 'paid' && v.amount_paid === p.amount) {
      p.state = 'Settled';
      p.ref = v.id;
      p.paidAt = when();
      const l = d.libs.find((x) => x.id === p.lib);
      if (l) {
        l.tier = p.tier;
        if (l.status === 'Pending') l.status = 'Active';
        const base = l.subscriptionUntil && l.subscriptionUntil >= today() ? l.subscriptionUntil : today();
        l.subscriptionUntil = plus(base, p.days || 30);
      }
      d.audit.push({
        lib: p.lib,
        id: id(),
        at: when(),
        actor: 'Razorpay',
        action: 'Verified platform subscription payment',
        detail: p.tier + ' • ' + p.number,
      });
    } else if (['cancelled', 'expired'].includes(v.status)) p.state = 'Expired';
  });
}
app.post(
  '/api/do/:op',
  wrap(async (q, s) => {
    const op = String(q.params.op),
      p = q.body;
    const key = str(q.get('X-Request-Id'), 100);
    const fingerprint = digest(JSON.stringify(p));
    const hasReal = await run(false, (d) =>
      d.sessions.some((t) => t.id === sid(q) && t.until > Date.now()),
    );
    if (!hasReal) {
      const sb = activeSandbox(q);
      if (sb) {
        const u = sb.data.users.find((x) => x.id === sb.userId && x.active);
        need(u, 'Preview session ended.', 401);
        need(
          !['checkout', 'reconcile', 'platformCheckout', 'platformReconcile'].includes(op),
          'Online Razorpay checkout is disabled in sample preview. Use your real Admin account with Razorpay keys to test live payment links.',
          400,
        );
        const prior = sb.data.requests.find((r) => r.key === key && r.user === u.id);
        if (prior) {
          need(prior.op === op && prior.fingerprint === fingerprint, 'Request reference reused.', 409);
          return void s.json({ ...prior.result, replayed: true });
        }
        const result = execute(sb.data, u, op, { ...p, session: sandboxSid(q) });
        sb.data.requests.push({
          id: key + '-' + u.id,
          user: u.id,
          key,
          op,
          fingerprint,
          result: op === 'reset' ? {} : result,
          until: Date.now() + 86400000,
        });
        sb.until = Date.now() + SANDBOX_TTL;
        return void s.json(result);
      }
    }
    const response = await run(true, (d) => {
      const u = current(d, q);
      const prior = d.requests.find((r) => r.key === key && r.user === u.id);
      if (prior) {
        need(prior.op === op && prior.fingerprint === fingerprint, 'Request reference reused.', 409);
        return { ...prior.result, replayed: true };
      }
      let result;
      if (op === 'platformReconcile') {
        const r = get(d.platformPayments, p.id);
        need(
          r.provider && (u.role === 'admin' || get(d.libs, r.lib).owner === u.id),
          'Access denied.',
          403,
        );
        result = { id: r.id };
      } else result = execute(d, u, op, { ...p, session: sid(q) });
      d.requests.push({
        id: key + '-' + u.id,
        user: u.id,
        key,
        op,
        fingerprint,
        result: op === 'reset' ? {} : result,
        until: Date.now() + 86400000,
      });
      return result;
    });
    if (op === 'platformCheckout' && !response.replayed)
      try {
        await syncPlatformPayment(response.id, true);
        const created = await run(false, (d) => get(d.platformPayments, response.id));
        return void s.json({ ...response, url: created.url, number: created.number });
      } catch (e) {
        await run(true, (d) => {
          get(d.platformPayments, response.id).state = 'Failed';
        });
        throw e;
      }
    if (op === 'platformReconcile') {
      await syncPlatformPayment(response.id);
      const updated = await run(false, (d) => get(d.platformPayments, response.id));
      return void s.json({
        ...response,
        state: updated.state,
        message:
          updated.state === 'Settled'
            ? 'Payment verified! Library plan upgraded to ' + updated.tier + '.'
            : 'Payment status: ' + updated.state,
      });
    }
    s.json(response);
  }),
);
app.use(express.static('public'));
app.use((error: any, _q: Request, s: Response, _next: NextFunction) => {
  const expected = error instanceof Problem;
  if (!expected) console.error(error.message);
  s.status(expected ? error.status : 500).json({
    error: expected ? error.message : 'Request failed. Check your connection and try again.',
  });
});
let working = false;
async function worker() {
  if (working) return;
  working = true;
  try {
    pruneSandboxes();
    const tasks = await run(true, (d) => {
      maintenance(d);
      return {
        mail: d.mail.filter((m) => m.attempts < 5 && m.next <= Date.now()).slice(0, 20),
        pays: d.platformPayments
          .filter((p) => p.provider && p.state === 'Checkout')
          .sort((a, b) => (a.checked || 0) - (b.checked || 0))
          .slice(0, 25),
      };
    });
    for (const p of tasks.pays) await syncPlatformPayment(p.id).catch(() => {});
    if (env.SMTP_URL) {
      const smtp = nodemailer.createTransport(env.SMTP_URL);
      for (const m of tasks.mail) {
        try {
          await smtp.sendMail({ from: env.MAIL_FROM, to: m.to, subject: m.title, text: m.body });
          await run(true, (d) => {
            d.mail = d.mail.filter((x) => x.id !== m.id);
          });
        } catch {
          await run(true, (d) => {
            const v = get(d.mail, m.id);
            v.attempts++;
            v.next = Date.now() + 300000;
          });
        }
      }
    }
  } finally {
    working = false;
  }
}
if (!isVercel) {
  const timer = setInterval(() => worker().catch((e) => console.error(e.message)), 60000);
  const port = Number(env.PORT || 5000);
  const server = app.listen(port, env.HOST || '127.0.0.1', () =>
    console.log(
      'Folio • http://localhost:' +
        port +
        (seedDb ? ' • Seeded test DB' : ' • Clean DB (sample preview isolated)'),
    ),
  );
  for (const sig of ['SIGTERM', 'SIGINT'])
    process.on(sig, () => {
      clearInterval(timer);
      server.close(() => void close());
    });
}
export default app;
