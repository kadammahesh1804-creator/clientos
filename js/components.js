/* ClientOS — Reusable UI Components: Modals, Drawers, Toasts, Charts, Command Palette */
import { esc, ICONS, initials } from './utils.js';

/* ---------- Status Badge Helper ---------- */
const STATUS_TONE = {
  // Clients
  Active: 'success',
  Retainer: 'accent',
  Onboarding: 'sky',
  Paused: 'neutral',
  Lead: 'warning',
  // Invoices
  Paid: 'success',
  Sent: 'sky',
  Overdue: 'danger',
  Draft: 'neutral',
  // Projects & Deliverables
  Planning: 'neutral',
  'In Progress': 'accent',
  'In Review': 'warning',
  'Revision Requested': 'danger',
  Revision: 'danger',
  Approved: 'success',
  Completed: 'success',
  // Priorities
  Urgent: 'danger',
  High: 'warning',
  Medium: 'sky',
  Low: 'neutral',
  // Content
  Idea: 'neutral',
  Scripting: 'violet',
  'Filming/Editing': 'warning',
  Review: 'danger',
  Scheduled: 'sky',
  Published: 'success',
};

export function badge(label, toneOverride = null, withDot = false) {
  const tone = toneOverride || STATUS_TONE[label] || 'neutral';
  return `<span class="badge badge-${tone}">${withDot ? '<span class="badge-dot"></span>' : ''}${esc(label)}</span>`;
}

export function avatar(name, color = '#3B5BDB', size = '') {
  return `<span class="avatar ${size ? `avatar-${size}` : ''}" style="--avatar-bg:${esc(color || '#3B5BDB')};">${esc(initials(name))}</span>`;
}

export function emptyState({ icon = 'sparkles', title, desc, ctaLabel = '', ctaId = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${ICONS[icon] || ICONS.sparkles}</div>
      <div class="empty-title">${esc(title)}</div>
      <div class="empty-desc">${esc(desc)}</div>
      ${ctaLabel ? `<button class="btn btn-primary btn-sm mt-2" type="button" ${ctaId ? `id="${ctaId}"` : ''} data-empty-cta="true">${ICONS.plus}<span>${esc(ctaLabel)}</span></button>` : ''}
    </div>
  `;
}

/* ---------- Toast ---------- */
export function showToast(message, type = 'default', actionLabel = '', onAction = null) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <span>${esc(message)}</span>
    ${actionLabel ? `<button type="button" class="btn btn-sm" style="padding:3px 8px;background:rgba(255,255,255,0.18);color:#fff;margin-left:6px;">${esc(actionLabel)}</button>` : ''}
  `;
  if (actionLabel && onAction) {
    el.querySelector('button')?.addEventListener('click', () => {
      onAction();
      el.remove();
    });
  }
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 3400);
}

/* ---------- Modal ---------- */
let activeModalClose = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
  if (activeModalClose) {
    activeModalClose();
    activeModalClose = null;
  }
}

export function openModal({ title, body, footer = '', size = '', onMount = null, onClose = null }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  activeModalClose = onClose;
  root.innerHTML = `
    <div class="modal-backdrop" data-close-modal="true"></div>
    <div class="modal-panel ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-header">
        <h2 class="modal-title">${esc(title)}</h2>
        <button type="button" class="icon-btn icon-btn-sm" data-close-modal="true" aria-label="Close modal">${ICONS.x}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>
  `;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');

  root.querySelectorAll('[data-close-modal="true"]').forEach(el => {
    el.addEventListener('click', () => closeModal());
  });

  if (onMount) onMount(root.querySelector('.modal-panel'));
  const firstInput = root.querySelector('input:not([type="hidden"]), select, textarea');
  if (firstInput) setTimeout(() => firstInput.focus(), 40);
  return root.querySelector('.modal-panel');
}

export function confirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Delete', danger = true }) {
  return new Promise(resolve => {
    let resolved = false;
    const finish = val => {
      if (resolved) return;
      resolved = true;
      closeModal();
      resolve(val);
    };
    openModal({
      title,
      size: 'sm',
      body: `<p style="color:var(--text-secondary);line-height:1.55;">${esc(message)}</p>`,
      footer: `
        <button type="button" class="btn btn-secondary btn-sm" id="confirm-cancel">Cancel</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="confirm-ok">${esc(confirmLabel)}</button>
      `,
      onMount: panel => {
        panel.querySelector('#confirm-cancel')?.addEventListener('click', () => finish(false));
        panel.querySelector('#confirm-ok')?.addEventListener('click', () => finish(true));
      },
      onClose: () => { if (!resolved) resolve(false); },
    });
  });
}

/* ---------- Drawer ---------- */
export function closeDrawer() {
  const root = document.getElementById('drawer-root');
  if (!root) return;
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}

export function openDrawer({ headerHTML, bodyHTML, onMount = null }) {
  const root = document.getElementById('drawer-root');
  if (!root) return;
  root.innerHTML = `
    <div class="drawer-backdrop" data-close-drawer="true"></div>
    <div class="drawer-panel" role="dialog" aria-modal="true">
      <div class="drawer-header">
        <div style="flex:1;min-width:0;">${headerHTML}</div>
        <button type="button" class="icon-btn icon-btn-sm" data-close-drawer="true" aria-label="Close panel">${ICONS.x}</button>
      </div>
      <div class="drawer-body">${bodyHTML}</div>
    </div>
  `;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  root.querySelectorAll('[data-close-drawer="true"]').forEach(el => {
    el.addEventListener('click', () => closeDrawer());
  });
  const panel = root.querySelector('.drawer-panel');
  if (onMount) onMount(panel);
  return panel;
}

/* ---------- Mini Sparkline SVG ---------- */
export function renderSparkline(values, color = 'var(--accent)') {
  if (!values || values.length < 2) return '';
  const w = 72, h = 24, pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">
    <polyline points="${pts}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
  </svg>`;
}

/* ---------- Interactive Dual Bar Chart SVG ---------- */
export function mountBarChart(container, { labels, seriesA, seriesB, labelA = 'Collected', labelB = 'Billed', formatValue }) {
  if (!container) return;
  const W = 640, H = 220;
  const padL = 52, padR = 14, padT = 16, padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(100, ...seriesA, ...seriesB) * 1.18;
  const gridSteps = 4;

  const gridSVG = Array.from({ length: gridSteps + 1 }, (_, i) => {
    const val = (maxVal / gridSteps) * i;
    const y = padT + plotH - (val / maxVal) * plotH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="${i === 0 ? '' : '3 3'}" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="10.5" font-family="var(--font-mono)">${esc(formatValue(val, true))}</text>
    `;
  }).join('');

  const stepW = plotW / Math.max(1, labels.length);
  const barW = Math.min(22, Math.max(8, stepW * 0.28));
  const gap = 4;

  const barsSVG = labels.map((lbl, i) => {
    const cx = padL + stepW * i + stepW / 2;
    const hB = (seriesB[i] / maxVal) * plotH;
    const hA = (seriesA[i] / maxVal) * plotH;
    const yB = padT + plotH - hB;
    const yA = padT + plotH - hA;
    return `
      <g class="chart-col" data-idx="${i}" style="cursor:pointer;">
        <rect x="${(cx - stepW / 2).toFixed(1)}" y="${padT}" width="${stepW.toFixed(1)}" height="${plotH}" fill="transparent" />
        <rect x="${(cx - barW - gap / 2).toFixed(1)}" y="${yB.toFixed(1)}" width="${barW}" height="${Math.max(2, hB).toFixed(1)}" rx="4" fill="var(--accent-soft-border)" />
        <rect x="${(cx + gap / 2).toFixed(1)}" y="${yA.toFixed(1)}" width="${barW}" height="${Math.max(2, hA).toFixed(1)}" rx="4" fill="var(--accent)" />
        <text x="${cx.toFixed(1)}" y="${H - 9}" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="500">${esc(lbl)}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <div class="chart-container">
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="overflow:visible;">
        ${gridSVG}
        ${barsSVG}
      </svg>
      <div class="chart-tooltip" id="chart-tt"></div>
    </div>
  `;

  const tt = container.querySelector('#chart-tt');
  const wrap = container.querySelector('.chart-container');
  container.querySelectorAll('.chart-col').forEach(col => {
    col.addEventListener('mouseenter', () => {
      const i = Number(col.dataset.idx);
      const rect = col.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      tt.innerHTML = `
        <div style="font-weight:700;margin-bottom:2px;">${esc(labels[i])}</div>
        <div>${esc(labelA)}: <strong>${esc(formatValue(seriesA[i], false))}</strong></div>
        <div style="opacity:0.8;">${esc(labelB)}: ${esc(formatValue(seriesB[i], false))}</div>
      `;
      tt.style.left = `${rect.left - wrapRect.left + rect.width / 2}px`;
      tt.style.top = `${Math.max(28, rect.top - wrapRect.top + 38)}px`;
      tt.classList.add('visible');
    });
    col.addEventListener('mouseleave', () => tt.classList.remove('visible'));
  });
}

/* ---------- Command Palette (Ctrl+K) ---------- */
export function openCommandPalette({ items, onSelect }) {
  const root = document.getElementById('cmd-root');
  if (!root) return;
  let query = '';
  let selectedIdx = 0;
  let filtered = [];

  const renderList = () => {
    const q = query.trim().toLowerCase();
    filtered = items.filter(it => !q || `${it.label} ${it.sub || ''} ${it.group}`.toLowerCase().includes(q)).slice(0, 24);
    if (selectedIdx >= filtered.length) selectedIdx = Math.max(0, filtered.length - 1);

    const listEl = root.querySelector('#cmd-list');
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:28px;"><div class="empty-desc">No matches for "${esc(query)}"</div></div>`;
      return;
    }

    const groups = [];
    const seen = new Set();
    filtered.forEach((it, idx) => {
      if (!seen.has(it.group)) {
        seen.add(it.group);
        groups.push({ name: it.group, entries: [] });
      }
      groups.find(g => g.name === it.group).entries.push({ it, idx });
    });

    listEl.innerHTML = groups.map(g => `
      <div class="cmd-group-title">${esc(g.name)}</div>
      ${g.entries.map(({ it, idx }) => `
        <button type="button" class="cmd-item ${idx === selectedIdx ? 'selected' : ''}" data-cmd-idx="${idx}">
          <span style="width:16px;height:16px;display:grid;place-items:center;opacity:0.75;">${it.icon || ICONS.arrowRight}</span>
          <span>${esc(it.label)}</span>
          ${it.sub ? `<span class="cmd-item-sub">${esc(it.sub)}</span>` : ''}
        </button>
      `).join('')}
    `).join('');

    listEl.querySelectorAll('[data-cmd-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = filtered[Number(btn.dataset.cmdIdx)];
        closeCmd();
        if (chosen) onSelect(chosen);
      });
    });
  };

  const closeCmd = () => {
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  };

  root.innerHTML = `
    <div class="modal-backdrop" id="cmd-backdrop"></div>
    <div class="cmd-panel" role="dialog" aria-modal="true" aria-label="Quick Search">
      <div class="cmd-input-row">
        ${ICONS.search}
        <input id="cmd-input" class="cmd-input" type="text" placeholder="Search clients, projects, tasks, invoices, or run an action..." autocomplete="off" />
        <kbd style="font-family:var(--font-mono);font-size:10.5px;padding:2px 6px;border:1px solid var(--border);border-radius:4px;color:var(--text-muted);">ESC</kbd>
      </div>
      <div id="cmd-list" class="cmd-list"></div>
    </div>
  `;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');

  const input = root.querySelector('#cmd-input');
  root.querySelector('#cmd-backdrop').addEventListener('click', closeCmd);
  input.addEventListener('input', () => {
    query = input.value;
    selectedIdx = 0;
    renderList();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = Math.min(filtered.length - 1, selectedIdx + 1);
      renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = Math.max(0, selectedIdx - 1);
      renderList();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filtered[selectedIdx];
      closeCmd();
      if (chosen) onSelect(chosen);
    } else if (e.key === 'Escape') {
      closeCmd();
    }
  });

  renderList();
  setTimeout(() => input.focus(), 20);
}

export function closeCommandPalette() {
  const root = document.getElementById('cmd-root');
  if (!root) return;
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}
