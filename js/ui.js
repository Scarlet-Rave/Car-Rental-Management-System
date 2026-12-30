// Small helpers shared by every page: safe text, icons, dialogs, messages, clicks and forms.
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const rm = n => 'RM' + Number(n).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rm0 = n => (Number.isInteger(Number(n)) ? 'RM' + Number(n).toLocaleString('en-MY') : rm(n));
export const num = (n, d = 0) => Number(n).toLocaleString('en-MY', { maximumFractionDigits: d });
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const options = (list, chosen) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(chosen ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const field = (name, label, control, hint = '') => `<label class="f" data-f="${name}"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
export const input = (name, value = '', attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
export const select = (name, list, chosen, attrs = '') => `<select name="${name}" ${attrs}>${options(list, chosen)}</select>`;
const PATHS = { left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', menu: 'M4 8h16M4 16h16', down: 'M7 10l5 5 5-5' };
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

// A short row of choices. The chosen one keeps the keyboard focus after the page is drawn again.
export const chips = (act, label, list, chosen) => `<div class="chips" role="group" aria-label="${label}">${list.map(([v, t]) => `<button data-act="${act}" data-id="${esc(v)}" aria-pressed="${String(v) === String(chosen)}">${esc(t)}</button>`).join('')}</div>`;
export const refocus = el => document.querySelector(`[data-act="${el.dataset.act}"][data-id="${CSS.escape(el.dataset.id)}"]`)?.focus();
export const fold = (title, html, open = false) => `<details class="fold"${open ? ' open' : ''}><summary>${title}${icon('down')}</summary><div>${html}</div></details>`;

export const actions = {}, forms = {}, changes = {};

let toastTimer;
export function toast(text) {
  clearTimeout(toastTimer); const t = $('toast'); t.textContent = text;
  if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); // shown again so it sits above an open dialog
  toastTimer = setTimeout(() => $('toast').hidePopover(), 5000);
}

const dlg = () => $('dialog');
let back = null;
export function dialog(title, html, wide = false) {
  const d = dlg();
  if (!d.open) { const a = document.activeElement; back = a?.dataset ? Object.entries(a.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('') : null; }
  d.className = wide ? 'wide' : '';
  $('dialogBody').innerHTML = `<div class="dt"><h2 id="dialogTitle" tabindex="-1">${esc(title)}</h2><button type="button" class="ib" data-act="closeDialog" aria-label="Close">${icon('close')}</button></div>${html}`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
  $('dialogTitle').focus({ preventScroll: true });
}
export const closeDialog = () => { if (dlg().open) dlg().close(); };
actions.closeDialog = closeDialog;
export const ask = (title, text, yes, act, id = '') => dialog(title, `<p>${text}</p><div class="row end"><button type="button" class="b" data-act="closeDialog">Keep it</button><button type="button" class="b bad" data-act="${act}" data-id="${id}">${yes}</button></div>`);

export function showProblem(form, error) {
  form.querySelectorAll('.wrong').forEach(x => { x.classList.remove('wrong'); x.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid'); });
  const box = form.querySelector('.msg'); if (box) box.textContent = error?.message ?? '';
  const f = error?.field && form.querySelector(`[data-f="${error.field}"]`), c = f && form.elements[error.field];
  if (f) f.classList.add('wrong');
  if (c?.focus) { c.setAttribute('aria-invalid', 'true'); c.focus(); }
}

export function listen(onError) {
  document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t && actions[t.dataset.act]) { try { actions[t.dataset.act](t, e); } catch (x) { onError(x, null); } } });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); showProblem(f, null); try { forms[f.dataset.form](Object.fromEntries(new FormData(f)), f); } catch (x) { onError(x, f); } });
  for (const type of ['input', 'change']) document.addEventListener(type, e => { const f = e.target.closest('[data-live]'); if (f && changes[f.dataset.live]) changes[f.dataset.live](f, e); });
  const d = dlg(); let outside = false;
  const hit = e => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  d.addEventListener('pointerdown', e => { outside = hit(e); });
  d.addEventListener('click', e => { if (outside && hit(e)) d.close(); outside = false; });
  d.addEventListener('close', () => { $('dialogBody').innerHTML = ''; const el = back && back !== '' && document.querySelector(back); if (el && (document.activeElement === document.body || !document.activeElement)) el.focus({ preventScroll: true }); });
}
