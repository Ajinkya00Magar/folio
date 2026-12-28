import { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  ArrowUpDown,
  X,
  Download,
  Search,
  Check,
  ImagePlus,
  Camera,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import jsQR from 'jsqr';
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const cash = (n) =>
  '₹' + Number((n || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const fmt = (s, full = false) =>
  s
    ? new Date(s).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        ...(full ? { year: 'numeric' } : {}),
        timeZone: 'Asia/Kolkata',
      })
    : '—';
export const time = (s) =>
  s
    ? new Date(s).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '—';
export const iso = (s) => (s ? new Date(Date.parse(s) + 19800000).toISOString().slice(0, 10) : '');
export const add = (s, n) =>
  s && Number.isFinite(Date.parse(s))
    ? new Date(Date.parse(s) + n * 86400000).toISOString().slice(0, 10)
    : '';
export const sum = (xs, fn) => xs.reduce((s, x) => s + Number(fn(x) || 0), 0);
export const find = (xs, k) => xs.find((v) => v.id === k) || {};
export const options = (xs, f = (x) => x.name) => xs.map((v) => [v.id, f(v)]);
export const sorted = (xs) =>
  [...xs].sort((a, b) =>
    String(b.at || b.entry || b.date).localeCompare(String(a.at || a.entry || a.date)),
  );
export const initials = (n) =>
  (n || '?')
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
export const requestId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
export async function api(path, body, key) {
  const r = await fetch(
    '/api/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Request-Id': key || requestId() },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await r.json();
  if (!r.ok) {
    const err = Error(data.error || 'Please try again.');
    err.data = data;
    throw err;
  }
  return data;
}
export function Brand() {
  return (
    <div className="brand">
      <img width="36" height="36" src="/folio.svg" alt="" />
      Folio
    </div>
  );
}
export function Avatar({ u }) {
  return u.photo ? (
    <img className="avatar" alt="" src={u.photo} />
  ) : (
    <span className={'avatar av' + ((u.name || '').charCodeAt(0) % 5)}>{initials(u.name)}</span>
  );
}
export function Person({ id, sub }) {
  const { d } = useApp();
  const u = find(d.students, id);
  return (
    <div className="row">
      <Avatar u={u} />
      <div>
        <b>{u.name || 'Former member'}</b>
        {sub !== false && <small>{sub || u.phone}</small>}
      </div>
    </div>
  );
}
export function Title({ title, sub, children }) {
  return (
    <div className="between head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row wrap">{children}</div>
    </div>
  );
}
export function Badge({ children }) {
  const tone = [
    'Confirmed',
    'Settled',
    'Active',
    'Resolved',
    'Available',
    'In',
    'Published',
    'Paid',
  ].includes(children)
    ? 'good'
    : ['Cancelled', 'Rejected', 'Suspended', 'Due', 'Expired', 'Refund', 'Inactive', 'Lapsed'].includes(
          children,
        )
      ? 'bad'
      : ['Review', 'Pending', 'Requested', 'Open', 'Checkout', 'Upcoming'].includes(children)
        ? 'warn'
        : '';
  return <span className={'pill ' + tone}>{children}</span>;
}
export function Btn({ icon: Icon, children, kind = '', ...props }) {
  return (
    <button type="button" className={'btn ' + kind} {...props}>
      {Icon && <Icon size={17} />}
      {children}
    </button>
  );
}
export function Empty({ children = 'No records yet' }) {
  return (
    <div className="empty">
      <Inbox size={23} />
      {children}
    </div>
  );
}
export function Field({
  label,
  as,
  type = 'text',
  choices,
  value,
  set,
  wide,
  required = false,
  ...props
}) {
  const attrs = {
    value: value ?? '',
    required,
    ...props,
    onChange: (e) => set(e.target.value),
    'aria-label': typeof label === 'string' ? label : undefined,
  };
  return (
    <label className={wide ? 'wide' : ''}>
      {label}
      {choices ? (
        <select {...attrs}>
          {choices.map((c) =>
            Array.isArray(c) ? (
              <option key={c[0]} value={c[0]}>
                {c[1]}
              </option>
            ) : (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
      ) : as === 'area' ? (
        <textarea rows="3" {...attrs} />
      ) : (
        <input type={type} {...attrs} />
      )}
    </label>
  );
}
export function Upload({ label, set, value }) {
  const { toast } = useApp();
  return (
    <div className="upload wide">
      <label>
        <ImagePlus size={16} />
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > 1048576 || !['image/png', 'image/jpeg'].includes(file.type)) {
              toast('Use PNG or JPEG up to 1 MB.');
              e.target.value = '';
              return;
            }
            const reader = new FileReader();
            reader.onload = () => set(reader.result);
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {value && (
        <>
          <img src={value} alt="Current upload" />
          <Btn icon={X} kind="plain" aria-label="Clear image" onClick={() => set('')} />
        </>
      )}
    </div>
  );
}
export function Code({ text, label }) {
  const [image, change] = useState('');
  useEffect(() => {
    let ok = true;
    api('qr', { text })
      .then((r) => {
        if (ok) change(r.image);
      })
      .catch(() => change(''));
    return () => {
      ok = false;
    };
  }, [text]);
  return (
    <div className="qr">
      {image ? (
        <>
          <img src={image} alt={label} />
          <a className="link" download={label + '.png'} href={image}>
            <Download size={15} />
            Save {label}
          </a>
        </>
      ) : (
        'Preparing QR…'
      )}
    </div>
  );
}
export function Scan({ onRead }) {
  const [err, set] = useState('');
  const [live, setLive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
  };
  useEffect(() => stopCamera, []);
  const startCamera = async () => {
    set('');
    if (!navigator.mediaDevices?.getUserMedia) {
      set('Live camera unavailable in this browser. Use Upload QR photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setLive(true);
      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return stopCamera();
        video.srcObject = stream;
        video.play().catch(() => {});
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const tick = () => {
          if (!streamRef.current) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(pixels.data, canvas.width, canvas.height)?.data;
            if (code) {
              stopCamera();
              onRead(code);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      });
    } catch {
      set('Camera permission denied or unavailable. Use Upload QR photo instead.');
      stopCamera();
    }
  };
  return (
    <div className="wide stack">
      <div className="row wrap">
        <Btn icon={Camera} onClick={() => (live ? stopCamera() : startCamera())}>
          {live ? 'Stop camera' : 'Live scan QR'}
        </Btn>
        <label className="scan">
          <Camera size={16} />
          Upload QR photo
          <input
            hidden
            type="file"
            accept="image/*"
            capture="environment"
            onChange={async (e) => {
              try {
                const f = e.target.files[0];
                if (!f) return;
                const img = await createImageBitmap(f),
                  c = document.createElement('canvas'),
                  scale = Math.min(1, 1500 / Math.max(img.width, img.height));
                c.width = img.width * scale;
                c.height = img.height * scale;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0, c.width, c.height);
                img.close();
                const pixels = ctx.getImageData(0, 0, c.width, c.height);
                const data = jsQR(pixels.data, c.width, c.height)?.data;
                if (!data) throw Error();
                onRead(data);
                set('');
              } catch {
                set('No readable QR found. Try a clearer photo.');
              } finally {
                e.target.value = '';
              }
            }}
          />
        </label>
      </div>
      {live && (
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ width: '100%', maxWidth: 320, borderRadius: 10, border: '1px solid var(--line)' }}
        />
      )}
      {err && <small className="error">{err}</small>}
    </div>
  );
}
export function Modal({ title, children, large, extraClass = '', close }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      className={[large ? 'large' : '', extraClass].filter(Boolean).join(' ')}
    >
      <div className="between modtitle">
        <h2>{title}</h2>
        <Btn kind="plain" icon={X} aria-label="Close" onClick={close} />
      </div>
      <div className="inside">{children}</div>
    </dialog>
  );
}
export function Form({ submit, children, label = 'Save changes', footer, disabled }) {
  const { busy, error } = useApp();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="fields">{children}</div>
      {error && <div className="error">{error}</div>}
      <div className="foot">
        {footer}
        <Btn kind="primary" type="submit" disabled={busy || disabled} icon={Check}>
          {busy ? 'Saving…' : label}
        </Btn>
      </div>
    </form>
  );
}
function download(name, rows) {
  const data = rows
    .map((row) =>
      row
        .map((v) => {
          let x = String(v ?? '');
          if (/^[=+@-]/.test(x)) x = "'" + x;
          return '"' + x.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF', data], { type: 'text/csv' }));
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}
export function Grid({
  rows,
  cols,
  name,
  tools,
  search = 'Search records',
  focus = '',
  compact = false,
  onRow,
}) {
  const [filter, Q] = useState(focus),
    [sort, S] = useState([-1, 1]),
    [page, P] = useState(0);
  const get = (x, i) => {
    const c = cols[i];
    return (c[2] || c[1])(x);
  };
  const raw = (r) => cols.map((c, i) => get(r, i)).map((v) => (typeof v === 'object' ? '' : v));
  const list = compact
    ? rows
    : rows.filter((r) => raw(r).join(' ').toLowerCase().includes(filter.toLowerCase().trim()));
  if (sort[0] >= 0)
    list.sort(
      (a, b) =>
        sort[1] *
        String(get(a, sort[0])).localeCompare(String(get(b, sort[0])), undefined, { numeric: true }),
    );
  const n = 12,
    pg = Math.max(0, Math.min(page, Math.ceil(list.length / n) - 1));
  return (
    <div className="gridwrap">
      {!compact && (
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input
              placeholder={search}
              value={filter}
              onChange={(e) => {
                Q(e.target.value);
                P(0);
              }}
            />
          </div>
          {tools}
          <Btn
            icon={Download}
            title="Export filtered CSV"
            onClick={() => download(name, [cols.map((c) => c[0]), ...list.map(raw)])}
          >
            CSV
          </Btn>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {cols.map(([k], i) => (
                <th key={i}>
                  {compact || !k || k === 'Actions' ? (
                    k
                  ) : (
                    <button onClick={() => S([i, sort[0] === i ? -sort[1] : 1])}>
                      {k}
                      <ArrowUpDown size={12} />
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(pg * n, pg * n + n).map((r) => (
              <tr key={r.id} className={onRow ? 'clickable' : ''} onClick={() => onRow?.(r)}>
                {cols.map((c, i) => (
                  <td key={i}>{c[1](r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <Empty>No matching records</Empty>}
      {!compact && (
        <div className="between pagination">
          <span>{list.length} records</span>
          {list.length > n && (
            <div className="row">
              <Btn icon={ChevronLeft} aria-label="Previous" disabled={!pg} onClick={() => P(pg - 1)} />
              {pg + 1} / {Math.ceil(list.length / n)}
              <Btn
                icon={ChevronRight}
                aria-label="Next"
                disabled={(pg + 1) * n >= list.length}
                onClick={() => P(pg + 1)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
