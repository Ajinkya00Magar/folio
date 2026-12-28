import { useState, useMemo } from 'react';
import {
  Armchair,
  Plus,
  Pencil,
  Move,
  DoorOpen,
  Droplet,
  BookOpen,
  Footprints,
  BellRing,
  Bath,
  BrickWall,
  Wrench,
  Plug,
  Trash2,
  LockKeyhole,
  ZoomIn,
  ZoomOut,
  Maximize2,
  LayoutGrid,
  Map as MapIcon,
  Hash,
  CheckSquare,
  Paintbrush,
  MousePointerClick,
  AlertTriangle,
  Undo2,
  Eraser,
  ArrowLeft,
  CalendarDays,
  Clock,
  Zap,
  Lightbulb,
  Wifi,
  VolumeX,
  MapPin,
  RotateCw,
} from 'lucide-react';
import {
  useApp,
  Btn,
  Field,
  Form,
  Title,
  cash,
  fmt,
  add,
  find,
  options,
  Empty,
  Person,
  Badge,
} from './ui';
import { conflicts } from './overlap';

const FAC_ICON = {
  Door: DoorOpen,
  Wall: BrickWall,
  Water: Droplet,
  Shelves: BookOpen,
  Stairs: Footprints,
  Reception: BellRing,
  Restroom: Bath,
};
const ORIENTATIONS = [
  ['SINGLE', 'Single (North)'],
  ['SINGLE_NORTH', 'Facing North'],
  ['SINGLE_SOUTH', 'Facing South'],
  ['SINGLE_WEST', 'Facing West'],
  ['SINGLE_EAST', 'Facing East'],
  ['DOUBLE_TOP', 'Double · Top'],
  ['DOUBLE_BOTTOM', 'Double · Bottom'],
];
const CHAIR_ROT = {
  SINGLE: 0,
  SINGLE_NORTH: 0,
  DOUBLE_BOTTOM: 0,
  SINGLE_SOUTH: 180,
  DOUBLE_TOP: 180,
  SINGLE_WEST: 270,
  SINGLE_EAST: 90,
};
const CHAIR_IMG = {
  Free: '/seats/chair-available.png',
  Booked: '/seats/chair-occupied.png',
  Held: '/seats/chair-reserved.png',
  Restricted: '/seats/chair-reserved.png',
  Maintenance: '/seats/chair-maintenance.png',
  Selected: '/seats/chair-selected.png',
};
const CELL_TYPES = [
  'Desk',
  'Aisle',
  'Empty',
  'Door',
  'Wall',
  'Water',
  'Stairs',
  'Reception',
  'Restroom',
  'Shelves',
];
const modes = ['Cash', 'UPI', 'Card', 'Bank'];

function chooseStatus(d, c, criteria, except) {
  if (c.type !== 'Desk') return '';
  if (c.maintenance) return 'Maintenance';
  const b = d.busy.find(
    (x) => x.seat === c.id && (!except || x.id !== except) && conflicts(x, criteria),
  );
  return b ? (b.state === 'Requested' ? 'Held' : 'Booked') : c.reserved ? 'Restricted' : 'Free';
}

function Floor({
  room,
  choose,
  selected,
  multiSel,
  status,
  edit = false,
  drag,
  headers = false,
  zoom = 100,
  onHeaderClick,
  dupLabels,
}) {
  const cellSize = Math.round(62 * (zoom / 100));
  const showLabels = cellSize >= 50;
  const rows = Array.from({ length: room.rows }, (_, r) => r);
  const cols = Array.from({ length: room.cols }, (_, c) => c);

  return (
    <div className="floor-scroll">
      <div
        className={'matrix-wrap ' + (edit ? 'edit' : '')}
        style={{
          gridTemplateColumns: (headers ? '30px ' : '') + `repeat(${room.cols}, ${cellSize}px)`,
        }}
      >
        {headers && <div className="mh-corner" />}
        {headers &&
          cols.map((c) => (
            <button
              type="button"
              key={'ch-' + c}
              className="mh-btn"
              title={edit ? `Click to delete column C${c + 1}` : `Column C${c + 1}`}
              onClick={() => onHeaderClick?.('col', c)}
            >
              C{c + 1}
            </button>
          ))}
        {rows.map((r) => (
          <>
            {headers && (
              <button
                type="button"
                key={'rh-' + r}
                className="mh-btn"
                title={edit ? `Row R${r + 1}` : `Row R${r + 1}`}
                onClick={() => onHeaderClick?.('row', r)}
              >
                R{r + 1}
              </button>
            )}
            {cols.map((col) => {
              const i = r * room.cols + col;
              const c = room.cells[i] || { type: 'Empty' };
              const state = status?.(c) || (c.type === 'Desk' ? (c.maintenance ? 'Maintenance' : c.reserved ? 'Restricted' : 'Free') : '');
              const I = FAC_ICON[c.type];
              const isMulti = multiSel?.has(i);
              const active = (selected === (edit ? i : c.id) && selected != null) || isMulti;
              const rot = CHAIR_ROT[c.orientation || 'SINGLE'] ?? 0;
              const isDouble = c.orientation === 'DOUBLE_TOP' || c.orientation === 'DOUBLE_BOTTOM';
              const isDup = c.type === 'Desk' && dupLabels?.has(String(c.label || '').toUpperCase());
              const chairSrc = active && !edit ? CHAIR_IMG.Selected : CHAIR_IMG[state] || CHAIR_IMG.Free;
              return (
                <button
                  type="button"
                  key={'cell-' + i}
                  disabled={!edit && c.type !== 'Desk'}
                  title={
                    c.type === 'Desk'
                      ? `${c.label || '(no #)'} · ${c.category || 'Standard'}${c.reserved ? ' · Women only' : ''}${c.socket ? ' · Power' : ''} · ${state}`
                      : c.label
                        ? `${c.type}: ${c.label}`
                        : c.type
                  }
                  aria-label={c.type === 'Desk' ? `${c.label} • ${state}` : c.type}
                  aria-pressed={active}
                  draggable={edit}
                  style={{ width: cellSize, height: cellSize }}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
                  onDragOver={(e) => {
                    if (edit) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    if (edit) {
                      e.preventDefault();
                      drag?.(+e.dataTransfer.getData('text/plain'), i);
                    }
                  }}
                  onClick={() => choose(edit ? i : c)}
                  className={[
                    'cell',
                    'mcell',
                    c.type,
                    state,
                    active ? 'selected' : '',
                    isMulti ? 'multi' : '',
                    isDup ? 'dup' : '',
                    isDouble ? 'double' : '',
                  ].join(' ')}
                >
                  {c.type === 'Desk' ? (
                    (() => {
                      const ori = c.orientation || 'SINGLE';
                      const isDoubleTop = ori === 'DOUBLE_TOP';
                      const isDoubleBottom = ori === 'DOUBLE_BOTTOM';
                      const isSouth = ori === 'SINGLE_SOUTH';
                      const isWest = ori === 'SINGLE_WEST';
                      const isEast = ori === 'SINGLE_EAST';
                      const isHoriz = isWest || isEast;
                      const deskBottom = isDoubleTop || isSouth;
                      const labelText = c.label || '?';
                      return (
                        <span className={'seat-arch ' + (isHoriz ? 'horiz' : 'vert')}>
                          {!isHoriz && (
                            <>
                              <i className={'wing left ' + (deskBottom ? 'bot' : 'top')} />
                              <i className={'wing right ' + (deskBottom ? 'bot' : 'top')} />
                            </>
                          )}
                          {!isHoriz && !deskBottom && (
                            <span className="desk-bar top">
                              {isDoubleBottom && <i className="dbl-div top" />}
                              <i className="desk-shine" />
                            </span>
                          )}
                          {isWest && <span className="desk-bar side left" />}
                          <span className="chair-box">
                            <img
                              src={chairSrc}
                              alt=""
                              draggable={false}
                              className="chair-img"
                              style={{ transform: `rotate(${rot}deg)` }}
                            />
                            <span
                              className={
                                'desk-num-center ' + (state === 'Booked' && !active ? 'dark' : '')
                              }
                              style={{
                                fontSize:
                                  labelText.length > 4
                                    ? Math.max(7, Math.round(cellSize * 0.16))
                                    : Math.max(8, Math.round(cellSize * 0.19)),
                              }}
                            >
                              {labelText}
                            </span>
                          </span>
                          {!isHoriz && deskBottom && (
                            <span className="desk-bar bot">
                              <i className="desk-shine" />
                              {isDoubleTop && <i className="dbl-div bot" />}
                            </span>
                          )}
                          {isEast && <span className="desk-bar side right" />}
                          <span className="desk-badges">
                            {c.reserved && (
                              <i className="b-lady" title="Women only">
                                L
                              </i>
                            )}
                            {c.category === 'Cabin' && (
                              <i className="b-cabin" title="Cabin">
                                P
                              </i>
                            )}
                            {c.category === 'Locker' && (
                              <i className="b-locker" title="Locker">
                                K
                              </i>
                            )}
                          </span>
                          {c.maintenance && <Wrench size={10} className="desk-maint" />}
                          {c.socket && !c.maintenance && <Plug size={9} className="desk-sock" />}
                          {isDouble && !active && (
                            <span className="double-dot" title="Double-sided table" />
                          )}
                        </span>
                      );
                    })()
                  ) : I ? (
                    <span className="fac-inner">
                      <I size={showLabels ? 17 : 14} />
                      {showLabels && <small>{c.label || c.type}</small>}
                    </span>
                  ) : c.type === 'Aisle' ? (
                    <span className="fac-inner aisle-inner">
                      <Footprints size={showLabels ? 14 : 11} />
                      {showLabels && c.label && <small className="aisle-lbl">{c.label}</small>}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </>
        ))}
      </div>
    </div>
  );
}

function Legend() {
  const [open, setOpen] = useState(false);
  return (
    <div className="legend-wrap">
      <div className="legend">
        {['Free', 'Booked', 'Held', 'Restricted', 'Maintenance', 'Selected'].map((x) => (
          <span key={x}>
            <i className={x} />
            {x}
          </span>
        ))}
        <button type="button" className="link" onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide badges' : 'Badges & icons'}
        </button>
      </div>
      {open && (
        <div className="legend-extra hint">
          <span><b className="badge-dot b-lady">L</b> Women only</span>
          <span><b className="badge-dot b-cabin">P</b> Cabin</span>
          <span><b className="badge-dot b-locker">K</b> With locker</span>
          <span><Plug size={12} /> Power outlet</span>
          <span><span className="double-dot inline" /> Double-sided table</span>
        </div>
      )}
    </div>
  );
}

function ZoomBar({ zoom, setZoom }) {
  return (
    <div className="row zoom-bar">
      <Btn
        kind="plain"
        icon={ZoomOut}
        title="Zoom out"
        onClick={() => setZoom((z) => Math.max(65, z - 15))}
      />
      <small>{zoom}%</small>
      <Btn
        kind="plain"
        icon={ZoomIn}
        title="Zoom in"
        onClick={() => setZoom((z) => Math.min(140, z + 15))}
      />
      <Btn kind="plain" icon={Maximize2} title="Fit / reset zoom" onClick={() => setZoom(100)}>
        Fit
      </Btn>
    </div>
  );
}

function ClassicGrid({ room, status, selected, choose }) {
  const desks = room.cells.filter((c) => c.type === 'Desk');
  const groups = new Map();
  for (const desk of desks) {
    const key = String(desk.label || '?').replace(/\d+$/, '') || 'Desks';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(desk);
  }
  return (
    <div className="stack">
      {[...groups.entries()].map(([grp, list]) => (
        <div key={grp} className="classic-row">
          <span className="row-chip">Row {grp}</span>
          <div className="classic-grid-row">
            {list.map((c) => {
              const st = status(c);
              const act = selected === c.id;
              return (
                <button
                  type="button"
                  key={c.id}
                  className={['classic-tile', st, c.reserved ? 'lady' : '', act ? 'selected' : ''].join(' ')}
                  onClick={() => choose(c)}
                >
                  <div className="classic-bar" />
                  <img
                    src={act ? CHAIR_IMG.Selected : CHAIR_IMG[st] || CHAIR_IMG.Free}
                    alt=""
                    className="chair-img-sm"
                  />
                  <b>{c.label}</b>
                  <small>{st === 'Free' ? 'OPEN' : st.toUpperCase()}</small>
                  <span className="desk-badges">
                    {c.reserved && <i className="b-lady">L</i>}
                    {c.category === 'Cabin' && <i className="b-cabin">P</i>}
                    {c.category === 'Locker' && <i className="b-locker">K</i>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function useRoomCascade(rooms, initialRoomId) {
  const initial = rooms.find((x) => x.id === initialRoomId) || rooms[0];
  const [bldg, setBldg] = useState(initial?.building || '');
  const [floor, setFloor] = useState(initial?.floor || '');
  const [roomId, setRoomId] = useState(initial?.id || '');
  const buildings = [...new Set(rooms.map((x) => x.building))];
  const curBldg = buildings.includes(bldg) ? bldg : buildings[0] || '';
  const floors = [...new Set(rooms.filter((x) => x.building === curBldg).map((x) => x.floor))];
  const curFloor = floors.includes(floor) ? floor : floors[0] || '';
  const matchingRooms = rooms.filter((x) => x.building === curBldg && x.floor === curFloor);
  const room = matchingRooms.find((x) => x.id === roomId) || matchingRooms[0] || rooms[0];
  return {
    buildings,
    floors,
    matchingRooms,
    curBldg,
    curFloor,
    room,
    setBldg: (b) => {
      setBldg(b);
      const first = rooms.find((x) => x.building === b);
      setFloor(first?.floor || '');
      setRoomId(first?.id || '');
    },
    setFloor: (f) => {
      setFloor(f);
      const first = rooms.find((x) => x.building === curBldg && x.floor === f);
      setRoomId(first?.id || '');
    },
    setRoomId,
  };
}

function DeskPodInspector({ room, initialSeatId, d, shift, date, student, status, onBack, onBook, onDetails, onVacate, onToggleMaint }) {
  const desks = useMemo(() => {
    return room.cells
      .filter((x) => x.type === 'Desk')
      .sort((a, b) =>
        String(a.label || '').localeCompare(String(b.label || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        }),
      );
  }, [room]);

  const [activeId, setActiveId] = useState(initialSeatId || desks[0]?.id || '');
  const activeIdx = Math.max(
    0,
    desks.findIndex((x) => x.id === activeId),
  );
  const activeDesk = desks[activeIdx] || desks[0];
  if (!activeDesk) return null;

  const blockStart = Math.floor(activeIdx / 10) * 10;
  const cluster = desks.slice(blockStart, blockStart + 10);
  const topRow = cluster.slice(0, 5);
  const bottomRow = cluster.slice(5, 10);
  const prevDesk = activeIdx > 0 ? desks[activeIdx - 1] : null;
  const nextDesk = activeIdx < desks.length - 1 ? desks[activeIdx + 1] : null;

  const st = status(activeDesk);
  const occ = d.busy.find((x) => x.seat === activeDesk.id && conflicts(x, { ...(shift || { startTime: '00:00', endTime: '00:00' }), start: date || d.today, end: date || d.today }));
  const booking = occ && find(d.bookings, occ.id);
  const unavailable = ['Booked', 'Held', 'Maintenance'].includes(st);

  const capColor = (desk) => {
    if (desk.id === activeDesk.id) return '#18181b';
    const s = status(desk);
    if (s === 'Booked') return '#9ca3af';
    if (s === 'Held') return '#f59e0b';
    if (s === 'Restricted') return '#ec4899';
    if (s === 'Maintenance') return '#64748b';
    return '#22c55e';
  };

  return (
    <div className="pod-root stack">
      {/* Top date / shift / pod range pill */}
      <div className="pod-meta between wrap">
        <div className="row wrap">
          <span className="row">
            <CalendarDays size={15} /> {fmt(date, true)}
          </span>
          <span className="row">
            <Clock size={15} /> {shift ? `${shift.name} · ${shift.startTime} – ${shift.endTime}` : 'Any shift'}
          </span>
        </div>
        <small>
          {room.building} · {room.floor} · {room.name} · Pod {Math.floor(activeIdx / 10) + 1} of{' '}
          {Math.max(1, Math.ceil(desks.length / 10))}
        </small>
      </div>

      {/* Main inspector card */}
      <div className="pod-shell stack">
        {/* Compact vertical-bar legend */}
        <div className="pod-legend row wrap">
          <span><i style={{ background: '#9ca3af' }} /> Occupied</span>
          <span><i style={{ background: '#f59e0b' }} /> Held</span>
          <span><i style={{ background: '#22c55e' }} /> Available</span>
          <span><i style={{ background: '#ec4899' }} /> Women only</span>
          <span><i style={{ background: '#18181b' }} /> Selected</span>
        </div>

        {/* Interactive 10-seat double-sided table pod */}
        <div className="pod-wrap">
          <div className="pod-chairs">
            {topRow.map((desk) => (
              <button
                type="button"
                key={'tc-' + desk.id}
                title={`Desk ${desk.label} · ${status(desk)}`}
                onClick={() => setActiveId(desk.id)}
                className="pod-cap top"
                style={{ background: capColor(desk) }}
              />
            ))}
          </div>

          <div className="pod-table">
            <div className="pod-nums">
              {topRow.map((desk) => (
                <button
                  type="button"
                  key={'tn-' + desk.id}
                  onClick={() => setActiveId(desk.id)}
                  className={desk.id === activeDesk.id ? 'on' : ''}
                >
                  {desk.label}
                  {desk.id === activeDesk.id && <em />}
                </button>
              ))}
            </div>

            <div className="pod-hero between">
              <button
                type="button"
                className="pod-side"
                disabled={!prevDesk}
                onClick={() => prevDesk && setActiveId(prevDesk.id)}
              >
                {prevDesk ? `‹ ${prevDesk.label}` : ''}
              </button>

              <div className="pod-center">
                <strong>{activeDesk.label}</strong>
                <div className={'pod-status ' + st}>
                  <i />
                  {st === 'Free'
                    ? `Available · ${room.floor}`
                    : st === 'Restricted'
                      ? `Women only · ${room.floor}`
                      : st}
                </div>
                <div className="row wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
                  {activeDesk.reserved && <span className="pod-cat lady">Ladies Reserve Section</span>}
                  {activeDesk.category === 'Cabin' && <span className="pod-cat cabin">Premium Cabin</span>}
                  {activeDesk.category === 'Locker' && <span className="pod-cat locker">With Personal Locker</span>}
                </div>
              </div>

              <button
                type="button"
                className="pod-side"
                disabled={!nextDesk}
                onClick={() => nextDesk && setActiveId(nextDesk.id)}
              >
                {nextDesk ? `${nextDesk.label} ›` : ''}
              </button>
            </div>

            {bottomRow.length > 0 && (
              <div className="pod-nums">
                {bottomRow.map((desk) => (
                  <button
                    type="button"
                    key={'bn-' + desk.id}
                    onClick={() => setActiveId(desk.id)}
                    className={desk.id === activeDesk.id ? 'on' : ''}
                  >
                    {desk.label}
                    {desk.id === activeDesk.id && <em />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {bottomRow.length > 0 && (
            <div className="pod-chairs">
              {bottomRow.map((desk) => (
                <button
                  type="button"
                  key={'bc-' + desk.id}
                  title={`Desk ${desk.label} · ${status(desk)}`}
                  onClick={() => setActiveId(desk.id)}
                  className="pod-cap bottom"
                  style={{ background: capColor(desk) }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Study hall preview card */}
        <div className="pod-preview">
          <img src="/reading-room.jpg" alt="Study hall interior" />
          <div className="pod-pin">
            <MapPin size={32} />
          </div>
          <span className="pod-360">
            <RotateCw size={13} /> 360°
          </span>
        </div>

        {/* Compact amenities strip */}
        <div className="pod-amenities row wrap">
          {activeDesk.socket && (
            <span><Zap size={13} /> Power</span>
          )}
          <span><Lightbulb size={13} /> LED Lamp</span>
          <span><Wifi size={13} /> WiFi</span>
          {activeDesk.category === 'Locker' && (
            <span><LockKeyhole size={13} /> Locker</span>
          )}
          <span><VolumeX size={13} /> 0dB Quiet</span>
        </div>

        {booking?.id && (
          <div className="card row between wrap">
            <Person id={booking.user} />
            <div className="row wrap">
              <Btn onClick={() => onDetails(booking)}>Booking details</Btn>
              {!student && (
                <Btn kind="danger" onClick={() => onVacate(booking, activeDesk)}>
                  Vacate seat
                </Btn>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom action dock */}
      <div className="pod-dock between wrap">
        <Btn icon={ArrowLeft} onClick={onBack}>
          Back to seat map
        </Btn>
        <div className="row wrap">
          {!student && !occ && (
            <Btn icon={Wrench} onClick={() => onToggleMaint(activeDesk)}>
              {activeDesk.maintenance ? 'Restore desk' : 'Maintenance'}
            </Btn>
          )}
          {!unavailable && (
            <Btn kind="primary" onClick={() => onBook(activeDesk)}>
              Book Desk {activeDesk.label}
            </Btn>
          )}
        </div>
      </div>
    </div>
  );
}

export function MapView() {
  const { d, open, act, student } = useApp();
  const shifts = d.shifts.filter((x) => x.active);
  const [s, S] = useState(''),
    [date, D] = useState(d.today),
    [selected, C] = useState(''),
    [podOpen, PO] = useState(false),
    [view, V] = useState('floor'),
    [zoom, Z] = useState(100);
  const cas = useRoomCascade(d.rooms, '');
  const room = cas.room,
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
  const openDesk = (desk) => {
    C(desk.id);
    PO(true);
  };
  const [floorFilter, FF] = useState('All Floors');
  const allFloors = [...new Set(d.rooms.map((x) => x.floor))];
  const gridRooms =
    floorFilter === 'All Floors' ? d.rooms : d.rooms.filter((x) => x.floor === floorFilter);
  const gridDesksRoom = {
    cells: gridRooms.flatMap((rm) => rm.cells.filter((x) => x.type === 'Desk')),
  };
  const shiftPlanFee = d.plans.find((p) => p.active && p.shift === shift?.id)?.price;
  return (
    <>
      <div className="top-mode-bar">
        <button
          type="button"
          className={view === 'floor' ? 'on' : ''}
          onClick={() => {
            V('floor');
            PO(false);
          }}
        >
          <MapIcon size={16} /> Floor Plan
        </button>
        <button
          type="button"
          className={view === 'grid' ? 'on' : ''}
          onClick={() => {
            V('grid');
            PO(false);
          }}
        >
          <LayoutGrid size={16} /> Grid View
        </button>
        {!student && (
          <Btn icon={Plus} kind="primary" onClick={() => open('room')}>
            + New Matrix
          </Btn>
        )}
      </div>
      {!room ? (
        <Empty>No rooms yet</Empty>
      ) : podOpen && selected ? (
        <DeskPodInspector
          room={room}
          initialSeatId={selected}
          d={d}
          shift={shift}
          date={date}
          student={student}
          status={status}
          onBack={() => PO(false)}
          onBook={(desk) =>
            open('book', { seat: desk.id, room: room.id, shift: shift?.id, start: date })
          }
          onDetails={(bk) => open('detail', bk)}
          onVacate={(bk, desk) =>
            open('confirm', bk, {
              op: 'cancel',
              title: 'Vacate desk',
              label: 'Cancel booking and vacate Desk ' + desk.label + ' now?',
            })
          }
          onToggleMaint={(desk) => act('toggleMaintenance', { seat: desk.id })}
        />
      ) : (
        <>
          <div className="shift-bar between wrap">
            <div className="row">
              <Clock size={18} />
              <div>
                <small>BATCH / STUDY SHIFT</small>
                <b>{shift ? `${shift.name} • ${shift.startTime}–${shift.endTime}` : 'No shift'}</b>
              </div>
            </div>
            <div className="row wrap">
              {shiftPlanFee > 0 && <span className="fee-chip">{cash(shiftPlanFee)}/term</span>}
              <Field
                label="Date"
                value={date}
                type="date"
                min={d.today}
                set={D}
              />
              <Field
                label="Shift"
                choices={options(shifts, (x) => x.name + ' · ' + x.startTime + ' – ' + x.endTime)}
                value={shift?.id}
                set={S}
              />
            </div>
          </div>

          {view === 'floor' && (
            <div className="selector-pair">
              <div className="selector-card">
                <small>BUILDING</small>
                <Field
                  label="Building"
                  value={cas.curBldg}
                  set={(v) => {
                    cas.setBldg(v);
                    C('');
                  }}
                  choices={cas.buildings}
                />
              </div>
              <div className="selector-card">
                <small>FLOOR / HALL</small>
                <Field
                  label="Floor / Hall"
                  value={room.id}
                  set={(v) => {
                    cas.setRoomId(v);
                    C('');
                  }}
                  choices={options(
                    d.rooms.filter((x) => x.building === cas.curBldg),
                    (x) => x.floor + ' • ' + x.name,
                  )}
                />
              </div>
            </div>
          )}

          {view === 'grid' ? (
            <section className="card stack">
              <div className="between wrap">
                <div className="row wrap">
                  <small><b>Building Floor / Wing:</b></small>
                  <button
                    type="button"
                    className={'chip-btn ' + (floorFilter === 'All Floors' ? 'on' : '')}
                    onClick={() => FF('All Floors')}
                  >
                    All Floors
                  </button>
                  {allFloors.map((fl) => (
                    <button
                      type="button"
                      key={fl}
                      className={'chip-btn ' + (floorFilter === fl ? 'on' : '')}
                      onClick={() => FF(fl)}
                    >
                      {fl}
                    </button>
                  ))}
                </div>
                <Btn
                  kind="primary"
                  icon={Plus}
                  onClick={() => open('book', { room: room?.id, shift: shift?.id, start: date })}
                >
                  New booking
                </Btn>
              </div>
              <Legend />
              <ClassicGrid room={gridDesksRoom} selected={selected} status={status} choose={openDesk} />
            </section>
          ) : (
            <section className="card stack">
              <div className="between wrap">
                <div>
                  <h2>{room.name}</h2>
                  <small>
                    {room.building} • {room.floor} • {room.rows} Rows × {room.cols} Columns · Click any desk to open its seat pod
                  </small>
                </div>
                <div className="row wrap">
                  <ZoomBar zoom={zoom} setZoom={Z} />
                  {!student && (
                    <Btn kind="primary" icon={Pencil} onClick={() => open('room', room)}>
                      Builder
                    </Btn>
                  )}
                  <Btn
                    icon={Plus}
                    onClick={() => open('book', { room: room?.id, shift: shift?.id, start: date })}
                  >
                    Book
                  </Btn>
                </div>
              </div>
              <Legend />
              <Floor {...{ room, selected, status, zoom }} headers choose={openDesk} />
              <small>
                {room.cells.filter((x) => status(x) === 'Free').length} unrestricted desks available ·{' '}
                {room.cells.filter((x) => x.type === 'Desk').length} total
              </small>
            </section>
          )}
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
  const initRoom =
    data.room || d.rooms.find((r) => r.cells.some((c) => c.id === data.seat))?.id || d.rooms[0]?.id;
  const cas = useRoomCascade(d.rooms, initRoom);
  const [zoom, Z] = useState(85);
  const [v, V] = useState({
    room: initRoom,
    seat: data.seat || '',
    user: student ? d.me.id : data.user || '',
    newStudent: false,
    studentName: '',
    studentPhone: '',
    studentEmail: '',
    studentGender: 'Unspecified',
    studentPassword: '',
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
    lockerAmount: 0,
  });
  const set = (k, val) => V((o) => ({ ...o, [k]: val }));
  const plan = find(plans, v.plan),
    s = move ? data : find(shifts, plan.shift),
    room = find(d.rooms, cas.room?.id || v.room);
  const days = move ? 1 + (Date.parse(data.end) - Date.parse(data.start)) / 86400000 : plan.days;
  const end = add(v.start, days - 1),
    test = { ...s, start: v.start || d.today, end: end || d.today };
  const seat = find(room.cells || [], v.seat);
  const status = (c) => chooseStatus(d, c, test, move ? data.id : null);
  const reg = v.newStudent
    ? d.lib.fee
    : d.bookings.some(
          (b) => b.user === v.user && !['Cancelled', 'Rejected', 'Lapsed'].includes(b.status),
        )
      ? 0
      : d.lib.fee;
  const lockerFee = Math.round(100 * Number(v.lockerAmount || 0));
  const price = Math.max(0, plan.price + lockerFee - Math.round(100 * Number(v.discount || 0))),
    part = v.partial ? Math.round(100 * Number(v.paid || 0)) : price;
  const effectiveGender = v.newStudent ? v.studentGender : find(d.students, v.user).gender;
  const valid =
    seat.id &&
    !['Maintenance', 'Held', 'Booked'].includes(status(seat)) &&
    (!seat.reserved || effectiveGender === 'Female');
  const hasStudent = v.newStudent
    ? !!(v.studentName.trim() && /^\d{10}$/.test(v.studentPhone))
    : !!v.user;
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
              : v.newStudent
                ? 'Create student & book'
                : 'Confirm booking'
      }
      disabled={!valid || !hasStudent}
      submit={() =>
        act(kind, { ...v, room: room.id, id: data.id, paid: student ? 0 : part / 100 }, (r) =>
          open('detail', { id: r.id || data.id }),
        )
      }
    >
      {!student && !renew && !move ? (
        <>
          <div className="wide seg">
            <button
              type="button"
              className={!v.newStudent ? 'on' : ''}
              onClick={() => set('newStudent', false)}
            >
              Existing student
            </button>
            <button
              type="button"
              className={v.newStudent ? 'on' : ''}
              onClick={() => set('newStudent', true)}
            >
              + Walk-in student
            </button>
          </div>
          {!v.newStudent ? (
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
            <>
              {f('studentName', 'Full name', { required: true })}
              {f('studentPhone', 'Mobile (10 digits)', {
                type: 'tel',
                pattern: '[0-9]{10}',
                required: true,
              })}
              {f('studentEmail', 'Email (optional)', { type: 'email' })}
              {f('studentGender', 'Gender', {
                choices: ['Unspecified', 'Female', 'Male', 'Other'],
              })}
              {f('studentPassword', 'Portal password (optional)', {
                type: 'password',
                minLength: 8,
                placeholder: 'Leave blank to issue reset link later',
                wide: true,
              })}
            </>
          )}
        </>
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
          {cas.buildings.length > 1 && (
            <Field
              label="Building"
              value={cas.curBldg}
              set={(x) => {
                cas.setBldg(x);
                set('seat', '');
              }}
              choices={cas.buildings}
            />
          )}
          <Field
            label="Room"
            wide={cas.buildings.length <= 1}
            choices={options(
              cas.matchingRooms,
              (x) => x.building + ' · ' + x.floor + ' · ' + x.name,
            )}
            value={room.id}
            set={(r) => {
              cas.setRoomId(r);
              V((o) => ({ ...o, room: r, seat: '' }));
            }}
          />
          <div className="wide stack">
            <div className="between wrap">
              <Legend />
              <ZoomBar zoom={zoom} setZoom={Z} />
            </div>
            <Floor
              room={room}
              selected={v.seat}
              status={status}
              zoom={zoom}
              choose={(c) => set('seat', c.id)}
            />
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
              {f('lockerAmount', 'Locker fee (₹)', { type: 'number', min: 0, step: '.01' })}
              {f('discount', 'Discount (₹)', {
                type: 'number',
                min: 0,
                max: (plan.price + lockerFee) / 100,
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
                f('paid', 'Amount paid now (₹)', {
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
              Plan <b>{cash(plan.price)}</b>
            </span>
            {lockerFee > 0 && (
              <span>
                Locker <b>{cash(lockerFee)}</b>
              </span>
            )}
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
  const [mode, M] = useState('edit'); // 'edit' | 'multi' | 'paint'
  const [tool, T] = useState('Desk');
  const [prefix, P] = useState('A');
  const [autoStart, AS] = useState(1);
  const [zeroPad, ZP] = useState(true);
  const [nextNum, NN] = useState(1);
  const [sel, S] = useState(null);
  const [multi, MS] = useState(() => new Set());
  const [undo, U] = useState([]);
  const [zoom, Z] = useState(90);
  const [bulk, BK] = useState({ type: '', orientation: '', category: '', label: '' });

  const cells = r.cells || Array.from({ length: r.rows * r.cols }, () => ({ type: 'Aisle' }));
  function apply(list, newRows = r.rows, newCols = r.cols) {
    U([...undo.slice(-29), { cells, rows: r.rows, cols: r.cols }]);
    R({ ...r, rows: newRows, cols: newCols, cells: list });
  }

  const dupLabels = useMemo(() => {
    const counts = new Map();
    for (const c of cells) {
      if (c.type === 'Desk' && c.label) {
        const k = String(c.label).trim().toUpperCase();
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
    return new Set([...counts.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [cells]);

  const fmtNum = (n) => prefix.toUpperCase() + (zeroPad ? String(n).padStart(2, '0') : String(n));
  function makeDesk(n) {
    return {
      type: 'Desk',
      label: fmtNum(n),
      socket: true,
      category: 'Standard',
      orientation: 'SINGLE',
    };
  }

  function resize(where, kind = 'Aisle') {
    const { rows, cols } = r;
    if ((where === 'top' || where === 'bottom') && rows >= 30)
      return toast('Maximum 30 rows reached.');
    if ((where === 'left' || where === 'right') && cols >= 30)
      return toast('Maximum 30 columns reached.');
    if (where === 'top') {
      const add = Array.from({ length: cols }, () => ({ type: kind }));
      apply([...add, ...cells], rows + 1, cols);
    } else if (where === 'bottom') {
      const add = Array.from({ length: cols }, () => ({ type: kind }));
      apply([...cells, ...add], rows + 1, cols);
    } else if (where === 'left') {
      const next = [];
      for (let y = 0; y < rows; y++) {
        next.push({ type: kind }, ...cells.slice(y * cols, y * cols + cols));
      }
      apply(next, rows, cols + 1);
    } else if (where === 'right') {
      const next = [];
      for (let y = 0; y < rows; y++) {
        next.push(...cells.slice(y * cols, y * cols + cols), { type: kind });
      }
      apply(next, rows, cols + 1);
    }
    MS(new Set());
    S(null);
  }

  function handleHeader(kind, idx) {
    if (mode === 'multi' && kind === 'row') {
      const next = new Set(multi);
      for (let c = 0; c < r.cols; c++) next.add(idx * r.cols + c);
      MS(next);
      return;
    }
    if (kind === 'row' && r.rows <= 1) return toast('At least 1 row required.');
    if (kind === 'col' && r.cols <= 1) return toast('At least 1 column required.');
    const label = kind === 'row' ? `row R${idx + 1}` : `column C${idx + 1}`;
    if (!window.confirm(`Delete ${label}? Active bookings on removed desks will block saving.`))
      return;
    if (kind === 'row') {
      const next = cells.filter((_, i) => Math.floor(i / r.cols) !== idx);
      apply(next, r.rows - 1, r.cols);
    } else {
      const next = cells.filter((_, i) => i % r.cols !== idx);
      apply(next, r.rows, r.cols - 1);
    }
    MS(new Set());
    S(null);
  }

  function clickCell(i) {
    if (mode === 'edit') {
      S(i);
      return;
    }
    if (mode === 'multi') {
      const next = new Set(multi);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      MS(next);
      S(i);
      return;
    }
    // Paint mode
    S(i);
    const c = cells[i];
    if (tool === 'Number +1') {
      if (c.type !== 'Desk') return toast('Click a desk to number it.');
      apply(cells.map((x, j) => (j === i ? { ...c, label: fmtNum(nextNum) } : x)));
      NN(nextNum + 1);
      return;
    }
    if (tool === 'Erase #') {
      if (c.type !== 'Desk') return toast('Click a desk to erase its number.');
      apply(cells.map((x, j) => (j === i ? { ...c, label: '' } : x)));
      return;
    }
    if (['Maintenance', 'Women only'].includes(tool)) {
      if (c.type !== 'Desk') return toast('Choose a desk first.');
      const k = tool === 'Maintenance' ? 'maintenance' : 'reserved';
      apply(cells.map((x, j) => (j === i ? { ...c, [k]: !c[k] } : x)));
      return;
    }
    let n = 1;
    while (cells.some((x) => x.label === fmtNum(n))) n++;
    apply(
      cells.map((x, j) =>
        i !== j ? x : tool === 'Desk' ? (c.type === 'Desk' ? c : makeDesk(n)) : { type: tool },
      ),
    );
  }

  function patch(k, v) {
    apply(cells.map((c, i) => (i === sel ? { ...c, [k]: v } : c)));
  }

  function applyBulk(extra = {}) {
    if (!multi.size) return toast('Select cells first.');
    let count = autoStart;
    const next = cells.map((c, i) => {
      if (!multi.has(i)) return c;
      if (extra.clear) return { type: 'Empty' };
      const targetType = bulk.type || c.type;
      if (targetType !== 'Desk')
        return { type: targetType, ...(bulk.label ? { label: bulk.label } : {}) };
      const base =
        c.type === 'Desk'
          ? { ...c }
          : {
              ...makeDesk(count++),
            };
      if (bulk.orientation) base.orientation = bulk.orientation;
      if (bulk.category) base.category = bulk.category;
      if (extra.reserved !== undefined) base.reserved = extra.reserved;
      if (extra.maintenance !== undefined) base.maintenance = extra.maintenance;
      if (extra.socket !== undefined) base.socket = extra.socket;
      return base;
    });
    apply(next);
    toast(`Updated ${multi.size} cells`);
  }

  function autoNumber() {
    let n = Math.max(1, Number(autoStart) || 1);
    apply(
      cells.map((c) => (c.type === 'Desk' ? { ...c, label: fmtNum(n++) } : c)),
    );
    toast(`Numbered ${n - (Number(autoStart) || 1)} desks`);
  }

  function clearNumbers() {
    apply(cells.map((c) => (c.type === 'Desk' ? { ...c, label: '' } : c)));
  }

  function applyTemplate(name) {
    const { rows, cols } = r;
    let count = 1;
    if (name === 'fill') {
      apply(
        cells.map((_, i) =>
          cols >= 5 && i % cols === Math.floor(cols / 2) ? { type: 'Aisle' } : makeDesk(count++),
        ),
      );
    } else if (name === 'ladies') {
      apply(
        cells.map((_, i) => {
          const row = Math.floor(i / cols);
          const col = i % cols;
          if (cols >= 5 && col === Math.floor(cols / 2))
            return { type: row === rows - 1 ? 'Door' : 'Aisle', label: row === rows - 1 ? 'Entry' : '' };
          const d = makeDesk(count++);
          if (row === 0) d.reserved = true;
          return d;
        }),
      );
    } else if (name === 'dual') {
      const a1 = Math.floor(cols / 3);
      const a2 = Math.floor((cols * 2) / 3);
      apply(
        cells.map((_, i) => {
          const col = i % cols;
          if (cols >= 6 && (col === a1 || col === a2)) return { type: 'Aisle' };
          return makeDesk(count++);
        }),
      );
    } else if (name === 'clear') {
      apply(Array.from({ length: rows * cols }, () => ({ type: 'Empty' })));
    }
  }

  const c = cells[sel];
  const selRow = sel != null ? Math.floor(sel / r.cols) + 1 : 0;
  const selCol = sel != null ? (sel % r.cols) + 1 : 0;
  const [boxDraft, setBoxDraft] = useState(null);
  const openBox = (i) => {
    const cellObj = cells[i] || { type: 'Aisle' };
    setBoxDraft({
      idx: i,
      type: cellObj.type,
      orientation: cellObj.orientation || 'SINGLE',
      category: cellObj.category || 'Standard',
      label: cellObj.label || '',
      reserved: !!cellObj.reserved,
      maintenance: !!cellObj.maintenance,
      socket: cellObj.socket !== false,
    });
  };
  const applyBoxDraft = () => {
    if (!boxDraft) return;
    const { idx, type, orientation, category, label, reserved, maintenance, socket } = boxDraft;
    if (type === 'Desk') {
      let lbl = String(label || '').trim().toUpperCase();
      if (!lbl) {
        let n = 1;
        while (cells.some((x, j) => j !== idx && x.label === fmtNum(n))) n++;
        lbl = fmtNum(n);
      }
      apply(
        cells.map((x, j) =>
          j === idx
            ? {
                ...(x.id ? { id: x.id } : {}),
                type: 'Desk',
                label: lbl,
                orientation,
                category,
                reserved,
                maintenance,
                socket,
              }
            : x,
        ),
      );
    } else {
      apply(
        cells.map((x, j) =>
          j === idx ? (label.trim() ? { type, label: label.trim() } : { type }) : x,
        ),
      );
    }
    setBoxDraft(null);
  };
  const onCellClick = (i) => {
    if (mode === 'edit') {
      S(i);
      openBox(i);
      return;
    }
    clickCell(i);
  };
  const setBoxPreset = (preset) => {
    if (preset === 'SINGLE')
      setBoxDraft((b) => ({ ...b, type: 'Desk', orientation: 'SINGLE' }));
    else if (preset === 'DOUBLE_TOP')
      setBoxDraft((b) => ({ ...b, type: 'Desk', orientation: 'DOUBLE_TOP' }));
    else if (preset === 'DOUBLE_BOTTOM')
      setBoxDraft((b) => ({ ...b, type: 'Desk', orientation: 'DOUBLE_BOTTOM' }));
    else if (preset === 'Aisle') setBoxDraft((b) => ({ ...b, type: 'Aisle' }));
    else if (preset === 'Door') setBoxDraft((b) => ({ ...b, type: 'Door', label: b.label || 'Entry' }));
    else if (preset === 'Amenity') setBoxDraft((b) => ({ ...b, type: 'Water', label: b.label || 'RO Water' }));
    else if (preset === 'Wall') setBoxDraft((b) => ({ ...b, type: 'Wall' }));
  };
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
      <div className="wide architect-grid">
        {/* Left panel: Room Info & Grid Size */}
        <div className="arch-side stack">
          <h3>Room Info & Grid Size</h3>
          <div className="arch-box stack">
            <small><b>Height (Rows):</b></small>
            <div className="row between">
              <Btn onClick={() => r.rows > 1 && handleHeader('row', r.rows - 1)}>−</Btn>
              <b className="arch-num">{r.rows} Rows</b>
              <Btn onClick={() => resize('bottom')}>+</Btn>
            </div>
            <div className="row wrap">
              <Btn onClick={() => resize('top')}>↑ + Top</Btn>
              <Btn onClick={() => resize('bottom')}>↓ + Bottom</Btn>
              <Btn onClick={() => resize('bottom', 'Aisle')}>+ Aisle Row</Btn>
            </div>
          </div>

          <div className="arch-box stack">
            <small><b>Width (Columns):</b></small>
            <div className="row between">
              <Btn onClick={() => r.cols > 1 && handleHeader('col', r.cols - 1)}>−</Btn>
              <b className="arch-num">{r.cols} Cols</b>
              <Btn onClick={() => resize('right')}>+</Btn>
            </div>
            <div className="row wrap">
              <Btn onClick={() => resize('left')}>← + Left</Btn>
              <Btn onClick={() => resize('right')}>→ + Right</Btn>
              <Btn onClick={() => resize('right', 'Aisle')}>+ Aisle Col</Btn>
            </div>
          </div>

          {['building', 'name', 'floor'].map((k) => (
            <Field
              key={k}
              label={k === 'name' ? 'ROOM / HALL NAME' : k === 'floor' ? 'FLOOR LEVEL' : 'BUILDING NAME'}
              required
              value={r[k]}
              set={(v) => R({ ...r, [k]: v })}
            />
          ))}

          <div className="stack">
            <small><b>QUICK TEMPLATES:</b></small>
            <div className="row wrap">
              <Btn onClick={() => applyTemplate('ladies')}>Center Aisle + Ladies</Btn>
              <Btn onClick={() => applyTemplate('dual')}>Dual Aisles (3 Zones)</Btn>
              <Btn onClick={() => applyTemplate('fill')}>Fill All</Btn>
              <Btn kind="danger" onClick={() => applyTemplate('clear')}>
                Clear Grid
              </Btn>
            </div>
          </div>

          <div className="arch-box stack">
            <small><b>AUTO-NUMBER DESKS:</b></small>
            <div className="row">
              <Field label="Prefix" maxLength={6} value={prefix} set={P} />
              <Field
                label="Start #"
                type="number"
                min={1}
                value={autoStart}
                set={(v) => AS(Math.max(1, +v))}
              />
            </div>
            <label className="check">
              <input type="checkbox" checked={zeroPad} onChange={() => ZP((z) => !z)} />
              Zero-pad ({fmtNum(autoStart)})
            </label>
            <div className="row wrap">
              <Btn icon={Hash} onClick={autoNumber}>
                Auto-number
              </Btn>
              <Btn icon={Eraser} onClick={clearNumbers}>
                Clear #
              </Btn>
            </div>
          </div>
        </div>

        {/* Right panel: Canvas */}
        <div className="arch-canvas stack">
          {dupLabels.size > 0 && (
            <div className="error row">
              <AlertTriangle size={16} /> Duplicate desk numbers: {[...dupLabels].join(', ')}
            </div>
          )}
          <div className="between wrap">
            <div className="seg">
              {[
                ['edit', 'Edit Box', MousePointerClick],
                ['multi', 'Multi-select', CheckSquare],
                ['paint', 'Paint', Paintbrush],
              ].map(([k, lbl, I]) => (
                <button type="button" key={k} className={mode === k ? 'on' : ''} onClick={() => M(k)}>
                  <I size={14} /> {lbl}
                </button>
              ))}
            </div>
            <div className="row wrap">
              <ZoomBar zoom={zoom} setZoom={Z} />
              <Btn
                icon={Undo2}
                disabled={!undo.length}
                onClick={() => {
                  const prev = undo.at(-1);
                  R({ ...r, cells: prev.cells, rows: prev.rows, cols: prev.cols });
                  U(undo.slice(0, -1));
                }}
              >
                Undo
              </Btn>
            </div>
          </div>

          {mode === 'paint' && (
            <div className="row wrap">
              <Field
                label="Paint tool"
                choices={[...CELL_TYPES, 'Maintenance', 'Women only', 'Number +1', 'Erase #']}
                set={T}
                value={tool}
              />
              {tool === 'Number +1' && (
                <Field
                  label="Next #"
                  type="number"
                  min={1}
                  value={nextNum}
                  set={(v) => NN(Math.max(1, +v))}
                />
              )}
            </div>
          )}

          {mode === 'multi' && (
            <div className="row wrap builder-strip">
              <Btn
                onClick={() => {
                  const setAll = new Set();
                  cells.forEach((x, i) => {
                    if (x.type === 'Desk') setAll.add(i);
                  });
                  MS(setAll);
                }}
              >
                All desks
              </Btn>
              <Btn onClick={() => MS(new Set())}>Clear ({multi.size})</Btn>
              <Field
                label="Type"
                value={bulk.type}
                choices={[['', 'Keep'], ...CELL_TYPES.map((t) => [t, t])]}
                set={(v) => BK({ ...bulk, type: v })}
              />
              <Field
                label="Orientation"
                value={bulk.orientation}
                choices={[['', 'Keep'], ...ORIENTATIONS]}
                set={(v) => BK({ ...bulk, orientation: v })}
              />
              <Field
                label="Category"
                value={bulk.category}
                choices={[['', 'Keep'], ['Standard', 'Standard'], ['Cabin', 'Cabin'], ['Locker', 'Locker']]}
                set={(v) => BK({ ...bulk, category: v })}
              />
              <Btn kind="primary" onClick={() => applyBulk()}>
                Apply ({multi.size})
              </Btn>
              <Btn onClick={() => applyBulk({ reserved: true })}>Women only</Btn>
              <Btn kind="danger" onClick={() => applyBulk({ clear: true })}>
                Clear
              </Btn>
            </div>
          )}

          <small className="row">
            <Move size={14} /> Tap any box to customize desk, facing side, aisle, or amenity. Click R#/C# headers to remove rows/columns. Drag cells to swap.
          </small>

          <div className="arch-board">
            <Floor
              edit
              headers
              zoom={zoom}
              room={{ ...r, cells }}
              choose={onCellClick}
              selected={sel}
              multiSel={multi}
              dupLabels={dupLabels}
              onHeaderClick={handleHeader}
              drag={(a, b) => {
                if (!cells[a]) return;
                const next = [...cells];
                [next[a], next[b]] = [next[b], next[a]];
                apply(next);
                S(b);
              }}
            />
          </div>
        </div>
      </div>

      {/* Customize Box Overlay Card (matching Screenshot 3) */}
      {boxDraft && (
        <div className="box-overlay" onClick={() => setBoxDraft(null)}>
          <div className="box-card stack" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <div>
                <h3>
                  Customize Box (R{Math.floor(boxDraft.idx / r.cols) + 1}, C
                  {(boxDraft.idx % r.cols) + 1})
                </h3>
                <small>Configure this exact grid position as a Desk, Aisle, Door, or Facility.</small>
              </div>
              <Btn kind="plain" onClick={() => setBoxDraft(null)}>
                ✕
              </Btn>
            </div>

            <small><b>1. SELECT BOX FUNCTION:</b></small>
            <div className="row wrap">
              {[
                ['SINGLE', 'Single Desk', boxDraft.type === 'Desk' && boxDraft.orientation !== 'DOUBLE_TOP' && boxDraft.orientation !== 'DOUBLE_BOTTOM'],
                ['DOUBLE_TOP', 'Both-Side Table (Top)', boxDraft.type === 'Desk' && boxDraft.orientation === 'DOUBLE_TOP'],
                ['DOUBLE_BOTTOM', 'Both-Side Table (Bottom)', boxDraft.type === 'Desk' && boxDraft.orientation === 'DOUBLE_BOTTOM'],
                ['Aisle', 'Aisle', boxDraft.type === 'Aisle'],
                ['Door', 'Entrance / Door', boxDraft.type === 'Door'],
                ['Amenity', 'Amenity', ['Water', 'Shelves', 'Stairs', 'Reception', 'Restroom'].includes(boxDraft.type)],
                ['Wall', 'Wall', boxDraft.type === 'Wall'],
              ].map(([key, text, active]) => (
                <button
                  type="button"
                  key={key}
                  className={'chip-btn ' + (active ? 'on' : '')}
                  onClick={() => setBoxPreset(key)}
                >
                  {text}
                </button>
              ))}
            </div>

            {boxDraft.type === 'Desk' ? (
              <div className="fields">
                <Field
                  label="Seat / Desk Number"
                  value={boxDraft.label}
                  set={(v) => setBoxDraft({ ...boxDraft, label: v })}
                />
                <Field
                  label="Category"
                  value={boxDraft.category}
                  choices={['Standard', 'Cabin', 'Locker']}
                  set={(v) => setBoxDraft({ ...boxDraft, category: v })}
                />
                <Field
                  label="Facing / Orientation"
                  value={boxDraft.orientation}
                  choices={ORIENTATIONS}
                  set={(v) => setBoxDraft({ ...boxDraft, orientation: v })}
                />
                <div className="row wrap wide">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={boxDraft.reserved}
                      onChange={() => setBoxDraft({ ...boxDraft, reserved: !boxDraft.reserved })}
                    />
                    Women only (L)
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={boxDraft.socket}
                      onChange={() => setBoxDraft({ ...boxDraft, socket: !boxDraft.socket })}
                    />
                    Power outlet
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={boxDraft.maintenance}
                      onChange={() => setBoxDraft({ ...boxDraft, maintenance: !boxDraft.maintenance })}
                    />
                    Maintenance
                  </label>
                </div>
              </div>
            ) : (
              <div className="fields">
                {['Water', 'Shelves', 'Stairs', 'Reception', 'Restroom'].includes(boxDraft.type) && (
                  <Field
                    label="Amenity Type"
                    value={boxDraft.type}
                    choices={['Water', 'Shelves', 'Stairs', 'Reception', 'Restroom']}
                    set={(v) => setBoxDraft({ ...boxDraft, type: v })}
                  />
                )}
                <Field
                  label="Label / Notes"
                  value={boxDraft.label}
                  placeholder="e.g. Walkway, Entry, RO Water"
                  set={(v) => setBoxDraft({ ...boxDraft, label: v })}
                />
              </div>
            )}

            <div className="between wrap">
              <Btn
                kind="danger"
                icon={Trash2}
                onClick={() => {
                  apply(cells.map((x, j) => (j === boxDraft.idx ? { type: 'Empty' } : x)));
                  setBoxDraft(null);
                }}
              >
                Delete / Clear Box
              </Btn>
              <div className="row">
                <Btn onClick={() => setBoxDraft(null)}>Cancel</Btn>
                <Btn kind="primary" onClick={applyBoxDraft}>
                  Apply Changes
                </Btn>
              </div>
            </div>
          </div>
        </div>
      )}
    </Form>
  );
}
