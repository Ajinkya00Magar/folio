import { useState } from 'react';
import {
  Armchair,
  Plus,
  Pencil,
  Move,
  DoorOpen,
  Droplet,
  BookOpen,
  ArrowUpRight,
  UserRound,
  Wrench,
  Plug,
  Trash2,
  LockKeyhole,
} from 'lucide-react';
import { useApp, Btn, Field, Form, Title, cash, fmt, add, find, options, Empty, Person } from './ui';
import { conflicts } from './overlap';
const tools = {
  Door: DoorOpen,
  Water: Droplet,
  Shelves: BookOpen,
  Stairs: ArrowUpRight,
  Reception: UserRound,
  Restroom: UserRound,
};
const modes = ['Cash', 'UPI', 'Card', 'Bank'];
function Floor({ room, choose, selected, status, edit = false, drag }) {
  return (
    <div className="floor-scroll">
      <div
        className={'floor ' + (edit ? 'edit' : '')}
        style={{
          gridTemplateColumns: 'repeat(' + room.cols + ',minmax(0,1fr))',
          minWidth: room.cols * 49,
          maxWidth: room.cols * 92,
        }}
      >
        {room.cells.map((c, i) => {
          const state = status?.(c) || '',
            I = tools[c.type],
            active = selected === (edit ? i : c.id) && selected != null;
          return (
            <button
              type="button"
              key={i}
              disabled={!edit && c.type !== 'Desk'}
              title={c.label ? c.label + ' · ' + (c.reserved ? 'Women only · ' : '') + state : c.type}
              aria-label={c.type === 'Desk' ? c.label + ' • ' + state : c.type}
              aria-pressed={active}
              draggable={edit}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
              onDragOver={(e) => {
                if (edit) e.preventDefault();
              }}
              onDrop={(e) => {
                if (edit) {
                  e.preventDefault();
                  drag(+e.dataTransfer.getData('text/plain'), i);
                }
              }}
              onClick={() => choose(edit ? i : c)}
              className={['cell', c.type, state, active ? 'selected' : ''].join(' ')}
            >
              {I ? (
                <I size={18} />
              ) : c.type === 'Desk' ? (
                <>
                  <span>{c.label}</span>
                  {c.reserved && <LockKeyhole size={10} />}
                  {c.maintenance && <Wrench size={11} />}
                </>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function chooseStatus(d, c, criteria, except) {
  if (c.type !== 'Desk') return '';
  if (c.maintenance) return 'Maintenance';
  const b = d.busy.find(
    (x) => x.seat === c.id && (!except || x.id !== except) && conflicts(x, criteria),
  );
  return b ? (b.state === 'Requested' ? 'Held' : 'Booked') : c.reserved ? 'Restricted' : 'Free';
}
function Legend() {
  return (
    <div className="legend">
      {['Free', 'Booked', 'Held', 'Restricted', 'Maintenance', 'Selected'].map((x) => (
        <span key={x}>
          <i className={x} />
          {x}
        </span>
      ))}
    </div>
  );
}
export function MapView() {
  const { d, open, student } = useApp();
  const shifts = d.shifts.filter((x) => x.active);
  const [s, S] = useState(''),
    [r, R] = useState(''),
    [date, D] = useState(d.today),
    [selected, C] = useState('');
  const room = d.rooms.find((x) => x.id === r) || d.rooms[0],
    shift = shifts.find((x) => x.id === s) || shifts[0];
  const test = {
    ...(shift || { startTime: '00:00', endTime: '00:00' }),
    start: date || d.today,
    end: date || d.today,
  };
  const status = (c) => chooseStatus(d, c, test);
  const c = room?.cells.find((x) => x.id === selected);
  const occ = c && d.busy.find((x) => x.seat === c.id && conflicts(x, test));
  const b = occ && find(d.bookings, occ.id);
  return (
    <>
      <Title title="Seat map" sub="Choose a room and shift to check availability.">
        {!student && (
          <Btn icon={Plus} onClick={() => open('room')}>
            Add room
          </Btn>
        )}
        <Btn
          kind="primary"
          icon={Plus}
          onClick={() => open('book', { room: room?.id, shift: shift?.id, start: date })}
        >
          New booking
        </Btn>
      </Title>
      {!room ? (
        <Empty>No rooms yet</Empty>
      ) : (
        <>
          <div className="toolbar card">
            <Field
              label="Building · floor · room"
              value={room.id}
              set={(v) => {
                R(v);
                C('');
              }}
              choices={options(d.rooms, (x) => x.building + ' · ' + x.floor + ' · ' + x.name)}
            />
            <Field label="Date" value={date} type="date" min={d.today} set={D} />
            <Field
              label="Shift"
              choices={options(shifts, (x) => x.name + ' · ' + x.startTime + ' – ' + x.endTime)}
              value={shift?.id}
              set={S}
            />
          </div>
          <div className="split floorlayout">
            <section className="card">
              <div className="between">
                <h2>{room.name}</h2>
                {!student && (
                  <Btn icon={Pencil} onClick={() => open('room', room)}>
                    Edit layout
                  </Btn>
                )}
              </div>
              <Legend />
              <Floor {...{ room, selected, status }} choose={(x) => C(x.id)} />
              <small>
                {room.cells.filter((x) => status(x) === 'Free').length} unrestricted desks available ·{' '}
                {room.cells.filter((x) => x.type === 'Desk').length} total
              </small>
            </section>
            <section className="card stack">
              {c ? (
                <>
                  <div className="row">
                    <Armchair />
                    <h2>Desk {c.label}</h2>
                  </div>
                  <b>{status(c)}</b>
                  <p>
                    {c.category}
                    {c.socket ? ' · Power outlet' : ''}
                    {c.reserved ? ' · Women only' : ''}
                  </p>
                  {b?.id && (
                    <>
                      <Person id={b.user} />
                      <Btn onClick={() => open('detail', b)}>Booking details</Btn>
                    </>
                  )}
                  {!occ && !c.maintenance && (
                    <Btn
                      kind="primary"
                      onClick={() =>
                        open('book', { seat: c.id, room: room.id, shift: shift?.id, start: date })
                      }
                    >
                      Book this desk
                    </Btn>
                  )}
                </>
              ) : (
                <>
                  <div className="between">
                    <h2>Room summary</h2>
                    <Armchair size={19} />
                  </div>
                  <p>
                    {room.name} · {shift?.name}
                  </p>
                  <div className="lines">
                    {['Free', 'Restricted', 'Booked', 'Held', 'Maintenance'].map((k) => (
                      <div className="between" key={k}>
                        <span className="row legend">
                          <i className={k} />
                          {k}
                        </span>
                        <b>{room.cells.filter((x) => status(x) === k).length}</b>
                      </div>
                    ))}
                  </div>
                  <small>Choose a numbered desk to see its details and booking options.</small>
                </>
              )}
              {d.lib.chart && (
                <a href={d.lib.chart} download="room-map.png">
                  <img className="chartimage" src={d.lib.chart} alt="Room chart" />
                </a>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
export function Book({ kind, data }) {
  const { d, student, act, open, go } = useApp(),
    renew = kind === 'renew',
    move = kind === 'transfer';
  const shifts = d.shifts.filter((x) => x.active),
    plans = d.plans.filter((p) => p.active && shifts.some((s) => s.id === p.shift));
  const [v, V] = useState({
    room:
      data.room || d.rooms.find((r) => r.cells.some((c) => c.id === data.seat))?.id || d.rooms[0]?.id,
    seat: data.seat || '',
    user: student ? d.me.id : data.user || '',
    start: renew
      ? data.end >= d.today
        ? add(data.end, 1)
        : d.today
      : (data.start && data.start >= d.today) || move
        ? data.start
        : d.today,
    plan: plans.find((p) => p.id === data.planId || p.shift === data.shift)?.id || plans[0]?.id,
    mode: 'Cash',
    discount: 0,
  });
  const set = (k, val) => V((o) => ({ ...o, [k]: val }));
  const plan = find(plans, v.plan),
    s = move ? data : find(shifts, plan.shift),
    room = find(d.rooms, v.room);
  const days = move ? 1 + (Date.parse(data.end) - Date.parse(data.start)) / 86400000 : plan.days;
  const end = add(v.start, days - 1),
    test = { ...s, start: v.start || d.today, end: end || d.today };
  const seat = find(room.cells || [], v.seat);
  const status = (c) => chooseStatus(d, c, test, move ? data.id : null);
  const reg = d.bookings.some(
    (b) => b.user === v.user && !['Cancelled', 'Rejected', 'Lapsed'].includes(b.status),
  )
    ? 0
    : d.lib.fee;
  const price = Math.max(0, plan.price - Math.round(100 * Number(v.discount || 0))),
    part = v.partial ? Math.round(100 * Number(v.paid || 0)) : price;
  const valid =
    seat.id &&
    !['Maintenance', 'Held', 'Booked'].includes(status(seat)) &&
    (!seat.reserved || find(d.students, v.user).gender === 'Female');
  const f = (k, label, props) => <Field {...{ label, value: v[k], set: (x) => set(k, x), ...props }} />;
  if (!room.id || (!move && !plan.id))
    return (
      <div className="stack">
        <Empty>{!room.id ? 'Add a study room before booking.' : 'No active plans are available.'}</Empty>
        {!student && <Btn onClick={() => go(!room.id ? 'Seat map' : 'Plans & shifts')}>Go to setup</Btn>}
      </div>
    );
  return (
    <Form
      label={
        move
          ? 'Save transfer'
          : student
            ? 'Request approval'
            : renew
              ? 'Renew & collect'
              : 'Confirm booking'
      }
      disabled={!valid || !v.user}
      submit={() =>
        act(kind, { ...v, id: data.id, paid: student ? 0 : part / 100 }, (r) =>
          open('detail', { id: r.id || data.id }),
        )
      }
    >
      {!student && !renew && !move ? (
        f('user', 'Student', {
          wide: true,
          required: true,
          choices: [
            ['', 'Choose a student'],
            ...options(
              d.students.filter((x) => x.active),
              (u) => u.name + ' · ' + u.phone,
            ),
          ],
        })
      ) : (
        <div className="wide">
          <Person id={v.user} />
        </div>
      )}
      {f('start', 'Start date', {
        type: 'date',
        required: true,
        disabled: renew,
        min: move ? undefined : d.today,
      })}
      {move ? (
        <div>
          <small>Current shift</small>
          {s.shift} · {s.startTime} – {s.endTime}
        </div>
      ) : (
        f('plan', 'Shift & price', {
          choices: options(
            plans,
            (p) =>
              find(shifts, p.shift).name + ' · ' + p.name + ' · ' + p.days + ' days · ' + cash(p.price),
          ),
        })
      )}
      <div className="hint wide">
        {s.startTime} – {s.endTime} · {days} days · Through {fmt(end, true)}
        {student && !move ? ' · Requests hold a seat for 24 hours.' : ''}
      </div>
      {!renew && (
        <>
          <Field
            label="Room"
            wide
            choices={options(d.rooms, (x) => x.name + ' · ' + x.floor)}
            value={room.id}
            set={(r) => V({ ...v, room: r, seat: '' })}
          />
          <div className="wide">
            <Legend />
            <Floor room={room} selected={v.seat} status={status} choose={(c) => set('seat', c.id)} />
            {d.lib.chart && (
              <details>
                <summary>Room diagram</summary>
                <img className="chartimage" src={d.lib.chart} alt="Room layout" />
              </details>
            )}
          </div>
        </>
      )}
      <div className={'wide ' + (!valid && v.seat ? 'error' : 'hint')}>
        {!v.seat
          ? 'Select a desk'
          : !valid
            ? 'This desk is unavailable for the selected dates or eligibility.'
            : 'Desk ' + seat.label + ' • ' + seat.category}
      </div>
      {!move && (
        <>
          {!student && (
            <>
              {f('discount', 'Discount (₹)', {
                type: 'number',
                min: 0,
                max: plan.price / 100,
                step: '.01',
              })}
              {f('mode', 'Payment method', { choices: modes })}
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!v.partial}
                  onChange={(e) => set('partial', e.target.checked)}
                />
                Part payment / pay later
              </label>
              {v.partial ? (
                f('paid', 'Plan amount paid now (₹)', {
                  type: 'number',
                  min: 0,
                  max: price / 100,
                  required: true,
                  step: '.01',
                })
              ) : (
                <span />
              )}
              {f('ref', 'Receipt or transaction reference')}
              {f('locker', 'Locker number')}
            </>
          )}
          {f('notes', 'Notes', { wide: true })}
          <div className="wide bill">
            <span>
              Plan <b>{cash(price)}</b>
            </span>
            <span>
              Registration <b>{cash(reg)}</b>
            </span>
            {student ? (
              <span>
                Once approved <b>{cash(price + reg)}</b>
              </span>
            ) : (
              <>
                <span>
                  Collect now <b>{cash(reg + part)}</b>
                </span>
                <span>
                  Due later <b>{cash(price - part)}</b>
                </span>
              </>
            )}
          </div>
        </>
      )}
    </Form>
  );
}
export function LayoutEditor({ room }) {
  const { act, open, toast } = useApp();
  const [r, R] = useState({
    name: '',
    building: 'Main building',
    floor: 'Ground floor',
    rows: 4,
    cols: 9,
    ...room,
  });
  const [tool, T] = useState('Desk'),
    [prefix, P] = useState('A'),
    [sel, S] = useState(null),
    [undo, U] = useState([]);
  const cells = r.cells || Array.from({ length: r.rows * r.cols }, () => ({ type: 'Aisle' }));
  function apply(list) {
    U([...undo.slice(-29), cells]);
    R({ ...r, cells: list });
  }
  function cell(c, i) {
    return {
      ...c,
      type: 'Desk',
      label: prefix + String(i + 1).padStart(2, '0'),
      socket: true,
      category: 'Standard',
    };
  }
  function paint(i) {
    S(i);
    if (tool === 'Inspect') return;
    const c = cells[i];
    if (['Maintenance', 'Women only'].includes(tool)) {
      if (c.type !== 'Desk') return toast('Choose a desk first.');
      const k = tool === 'Maintenance' ? 'maintenance' : 'reserved';
      apply(cells.map((x, j) => (j === i ? { ...c, [k]: !c[k] } : x)));
    } else {
      let n = 0;
      while (cells.some((c) => c.label === cell({}, n).label)) n++;
      apply(
        cells.map((x, j) =>
          i !== j ? x : tool === 'Desk' ? (c.type === 'Desk' ? c : cell({}, n)) : { type: tool },
        ),
      );
    }
  }
  function patch(k, v) {
    apply(cells.map((c, i) => (i === sel ? { ...c, [k]: v } : c)));
  }
  const c = cells[sel];
  return (
    <Form
      label="Save layout"
      submit={() => act('room', { ...r, cells })}
      footer={
        room.id && (
          <Btn
            kind="danger"
            icon={Trash2}
            onClick={() => open('confirm', room, { op: 'remove', kind: 'rooms' })}
          >
            Delete room
          </Btn>
        )
      }
    >
      {['name', 'building', 'floor'].map((k) => (
        <Field
          key={k}
          label={k === 'name' ? 'Room name' : k === 'floor' ? 'Floor' : 'Building'}
          required
          value={r[k]}
          set={(v) => R({ ...r, [k]: v })}
        />
      ))}
      <Field label="Desk prefix" maxLength={6} value={prefix} set={P} />
      {!room.id &&
        ['rows', 'cols'].map((k) => (
          <Field
            key={k}
            label={k === 'rows' ? 'Rows' : 'Columns'}
            type="number"
            min={1}
            max={24}
            value={r[k]}
            set={(v) => {
              R({ ...r, [k]: Math.max(1, Math.min(+v, 24)), cells: null });
              U([]);
              S(null);
            }}
          />
        ))}
      <div className="wide stack">
        <div className="row wrap">
          <Field
            label="Tool"
            choices={[
              'Inspect',
              'Desk',
              'Aisle',
              'Wall',
              'Door',
              'Water',
              'Stairs',
              'Reception',
              'Restroom',
              'Shelves',
              'Maintenance',
              'Women only',
            ]}
            set={T}
            value={tool}
          />
          {!room.id && (
            <Btn
              icon={Plus}
              onClick={() => {
                let count = 0;
                apply(
                  cells.map((c, i) =>
                    r.cols >= 5 && i % r.cols === Math.floor(r.cols / 2)
                      ? { type: 'Aisle' }
                      : cell({}, count++),
                  ),
                );
              }}
            >
              Fill with desks
            </Btn>
          )}
          <Btn
            disabled={!undo.length}
            onClick={() => {
              R({ ...r, cells: undo.at(-1) });
              U(undo.slice(0, -1));
            }}
          >
            Undo
          </Btn>
        </div>
        <small className="row">
          <Move size={15} />
          Pick a tool, then tap a cell. Drag cells to swap positions.
        </small>
        <Floor
          edit
          room={{ ...r, cells }}
          choose={paint}
          selected={sel}
          drag={(a, b) => {
            if (!cells[a]) return;
            const next = [...cells];
            [next[a], next[b]] = [next[b], next[a]];
            apply(next);
            S(b);
          }}
        />
      </div>
      {c?.type === 'Desk' && (
        <>
          <Field label="Desk ID" value={c.label} required set={(v) => patch('label', v)} />
          <Field
            label="Type"
            value={c.category}
            choices={['Standard', 'Locker', 'Cabin']}
            set={(v) => patch('category', v)}
          />
          <label className="check">
            <input type="checkbox" checked={!!c.socket} onChange={() => patch('socket', !c.socket)} />
            <Plug size={16} /> Power outlet
          </label>
        </>
      )}
    </Form>
  );
}
