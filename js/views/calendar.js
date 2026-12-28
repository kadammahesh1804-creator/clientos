/* ClientOS — Content Calendar (Built for SMM Agencies & Video Editors) */
import { store } from '../store.js';
import { esc, toISODate, todayISO, formatShortDate, ICONS } from '../utils.js';
import { badge, avatar, emptyState, openModal, closeModal, confirmDialog, showToast } from '../components.js';

let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let viewMode = 'month';
let clientFilter = 'All';
let platformFilter = 'All';

const PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'LinkedIn', 'X / Twitter'];
const FORMATS = ['Reel', 'Short', 'Carousel', 'Long-form', 'Static', 'Story'];
const STATUSES = ['Idea', 'Scripting', 'Filming/Editing', 'Review', 'Scheduled', 'Published'];

const PLATFORM_STYLE = {
  Instagram: { bg: 'rgba(219,39,119,0.12)', fg: '#BE185D' },
  TikTok: { bg: 'rgba(15,23,42,0.10)', fg: 'var(--text-primary)' },
  YouTube: { bg: 'rgba(220,38,38,0.12)', fg: '#B91C1C' },
  LinkedIn: { bg: 'rgba(2,132,199,0.13)', fg: '#0369A1' },
  'X / Twitter': { bg: 'rgba(71,85,105,0.12)', fg: '#334155' },
};

export function openPostModal(existing = null, defaultDate = todayISO()) {
  const isEdit = !!existing;
  const clients = store.state.clients;
  const p = existing || {
    clientId: clients[0]?.id || '',
    title: '', platform: 'Instagram', format: 'Reel',
    status: 'Idea', date: defaultDate,
    caption: '', hashtags: '', assetUrl: '',
  };

  openModal({
    title: isEdit ? 'Edit Content Post' : 'Schedule Content Post',
    body: `
      <form id="post-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Post / Hook Title *</label>
          <input class="input" name="title" required value="${esc(p.title)}" placeholder="e.g. Iced Yuzu Matcha ASMR Reel" />
        </div>
        <div class="form-field">
          <label class="form-label">Client</label>
          <select class="select" name="clientId">
            ${clients.map(c => `<option value="${c.id}" ${p.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Publish Date</label>
          <input class="input" type="date" name="date" value="${esc(p.date)}" />
        </div>
        <div class="form-field">
          <label class="form-label">Platform</label>
          <select class="select" name="platform">
            ${PLATFORMS.map(pl => `<option ${p.platform === pl ? 'selected' : ''}>${pl}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Format</label>
          <select class="select" name="format">
            ${FORMATS.map(f => `<option ${p.format === f ? 'selected' : ''}>${f}</option>`).join('')}
          </select>
        </div>
        <div class="form-field span-2">
          <label class="form-label">Workflow Status</label>
          <select class="select" name="status">
            ${STATUSES.map(st => `<option ${p.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="form-field span-2">
          <label class="form-label">Caption / Script Hook</label>
          <textarea class="textarea" name="caption" rows="3" placeholder="Draft the post caption, hook line, or call to action...">${esc(p.caption)}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label">Hashtags</label>
          <input class="input" name="hashtags" value="${esc(p.hashtags)}" placeholder="#brand #launch" />
        </div>
        <div class="form-field">
          <label class="form-label">Asset / Review URL</label>
          <input class="input" type="url" name="assetUrl" value="${esc(p.assetUrl)}" placeholder="https://frame.io/..." />
        </div>
      </form>
    `,
    footer: `
      ${isEdit ? `<button type="button" class="btn btn-danger-soft btn-sm" id="post-del-btn" style="margin-right:auto;">${ICONS.trash}<span>Delete</span></button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="post-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Post' : 'Add to Calendar'}</button>
    `,
    onMount: panel => {
      panel.querySelector('#post-del-btn')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Delete post?', message: `Remove "${p.title}" from the content calendar?` });
        if (!ok) return;
        store.remove('content', p.id, `Removed scheduled post: ${p.title}`);
        closeModal();
        showToast('Post deleted');
      });

      panel.querySelector('#post-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title')).trim();
        if (!title) return;
        store.upsert('content', {
          ...(existing ? { id: existing.id } : {}),
          clientId: String(fd.get('clientId')),
          title,
          date: String(fd.get('date') || todayISO()),
          platform: String(fd.get('platform')),
          format: String(fd.get('format')),
          status: String(fd.get('status')),
          caption: String(fd.get('caption') || '').trim(),
          hashtags: String(fd.get('hashtags') || '').trim(),
          assetUrl: String(fd.get('assetUrl') || '').trim(),
        }, isEdit ? `Updated post: ${title}` : `Scheduled post: ${title}`);
        closeModal();
        showToast(isEdit ? 'Post updated' : 'Post scheduled', 'success');
      });
    },
  });
}

export function renderCalendar(root) {
  const s = store.state;
  const filtered = s.content.filter(p => {
    if (clientFilter !== 'All' && p.clientId !== clientFilter) return false;
    if (platformFilter !== 'All' && p.platform !== platformFilter) return false;
    return true;
  });

  const monthLabel = new Date(currentYear, currentMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(currentYear, currentMonth, 1);
  const startDow = firstDay.getDay();
  const startDate = new Date(currentYear, currentMonth, 1 - startDow);
  const today = todayISO();

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const iso = toISODate(d);
    const inMonth = d.getMonth() === currentMonth;
    const posts = filtered.filter(p => p.date === iso);
    cells.push({ d, iso, inMonth, isToday: iso === today, posts });
  }

  root.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-left">
        <div class="flex items-center gap-1">
          <button type="button" class="btn btn-secondary btn-sm" id="cal-prev" aria-label="Previous month">${ICONS.chevLeft}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cal-today">Today</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cal-next" aria-label="Next month">${ICONS.chevRight}</button>
        </div>
        <h2 style="font-family:var(--font-display);font-size:17px;font-weight:700;margin-left:6px;">${esc(monthLabel)}</h2>
      </div>

      <div class="toolbar-right">
        <select class="select select-sm" id="cal-cli">
          <option value="All">All Clients</option>
          ${s.clients.map(c => `<option value="${c.id}" ${clientFilter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select select-sm" id="cal-plat">
          <option value="All">All Platforms</option>
          ${PLATFORMS.map(pl => `<option ${platformFilter === pl ? 'selected' : ''}>${pl}</option>`).join('')}
        </select>
        <div class="segmented">
          <button type="button" class="seg-btn ${viewMode === 'month' ? 'active' : ''}" data-cal-view="month">${ICONS.calendar}<span>Month</span></button>
          <button type="button" class="seg-btn ${viewMode === 'queue' ? 'active' : ''}" data-cal-view="queue">${ICONS.list}<span>Queue</span></button>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="cal-add-btn">${ICONS.plus}<span>New Post</span></button>
      </div>
    </div>

    ${viewMode === 'month' ? `
      <div class="calendar-shell">
        <div class="calendar-dow">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div>${d}</div>`).join('')}
        </div>
        <div class="calendar-grid">
          ${cells.map(c => `
            <div class="cal-cell ${c.inMonth ? '' : 'other-month'} ${c.isToday ? 'today' : ''}">
              <div class="cal-cell-head">
                <button type="button" class="cal-add-btn" data-cal-add-date="${c.iso}" title="Add post on ${c.iso}">${ICONS.plus}</button>
                <span class="cal-day-num">${c.d.getDate()}</span>
              </div>
              ${c.posts.map(p => {
                const st = PLATFORM_STYLE[p.platform] || PLATFORM_STYLE.Instagram;
                return `
                  <button type="button" class="cal-pill" data-edit-post="${p.id}" style="background:${st.bg};color:${st.fg};" title="${esc(p.platform)} · ${esc(p.title)} (${esc(p.status)})">
                    <span class="cal-pill-text">${esc(p.title)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
      </div>
    ` : `
      <div class="card">
        ${filtered.length ? `
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Client</th>
                  <th>Platform</th>
                  <th>Format</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.slice().sort((a, b) => a.date.localeCompare(b.date)).map(p => {
                  const c = store.getClient(p.clientId);
                  return `
                    <tr class="clickable" data-edit-post="${p.id}">
                      <td>
                        <div style="font-weight:600;">${esc(p.title)}</div>
                        <div class="text-muted truncate" style="font-size:12px;max-width:300px;">${esc(p.caption || 'No caption drafted')}</div>
                      </td>
                      <td>${c ? `<div class="flex items-center gap-2">${avatar(c.name, c.color, 'xs')}<span>${esc(c.name)}</span></div>` : '—'}</td>
                      <td>${esc(p.platform)}</td>
                      <td>${badge(p.format, 'neutral')}</td>
                      <td>${badge(p.status, null, true)}</td>
                      <td style="white-space:nowrap;">${esc(formatShortDate(p.date))}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : emptyState({ icon: 'calendar', title: 'No content scheduled', desc: 'Plan Reels, Carousels, YouTube edits, and LinkedIn posts in one queue.', ctaLabel: 'New Post', ctaId: 'cal-empty-add' })}
      </div>
    `}
  `;

  root.querySelector('#cal-prev')?.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 0) { currentMonth = 11; currentYear--; }
    renderCalendar(root);
  });
  root.querySelector('#cal-next')?.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 11) { currentMonth = 0; currentYear++; }
    renderCalendar(root);
  });
  root.querySelector('#cal-today')?.addEventListener('click', () => {
    const n = new Date();
    currentMonth = n.getMonth();
    currentYear = n.getFullYear();
    renderCalendar(root);
  });
  root.querySelector('#cal-cli')?.addEventListener('change', e => {
    clientFilter = e.target.value;
    renderCalendar(root);
  });
  root.querySelector('#cal-plat')?.addEventListener('change', e => {
    platformFilter = e.target.value;
    renderCalendar(root);
  });
  root.querySelectorAll('[data-cal-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.calView;
      renderCalendar(root);
    });
  });
  root.querySelector('#cal-add-btn')?.addEventListener('click', () => openPostModal());
  root.querySelector('#cal-empty-add')?.addEventListener('click', () => openPostModal());
  root.querySelectorAll('[data-cal-add-date]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openPostModal(null, btn.dataset.calAddDate);
    });
  });
  root.querySelectorAll('[data-edit-post]').forEach(el => {
    el.addEventListener('click', () => {
      const post = store.state.content.find(x => x.id === el.dataset.editPost);
      if (post) openPostModal(post);
    });
  });
}
