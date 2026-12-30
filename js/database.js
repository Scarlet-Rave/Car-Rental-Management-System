// The database behind the app: its tables, the original queries, and a safe place to try SQL.
import { $, esc, plural, fold, actions, forms, changes } from './ui.js';
import { app, q, one } from './state.js';
import { QUERIES } from './queries.js';

const S = { sql: QUERIES[5].sql, name: 5 }; let worker = null, timer = null;
export function databasePage() {
  const tables = q("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map(t => { const links = Object.fromEntries(q('SELECT "from" AS f, "table" AS t FROM pragma_foreign_key_list(?)', [t.name]).map(l => [l.f, l.t])); return { name: t.name, n: one(`SELECT COUNT(*) AS n FROM ${t.name}`).n, cols: q('SELECT name, pk FROM pragma_table_info(?)', [t.name]).map(c => ({ ...c, link: links[c.name] })) }; });
  const list = change => QUERIES.map((x, i) => [x, i]).filter(([x]) => !!x.change === change).map(([x, i]) => `<option value="${i}"${S.name === i ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  $('page').innerHTML = `<div class="head"><div><h1>Database</h1><p>Ask the real database behind this app a question.</p></div><button class="b flat" data-act="downloadDb">Download</button></div>
    <section class="panel sql"><form data-form="sql"><select id="pick" data-live="useQuery" aria-label="Queries from the original project">${S.name === null ? '<option value="" selected>Your own query</option>' : ''}<optgroup label="Original queries">${list(false)}</optgroup><optgroup label="Original changes">${list(true)}</optgroup></select>
    <button class="b go" id="runSql">Run</button><label for="sql"><span class="sr">SQL</span></label><textarea id="sql" name="sql" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off">${esc(S.sql)}</textarea></form><div id="out" aria-live="polite"><p class="soft">Queries run on a copy, so your bookings are safe.</p></div></section>
    ${fold('See the 13 tables', `<ul class="tables">${tables.map(t => `<li><h3><button class="link" data-act="useTable" data-id="${t.name}">${t.name}</button><small>${plural(t.n, 'row')}</small></h3><ul>${t.cols.map(c => `<li>${c.name}${c.pk ? ' <em>key</em>' : c.link ? ` <em>to ${c.link}</em>` : ''}</li>`).join('')}</ul></li>`).join('')}</ul>`)}`;
}
const put = (sql, id) => { S.sql = sql; S.name = id; $('sql').value = sql; if (id === null && !$('pick').querySelector('[value=""]')) $('pick').insertAdjacentHTML('afterbegin', '<option value="">Your own query</option>'); $('pick').value = id ?? ''; run(sql); };
changes.useQuery = (el, e) => { if (e.type === 'change' && el.value !== '') put(QUERIES[el.value].sql, Number(el.value)); };
actions.useTable = el => { put(`SELECT * FROM ${el.dataset.id};`, null); document.querySelector('.sql').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
forms.sql = v => { S.sql = v.sql; run(v.sql); };
function finish(html) { clearTimeout(timer); worker?.terminate(); worker = null; if ($('out')) { $('out').innerHTML = html; $('runSql').disabled = false; } }
function run(sql) {
  worker?.terminate(); clearTimeout(timer);
  if (!sql.trim()) { finish('<p>Write a query first, or choose one from the list.</p>'); return; }
  $('runSql').disabled = true; $('out').innerHTML = '<p>Running…</p>';
  const fail = m => finish(`<p class="bad-text"><b>The database refused this:</b> ${esc(m)}</p>${/FOREIGN KEY/.test(m) ? '<p>Other records, such as rentals, still point to this one. In the original’s first table design, deleting a customer also deleted their rentals and payments. This version protects them.</p>' : ''}`);
  worker = new Worker(new URL('sql-worker.js', import.meta.url));
  timer = setTimeout(() => fail('The query engine did not start. Reload the page and try again.'), 15000);
  worker.onerror = e => { e.preventDefault(); fail('The query engine could not start. Reload the page and try again.'); };
  worker.onmessage = ({ data: d }) => {
    if (d.ready) { clearTimeout(timer); timer = setTimeout(() => finish('<p class="bad-text"><b>Stopped after 5 seconds.</b> This query was taking too long.</p>'), 5000); return; }
    if (d.error) { fail(d.error); return; }
    const words = [d.changed ? `${plural(d.changed, 'row')} changed in the copy. Your app data is the same as before.` : '', d.result ? `${plural(d.result.rows.length, 'row')}${d.result.more ? ' shown. There are more, so add a LIMIT or a filter.' : ''}` : d.changed ? '' : 'Done. This query returned no rows.'].filter(Boolean).join(' ');
    finish(`<p class="soft">${words}</p>${d.result?.rows.length ? `<div class="scroll result" tabindex="0" role="group" aria-label="Query result"><table><thead><tr>${d.result.columns.map((c, i) => `<th${typeof d.result.rows[0][i] === 'number' ? ' class="n"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.result.rows.map(r => `<tr>${r.map(v => `<td${typeof v === 'number' ? ' class="n"' : ''}>${v === null ? '<span class="soft">empty</span>' : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`);
  };
  worker.postMessage({ bytes: app.db.bytes(), sql });
}
actions.downloadDb = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([app.db.bytes()], { type: 'application/vnd.sqlite3' })); a.download = `car-rental-${app.today}.sqlite`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
