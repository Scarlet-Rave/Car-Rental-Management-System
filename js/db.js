// A small, safe wrapper around SQLite (sql.js).
export function open(SQL, bytes) {
  const raw = new SQL.Database(bytes);
  const enforce = () => raw.exec('PRAGMA foreign_keys = ON');
  enforce();
  let depth = 0;
  const db = {
    all(sql, params = []) {
      const s = raw.prepare(sql);
      try { s.bind(params); const rows = []; while (s.step()) rows.push(s.getAsObject()); return rows; } finally { s.free(); }
    },
    get: (sql, params) => db.all(sql, params)[0],
    value: (sql, params) => Object.values(db.get(sql, params) ?? {})[0],
    run: (sql, params = []) => { raw.run(sql, params); },
    script: sql => { raw.exec(sql); },
    // Either everything inside happens, or nothing does.
    tx(fn) {
      if (depth) return fn();
      raw.exec('BEGIN'); depth = 1;
      try { const r = fn(); raw.exec('COMMIT'); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; } finally { depth = 0; }
    },
    insert(table, row) {
      const key = db.value('SELECT name FROM pragma_table_info(?) WHERE pk = 1', [table]);
      const id = row[key] ?? (db.value(`SELECT MAX(${key}) FROM ${table}`) ?? 0) + 1;
      const full = { ...row, [key]: id }, cols = Object.keys(full);
      raw.run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, Object.values(full));
      return id;
    },
    bytes() { const b = raw.export(); enforce(); return b; }, // exporting reopens the database and forgets the setting
    close: () => raw.close(),
  };
  return db;
}
