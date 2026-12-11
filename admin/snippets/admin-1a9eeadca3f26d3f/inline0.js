
export function acquire(name) {
  return new Promise((resolve) => {
    if (!navigator.locks) { resolve(() => {}); return; }
    navigator.locks.request(name, () => new Promise((release) => resolve(release)));
  });
}
export function release(h) { h(); }
export function guard_unload(on) {
  window.onbeforeunload = on ? (e) => { e.preventDefault(); e.returnValue = ''; } : null;
}
export function ls_get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
export function ls_set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
export function cookie_get(k) {
  const m = document.cookie.split('; ').find((c) => c.startsWith(k + '='));
  return m ? m.slice(k.length + 1) : null;
}
export function set_html(attr, v) { document.documentElement.setAttribute(attr, v); }
export function origin() { return location.origin; }
export function meta(name) { const m = document.querySelector('meta[name=' + name + ']'); return m ? m.content : null; }
export function reload() { location.reload(); }
export function focus_sel(sel) { const e = document.querySelector(sel); if (e) e.focus(); }
let staged = [];
const describe = () => JSON.stringify(staged.map((f) => ({ name: f.name, size: f.size, type: f.type })));
export function stage_input(id) { const el = document.getElementById(id); staged = el ? [...el.files] : []; if (el) el.value = ''; return describe(); }
export function stage_drop(ev) { ev.preventDefault(); staged = [...ev.dataTransfer.files]; return describe(); }
export function upload_staged(i, url, token, altId, altEn, onProgress) {
  return new Promise((resolve) => {
    const f = staged[i];
    if (!f) { resolve(JSON.stringify({ status: 0, body: '', retry: null })); return; }
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('Authorization', 'Bearer ' + token);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((100 * e.loaded) / e.total)); };
    x.onload = () => resolve(JSON.stringify({ status: x.status, body: x.responseText, retry: x.getResponseHeader('retry-after') }));
    const fail = () => resolve(JSON.stringify({ status: 0, body: '', retry: null }));
    x.onerror = fail;
    x.onabort = fail;
    x.ontimeout = fail;
    const fd = new FormData();
    fd.append('file', f);
    if (altId) fd.append('alt_id', altId);
    if (altEn) fd.append('alt_en', altEn);
    x.send(fd);
  });
}
let pending = null;
export function open_pending() { pending = window.open('about:blank', '_blank'); if (pending) { pending.opener = null; } }
export function navigate_pending(url) { if (pending) { if (/^https?:\/\//i.test(url)) { pending.location = url; } else { pending.close(); } } pending = null; }
export function close_pending() { if (pending) { pending.close(); } pending = null; }
export function copy_text(t) { if (navigator.clipboard) { navigator.clipboard.writeText(t); } }
export function log_error(m) { console.error(m); }
export function set_title(t) { document.title = t; }
export function hours() { return new Date().getHours(); }
