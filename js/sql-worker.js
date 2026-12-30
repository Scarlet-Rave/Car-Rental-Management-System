// Runs a visitor's SQL on a copy of the database, away from the page, so nothing can break or freeze the app.
importScripts('../vendor/sql-wasm.js');
onmessage = async ({ data: { bytes, sql } }) => {
  const LIMIT = 200;
  try {
    const SQL = await initSqlJs({ locateFile: f => '../vendor/' + f }), db = new SQL.Database(bytes); db.exec('PRAGMA foreign_keys = ON'); postMessage({ ready: true });
    let result = null, changed = 0, count = 0; const t = performance.now();
    for (const s of db.iterateStatements(sql)) {
      const rows = [], columns = s.getColumnNames(); let more = false; count++;
      while (s.step()) { if (rows.length === LIMIT) { more = true; break; } rows.push(s.get().map(v => (v instanceof Uint8Array ? `${v.length} bytes` : v))); }
      if (columns.length) result = { columns, rows, more }; else { s.free(); changed += db.getRowsModified(); }
    }
    postMessage({ result, changed, count, ms: performance.now() - t });
  } catch (e) { postMessage({ error: e.message || String(e) }); }
};
