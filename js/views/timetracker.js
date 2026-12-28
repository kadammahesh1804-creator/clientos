/* ClientOS — Time Tracker (Live Persistent Timer + Convert Unbilled Hours to Invoice) */
import { store } from '../store.js';
import {
  esc, formatMoney, formatDuration, formatHours, formatShortDate,
  todayISO, isoDateOffset, ICONS,
} from '../utils.js';
import { badge, avatar, openModal, closeModal, showToast } from '../components.js';
import { openInvoiceModal } from './invoices.js';

let liveInterval = null;

export function clearTimeTrackerInterval() {
  if (liveInterval) {
    clearInterval(liveInterval);
    liveInterval = null;
  }
}

function openManualTimeModal() {
  const clients = store.state.clients;
  openModal({
    title: 'Log Time Manually',
    body: `
      <form id="tm-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">What did you work on? *</label>
          <input class="input" name="desc" required placeholder="e.g. Color grade & sound design pass" />
        </div>
        <div class="form-field">
          <label class="form-label">Client</label>
          <select class="select" name="clientId">
            ${clients.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Date</label>
          <input class="input" type="date" name="date" value="${todayISO()}" />
        </div>
        <div class="form-field">
          <label class="form-label">Duration (minutes) *</label>
          <input class="input mono" type="number" min="1" name="minutes" value="60" required />
        </div>
        <div class="form-field">
          <label class="form-label">Hourly Rate (${store.getCurrency()})</label>
          <input class="input mono" type="number" min="0" name="hourlyRate" value="120" />
        </div>
        <div class="form-field span-2">
          <label class="flex items-center gap-2" style="cursor:pointer;font-size:13px;">
            <input type="checkbox" name="billable" checked /> Billable time entry
          </label>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="tm-form" class="btn btn-primary btn-sm">Log Entry</button>
    `,
    onMount: panel => {
      panel.querySelector('#tm-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const desc = String(fd.get('desc')).trim();
        if (!desc) return;
        store.upsert('timeEntries', {
          desc,
          clientId: String(fd.get('clientId')),
          projectId: '',
          date: String(fd.get('date') || todayISO()),
          minutes: Number(fd.get('minutes')) || 60,
          hourlyRate: Number(fd.get('hourlyRate')) || 0,
          billable: fd.get('billable') === 'on',
          billed: false,
        }, `Logged time: ${desc}`);
        closeModal();
        showToast('Time entry added', 'success');
      });
    },
  });
}

export function renderTimeTracker(root) {
  clearTimeTrackerInterval();
  const s = store.state;
  const currency = store.getCurrency();
  const active = s.activeTimer;

  const totalMins = s.timeEntries.reduce((a, e) => a + (Number(e.minutes) || 0), 0);
  const unbilledEntries = s.timeEntries.filter(e => e.billable && !e.billed);
  const unbilledValue = unbilledEntries.reduce((a, e) => a + ((Number(e.minutes) || 0) / 60) * (Number(e.hourlyRate) || 0), 0);

  // Last 7 days mini bar chart
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const iso = isoDateOffset(-i);
    const mins = s.timeEntries.filter(e => e.date === iso).reduce((a, e) => a + (Number(e.minutes) || 0), 0);
    days.push({ iso, label: new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }), hours: mins / 60 });
  }
  const maxH = Math.max(4, ...days.map(d => d.hours));

  root.innerHTML = `
    <div class="timer-hero ${active ? 'running' : ''}">
      <div class="timer-display" id="live-timer-clock">${active ? formatDuration((Date.now() - active.startedAt) / 1000) : '00:00:00'}</div>
      ${active ? `
        <div style="flex:1;min-width:200px;">
          <div style="font-weight:700;font-size:14.5px;">${esc(active.desc)}</div>
          <div class="text-muted" style="font-size:12.5px;">${esc(store.getClient(active.clientId)?.name || 'General')} · ${esc(formatMoney(active.hourlyRate, currency))}/hr</div>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="timer-stop-btn">${ICONS.stop}<span>Stop & Save</span></button>
        <button type="button" class="btn btn-ghost btn-sm" id="timer-discard-btn">Discard</button>
      ` : `
        <form id="timer-start-form" class="flex items-center gap-2 flex-wrap" style="flex:1;">
          <input class="input" name="desc" placeholder="What are you working on?" required style="flex:1;min-width:190px;" />
          <select class="select select-sm" name="clientId">
            ${s.clients.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
          </select>
          <input class="input input-sm mono" type="number" name="rate" value="120" min="0" style="width:82px;" title="Hourly rate" />
          <button type="submit" class="btn btn-primary btn-sm">${ICONS.play}<span>Start</span></button>
        </form>
      `}
    </div>

    <div class="dash-grid">
      <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:0;">
        <div class="kpi-card">
          <div class="kpi-label">Logged Total</div>
          <div class="kpi-value">${esc(formatHours(totalMins))}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Unbilled Value</div>
          <div class="kpi-value text-accent">${esc(formatMoney(unbilledValue, currency))}</div>
          <div class="kpi-bottom"><span>${unbilledEntries.length} unbilled entries</span></div>
        </div>
        <div class="kpi-card" style="justify-content:center;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm w-full" id="bill-hours-btn" ${unbilledEntries.length ? '' : 'disabled style="opacity:0.5;"'}>
            ${ICONS.invoices}<span>Invoice Unbilled</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm w-full" id="manual-time-btn">
            ${ICONS.plus}<span>Log Manually</span>
          </button>
        </div>
      </div>

      <section class="card">
        <div class="card-header" style="padding:12px 16px;">
          <div class="card-title" style="font-size:13.5px;">Last 7 Days</div>
          <span class="text-muted mono" style="font-size:11.5px;">${days.reduce((a, d) => a + d.hours, 0).toFixed(1)}h total</span>
        </div>
        <div style="padding:14px 16px;display:flex;align-items:flex-end;justify-content:space-between;gap:8px;height:122px;">
          ${days.map(d => {
            const hPct = Math.round((d.hours / maxH) * 100);
            return `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end;" title="${d.hours.toFixed(1)}h">
                <div style="width:100%;max-width:26px;height:${Math.max(4, hPct)}%;background:${d.iso === todayISO() ? 'var(--accent)' : 'var(--accent-soft-border)'};border-radius:5px 5px 2px 2px;"></div>
                <span style="font-size:10.5px;color:var(--text-muted);">${d.label}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>

    <div class="card mt-4">
      <div class="card-header">
        <div class="card-title">Time Logs</div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Client</th>
              <th>Date</th>
              <th>Duration</th>
              <th>Status</th>
              <th class="right">Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${s.timeEntries.map(e => {
              const c = store.getClient(e.clientId);
              const val = e.billable ? ((Number(e.minutes) || 0) / 60) * (Number(e.hourlyRate) || 0) : 0;
              return `
                <tr>
                  <td style="font-weight:500;">${esc(e.desc)}</td>
                  <td>${c ? `<div class="flex items-center gap-2">${avatar(c.name, c.color, 'xs')}<span>${esc(c.name)}</span></div>` : '—'}</td>
                  <td>${esc(formatShortDate(e.date))}</td>
                  <td class="mono">${esc(formatHours(e.minutes))}</td>
                  <td>${!e.billable ? badge('Non-billable', 'neutral') : e.billed ? badge('Billed', 'success') : badge('Unbilled', 'warning')}</td>
                  <td class="right mono" style="font-weight:600;">${e.billable ? esc(formatMoney(val, currency)) : '—'}</td>
                  <td class="right"><button type="button" class="icon-btn icon-btn-sm" data-del-tm="${e.id}" aria-label="Delete entry">${ICONS.trash}</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  if (active) {
    const clock = root.querySelector('#live-timer-clock');
    liveInterval = setInterval(() => {
      if (!store.state.activeTimer) { clearTimeTrackerInterval(); return; }
      if (clock) clock.textContent = formatDuration((Date.now() - store.state.activeTimer.startedAt) / 1000);
    }, 1000);
  }

  root.querySelector('#timer-start-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.startTimer({
      desc: String(fd.get('desc')).trim(),
      clientId: String(fd.get('clientId')),
      hourlyRate: Number(fd.get('rate')) || 0,
      billable: true,
    });
    showToast('Timer started');
  });
  root.querySelector('#timer-stop-btn')?.addEventListener('click', () => {
    const entry = store.stopTimer();
    if (entry) showToast(`Saved ${formatHours(entry.minutes)} to Time Logs`, 'success');
  });
  root.querySelector('#timer-discard-btn')?.addEventListener('click', () => {
    store.discardTimer();
    showToast('Timer discarded');
  });
  root.querySelector('#manual-time-btn')?.addEventListener('click', openManualTimeModal);
  root.querySelector('#bill-hours-btn')?.addEventListener('click', () => {
    if (!unbilledEntries.length) return;
    const firstClient = unbilledEntries[0].clientId;
    const batch = unbilledEntries.filter(e => e.clientId === firstClient);
    const items = batch.map(e => ({
      desc: `${e.desc} (${formatHours(e.minutes)})`,
      qty: Number((e.minutes / 60).toFixed(2)),
      rate: Number(e.hourlyRate) || 0,
    }));
    openInvoiceModal(null, firstClient, items, () => {
      batch.forEach(e => { e.billed = true; });
      store.emit('timeEntries');
      showToast(`Converted ${batch.length} time entries to draft invoice`, 'success');
    });
  });
  root.querySelectorAll('[data-del-tm]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.remove('timeEntries', btn.dataset.delTm);
      showToast('Time entry deleted');
    });
  });
}
