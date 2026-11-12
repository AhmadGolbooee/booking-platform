const API = 'http://localhost:3000';
const $ = (id) => document.getElementById(id);
const log = (m) => { $('log').textContent += `${m}\n`; };
let token = null;

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function ensureAuth() {
  const email = $('email').value;
  const r = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, name: $('name').value, password: $('password').value }) });
  if (r.status === 201) { token = r.body.token; log(`registered ${email}`); return; }
  const login = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: $('password').value }) });
  token = login.body.token; log(`logged in ${email}`);
}

async function loadAvailability() {
  const service = $('service').value;
  const date = $('date').value;
  const r = await api(`/api/availability?service=${service}&date=${date}`);
  $('slots').innerHTML = '';
  if (r.body.error) return log(`error: ${r.body.error}`);
  if (!r.body.slots.length) return log(`no free slots on ${date}`);
  for (const s of r.body.slots) {
    const el = document.createElement('div');
    el.className = 'slot';
    el.textContent = s;
    el.onclick = () => book(service, date, s);
    $('slots').appendChild(el);
  }
  log(`loaded ${r.body.slots.length} slots for ${date}`);
}

async function book(service, date, start) {
  const r = await api('/api/appointments', { method: 'POST', body: JSON.stringify({ service, date, start }) });
  log(r.status === 201 ? `booked ${start} ✓ (id ${r.body.appointment.id})` : `failed: ${r.body.error}`);
  loadAvailability();
}

async function init() {
  const svc = await api('/api/services');
  for (const s of svc.body.services) {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = `${s.name} (${s.duration}m)`;
    $('service').appendChild(o);
  }
  $('load').onclick = async () => { await ensureAuth(); await loadAvailability(); };
  log('ready. click "Load availability".');
}

init().catch((e) => log('startup error: ' + e.message));
