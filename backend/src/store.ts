import 'dotenv/config';
import { DatabaseSync } from 'node:sqlite';
import type mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export type Row = { id: string; lib?: string; [field: string]: any };
export const tables = [
  'libs',
  'users',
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
  'sessions',
  'audit',
  'requests',
  'mail',
  'locations',
  'platform',
  'platformPayments',
] as const;
export type Data = { [K in (typeof tables)[number]]: Row[] };
export const empty = () => Object.fromEntries(tables.map((k) => [k, []])) as unknown as Data;
export const id = () => randomUUID();
export const localPath = path.resolve(process.env.FOLIO_DB || 'data/folio.db');
let sql: DatabaseSync | undefined;
let mongo: mongoose.Connection | undefined;
type RecordDoc = { _id: string; kind: keyof Data; body: Row };
function collection() {
  return mongo!.db!.collection<RecordDoc>('folio_records');
}
export async function open() {
  if (process.env.MONGODB_URI) {
    mongo = await (
      await import('mongoose')
    ).default
      .createConnection(process.env.MONGODB_URI, { family: 4 })
      .asPromise();
    await mongo
      .db!.collection('folio_version')
      .updateOne({ key: 'global' }, { $setOnInsert: { rev: 0 } }, { upsert: true });
    await collection().createIndex({ kind: 1 });
  } else {
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    sql = new DatabaseSync(localPath);
    sql.exec(
      'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY,kind TEXT,body TEXT);',
    );
  }
}
export async function close() {
  sql?.close();
  await mongo?.close();
}
function rows(d: Data) {
  return new Map(
    tables.flatMap((k) =>
      d[k].map((row) => [k + '-' + row.id, { body: row, kind: k, _id: k + '-' + row.id }] as const),
    ),
  );
}
function changes(d: Data, before: Map<string, string>) {
  const changed: RecordDoc[] = [];
  for (const [k, x] of rows(d)) {
    if (before.get(k) !== JSON.stringify(x.body)) changed.push(x);
    before.delete(k);
  }
  return { changed, removed: Array.from(before.keys()) };
}
const snapshot = (d: Data) => new Map([...rows(d)].map(([k, r]) => [k, JSON.stringify(r.body)]));
export async function run<T>(write: boolean, fn: (d: Data) => T): Promise<T> {
  if (sql) {
    const db = sql;
    db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const data = empty();
      for (const r of db.prepare('SELECT kind,body FROM records').all())
        data[r.kind as keyof Data].push(JSON.parse(String(r.body)));
      const before = write ? snapshot(data) : null;
      const out = fn(data);
      if (before) {
        const { changed, removed } = changes(data, before);
        const stmt = db.prepare('INSERT OR REPLACE INTO records VALUES(?,?,?)');
        for (const row of changed) stmt.run(row._id, row.kind, JSON.stringify(row.body));
        for (const key of removed) db.prepare('DELETE FROM records WHERE key=?').run(key);
      }
      db.exec('COMMIT');
      return out;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  if (!mongo) throw Error('Storage unavailable');
  const conn = mongo;
  const session = await conn.startSession();
  try {
    return await session.withTransaction(
      async () => {
        // Serialize conflicting mutations across API workers. The driver retries write conflicts.
        if (write)
          await conn
            .db!.collection('folio_version')
            .updateOne({ key: 'global' }, { $inc: { rev: 1 } }, { session });
        const data = empty();
        for (const row of await collection().find({}, { session }).toArray())
          data[row.kind].push(row.body);
        const before = write ? snapshot(data) : null;
        const out = fn(data);
        if (before) {
          const { changed, removed } = changes(data, before);
          if (changed.length)
            await collection().bulkWrite(
              changed.map((r) => ({
                replaceOne: { filter: { _id: r._id }, replacement: r, upsert: true },
              })),
              { session },
            );
          if (removed.length) await collection().deleteMany({ _id: { $in: removed } }, { session });
        }
        return out;
      },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
    );
  } finally {
    await session.endSession();
  }
}
