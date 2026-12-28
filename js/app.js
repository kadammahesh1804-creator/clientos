/* ClientOS — Main App Router, Shell Chrome, Notifications & Command Palette */
import { store } from './store.js';
import { esc, ICONS, NICHE_PRESETS, initials, daysUntil, formatDuration, timeAgo } from './utils.js';
import { closeModal, closeDrawer, openCommandPalette, closeCommandPalette, showToast } from './components.js';
import { renderOverview } from './views/overview.js';
import { renderClients, openClientModal, openClientDrawer } from './views/clients.js';
import { renderPipeline, openDealModal } from './views/pipeline.js';
import { renderProjects, openProjectModal, openProjectDrawer } from './views/projects.js';
import { renderTasks, openTaskModal } from './views/tasks.js';
import { renderCalendar, openPostModal } from './views/calendar.js';
import { renderInvoices, openInvoiceModal } from './views/invoices.js';
import { renderTimeTracker, clearTimeTrackerInterval } from './views/timetracker.js';
import { renderAssets } from './views/assets.js';
import { renderPortal } from './views/portal.js';
import { renderSettings } from './views/settings.js';

const ROUTES = {
  overview: { title: 'Overview', sub: 'Your business command center', render: renderOverview },
  clients: { title: 'Clients', sub: 'CRM directory, retainers & client history', render: renderClients },
  pipeline: { title: 'Pipeline', sub: 'Track leads from inquiry to signed retainer', render: renderPipeline },
  projects: { title: 'Projects & Deliverables', sub: 'Track progress, revision rounds & feedback', render: renderProjects },
  tasks: { title: 'Tasks', sub: 'Daily priorities across every client', render: renderTasks },
  calendar: { title: 'Content Calendar', sub: 'Plan Reels, Shorts, Carousels & launches', render: renderCalendar },
  invoices: { title: 'Invoices', sub: 'Create, track & export print-ready invoices', render: renderInvoices },
  time: { title: 'Time Tracker', sub: 'Live timer & 1-click invoice conversion', render: renderTimeTracker },
  assets: { title: 'Brand Assets', sub: 'Figma files, Drive vaults & color palettes', render: renderAssets },
  portal: { title: 'Client Portal', sub: 'Interactive client-facing review experience', render: renderPortal },
  settings: { title: 'Settings', sub: 'Studio profile, currency, theme & backups', render: renderSettings },
};

let currentRoute = 'overview';
let currentParams = {};
let sidebarTimerTick = null;
let suppressHashChange = false;

function getNotifications() {
  const items = [];
  const s = store.state;
  s.invoices.filter(i => i.status === 'Overdue').forEach(inv => {
    const c = store.getClient(inv.clientId);
    items.push({ id: inv.id, label: `Overdue invoice ${inv.number}`, sub: c?.name || 'Client', tone: 'danger', route: 'invoices' });
  });
  s.projects.forEach(p => {
    (p.deliverables || []).filter(d => d.status === 'Revision Requested').forEach(d => {
      items.push({ id: d.id, label: `Revision requested: ${d.title}`, sub: p.name, tone: 'warning', route: 'projects' });
    });
  });
  s.tasks.filter(t => !t.completed && daysUntil(t.dueDate) < 0).forEach(t => {
    items.push({ id: t.id, label: `Overdue task: ${t.title}`, sub: 'Tasks', tone: 'warning', route: 'tasks' });
  });
  return items;
}

const ctx = {
  navigate(route, params = {}) {
    if (!ROUTES[route]) route = 'overview';
    currentRoute = route;
    currentParams = params;
    const nextHash = params.clientId ? `${route}?client=${params.clientId}` : route;
    if (window.location.hash.replace(/^#/, '') !== nextHash) {
      suppressHashChange = true;
      window.location.hash = nextHash;
    }
    closeSidebar();
    closePopovers();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'instant' });
  },
  openQuickInvoice(clientId = '') {
    openInvoiceModal(null, clientId);
  },
};

function renderSidebar() {
  const s = store.state;
  const openTasks = s.tasks.filter(t => !t.completed).length;
  const overdueInvs = s.invoices.filter(i => i.status === 'Overdue').length;
  const activeDeals = s.deals.length;

  const groups = [
    {
      label: 'Core',
      items: [
        { id: 'overview', label: 'Overview', icon: 'overview' },
        { id: 'clients', label: 'Clients', icon: 'clients', count: s.clients.length },
        { id: 'pipeline', label: 'Pipeline', icon: 'pipeline', count: activeDeals },
      ],
    },
    {
      label: 'Work',
      items: [
        { id: 'projects', label: 'Projects', icon: 'projects', count: s.projects.filter(p => p.status !== 'Completed').length },
        { id: 'tasks', label: 'Tasks', icon: 'tasks', count: openTasks },
        { id: 'calendar', label: 'Content Calendar', icon: 'calendar' },
      ],
    },
    {
      label: 'Money & Files',
      items: [
        { id: 'invoices', label: 'Invoices', icon: 'invoices', count: overdueInvs || null, warn: overdueInvs > 0 },
        { id: 'time', label: 'Time Tracker', icon: 'time' },
        { id: 'assets', label: 'Brand Assets', icon: 'assets' },
      ],
    },
    {
      label: 'Client Experience',
      items: [
        { id: 'portal', label: 'Client Portal', icon: 'portal' },
        { id: 'settings', label: 'Settings', icon: 'settings' },
      ],
    },
  ];

  const navEl = document.getElementById('sidebar-nav');
  navEl.innerHTML = groups.map(g => `
    <div class="nav-group">
      <div class="nav-group-label">${esc(g.label)}</div>
      ${g.items.map(it => `
        <a href="#${it.id}" class="nav-link ${currentRoute === it.id ? 'active' : ''}" data-route="${it.id}">
          ${ICONS[it.icon]}
          <span class="nav-link-label">${esc(it.label)}</span>
          ${it.count ? `<span class="nav-count ${it.warn ? 'warn' : ''}">${it.count}</span>` : ''}
        </a>
      `).join('')}
    </div>
  `).join('');

  navEl.querySelectorAll('[data-route]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      ctx.navigate(a.dataset.route);
    });
  });

  // Update footer branding & theme
  document.getElementById('sidebar-studio-name').textContent = s.settings.studioName || 'ClientOS';
  document.getElementById('sidebar-user-name').textContent = s.settings.ownerName || 'Owner';
  document.getElementById('sidebar-user-role').textContent = NICHE_PRESETS[s.settings.niche]?.label || 'Studio';
  document.getElementById('sidebar-user-avatar').textContent = initials(s.settings.ownerName || 'AR');

  const isDark = s.settings.theme === 'dark';
  document.getElementById('theme-toggle-icon').innerHTML = isDark ? ICONS.sun : ICONS.moon;
  document.getElementById('theme-toggle-label').textContent = isDark ? 'Light mode' : 'Dark mode';

  updateSidebarTimer();
}

function updateSidebarTimer() {
  const pill = document.getElementById('sidebar-timer-pill');
  if (sidebarTimerTick) { clearInterval(sidebarTimerTick); sidebarTimerTick = null; }
  const active = store.state.activeTimer;
  if (!active) {
    pill.classList.add('hidden');
    pill.innerHTML = '';
    return;
  }
  pill.classList.remove('hidden');
  const paint = () => {
    if (!store.state.activeTimer) { updateSidebarTimer(); return; }
    const elapsed = formatDuration((Date.now() - store.state.activeTimer.startedAt) / 1000);
    pill.innerHTML = `
      <span class="pulse-dot"></span>
      <span class="truncate" style="flex:1;cursor:pointer;" id="sb-timer-open">${esc(store.state.activeTimer.desc)}</span>
      <span class="timer-time">${elapsed}</span>
      <button type="button" id="sb-timer-stop" title="Stop & save timer" aria-label="Stop timer">${ICONS.stop}</button>
    `;
    pill.querySelector('#sb-timer-open')?.addEventListener('click', () => ctx.navigate('time'));
    pill.querySelector('#sb-timer-stop')?.addEventListener('click', () => {
      const entry = store.stopTimer();
      if (entry) showToast('Timer saved!', 'success');
    });
  };
  paint();
  sidebarTimerTick = setInterval(paint, 1000);
}

function renderTopbar() {
  const meta = ROUTES[currentRoute] || ROUTES.overview;
  document.getElementById('page-title').textContent = meta.title;
  document.getElementById('page-subtitle').textContent = meta.sub;
  document.title = `${meta.title} — ClientOS`;

  const notifs = getNotifications();
  const badgeEl = document.getElementById('notif-dot');
  if (notifs.length) {
    badgeEl.textContent = String(notifs.length);
    badgeEl.classList.remove('hidden');
  } else {
    badgeEl.classList.add('hidden');
  }
}

function renderAll() {
  clearTimeTrackerInterval();
  renderSidebar();
  renderTopbar();
  const root = document.getElementById('view-root');
  const route = ROUTES[currentRoute] || ROUTES.overview;
  route.render(root, ctx, currentParams);
}

function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').classList.add('open');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
}

function closePopovers() {
  document.getElementById('notif-popover')?.classList.add('hidden');
  document.getElementById('quick-create-menu')?.classList.add('hidden');
  document.getElementById('notif-btn')?.setAttribute('aria-expanded', 'false');
  document.getElementById('quick-create-btn')?.setAttribute('aria-expanded', 'false');
}

function openCmd() {
  const s = store.state;
  const items = [
    // Quick Actions
    { group: 'Quick Actions', label: 'New Client', icon: ICONS.clients, action: () => openClientModal() },
    { group: 'Quick Actions', label: 'New Invoice', icon: ICONS.invoices, action: () => openInvoiceModal() },
    { group: 'Quick Actions', label: 'New Project', icon: ICONS.projects, action: () => openProjectModal() },
    { group: 'Quick Actions', label: 'New Task', icon: ICONS.tasks, action: () => openTaskModal() },
    { group: 'Quick Actions', label: 'Schedule Content Post', icon: ICONS.calendar, action: () => openPostModal() },
    { group: 'Quick Actions', label: 'New Pipeline Deal', icon: ICONS.pipeline, action: () => openDealModal() },
    { group: 'Quick Actions', label: `Switch to ${s.settings.theme === 'dark' ? 'Light' : 'Dark'} Mode`, icon: s.settings.theme === 'dark' ? ICONS.sun : ICONS.moon, action: () => store.toggleTheme() },
    // Navigation
    ...Object.entries(ROUTES).map(([id, m]) => ({
      group: 'Pages', label: m.title, sub: m.sub, icon: ICONS[id] || ICONS.arrowRight, action: () => ctx.navigate(id),
    })),
    // Clients
    ...s.clients.map(c => ({
      group: 'Clients', label: c.name, sub: c.status, icon: ICONS.clients,
      action: () => { ctx.navigate('clients'); openClientDrawer(c.id, ctx); },
    })),
    // Projects
    ...s.projects.map(p => ({
      group: 'Projects', label: p.name, sub: p.status, icon: ICONS.projects,
      action: () => { ctx.navigate('projects'); openProjectDrawer(p.id); },
    })),
    // Invoices
    ...s.invoices.map(i => ({
      group: 'Invoices', label: i.number, sub: `${i.status} · ${store.getClient(i.clientId)?.name || ''}`, icon: ICONS.invoices,
      action: () => ctx.navigate('invoices'),
    })),
  ];

  openCommandPalette({
    items,
    onSelect: item => item.action?.(),
  });
}

function hydrateStaticChrome() {
  document.getElementById('sidebar-search-icon').innerHTML = ICONS.search;
  document.getElementById('sidebar-close-btn').innerHTML = ICONS.x;
  document.getElementById('menu-toggle-btn').innerHTML = ICONS.menu;
  document.getElementById('topbar-search-btn').innerHTML = ICONS.search;
  document.getElementById('portal-btn-icon').innerHTML = ICONS.portal;
  document.getElementById('notif-icon').innerHTML = ICONS.bell;
  document.getElementById('plus-icon').innerHTML = ICONS.plus;

  document.getElementById('menu-toggle-btn').addEventListener('click', openSidebar);
  document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebar);
  document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebar);
  document.getElementById('theme-toggle-btn').addEventListener('click', () => store.toggleTheme());
  document.getElementById('cmd-trigger-btn').addEventListener('click', openCmd);
  document.getElementById('topbar-search-btn').addEventListener('click', openCmd);
  document.getElementById('portal-preview-btn').addEventListener('click', () => ctx.navigate('portal'));

  document.querySelectorAll('.brand-lockup, .sidebar-user').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      ctx.navigate(el.dataset.route || 'overview');
    });
  });

  // Quick Create Menu
  const qcBtn = document.getElementById('quick-create-btn');
  const qcMenu = document.getElementById('quick-create-menu');
  qcBtn.addEventListener('click', e => {
    e.stopPropagation();
    const isHidden = qcMenu.classList.contains('hidden');
    closePopovers();
    if (!isHidden) return;
    qcMenu.innerHTML = [
      ['Client', ICONS.clients, () => openClientModal()],
      ['Pipeline Deal', ICONS.pipeline, () => openDealModal()],
      ['Project', ICONS.projects, () => openProjectModal()],
      ['Task', ICONS.tasks, () => openTaskModal()],
      ['Content Post', ICONS.calendar, () => openPostModal()],
      ['Invoice', ICONS.invoices, () => openInvoiceModal()],
    ].map(([lbl, icon, _], idx) => `
      <button type="button" class="popover-item" data-qc="${idx}">${icon}<span>New ${lbl}</span></button>
    `).join('');
    const handlers = [
      () => openClientModal(),
      () => openDealModal(),
      () => openProjectModal(),
      () => openTaskModal(),
      () => openPostModal(),
      () => openInvoiceModal(),
    ];
    qcMenu.querySelectorAll('[data-qc]').forEach(b => {
      b.addEventListener('click', () => { closePopovers(); handlers[Number(b.dataset.qc)](); });
    });
    qcMenu.classList.remove('hidden');
    qcBtn.setAttribute('aria-expanded', 'true');
  });

  // Notifications Popover
  const notifBtn = document.getElementById('notif-btn');
  const notifPop = document.getElementById('notif-popover');
  notifBtn.addEventListener('click', e => {
    e.stopPropagation();
    const isHidden = notifPop.classList.contains('hidden');
    closePopovers();
    if (!isHidden) return;
    const notifs = getNotifications();
    const recent = store.state.activity.slice(0, 4);
    notifPop.innerHTML = `
      <div style="padding:12px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:13px;">Notifications</strong>
        <span class="badge ${notifs.length ? 'badge-danger' : 'badge-success'}">${notifs.length ? `${notifs.length} attention` : 'All clear'}</span>
      </div>
      <div class="list-stack" style="max-height:300px;overflow-y:auto;">
        ${notifs.map(n => `
          <button type="button" class="list-row clickable" style="text-align:left;width:100%;" data-notif-route="${n.route}">
            <span style="width:8px;height:8px;border-radius:50%;background:var(--${n.tone});flex-shrink:0;"></span>
            <div class="list-row-main">
              <div class="list-row-title" style="font-size:12.5px;">${esc(n.label)}</div>
              <div class="list-row-meta">${esc(n.sub)}</div>
            </div>
          </button>
        `).join('')}
        ${!notifs.length ? `<div style="padding:16px;text-align:center;font-size:12.5px;color:var(--text-muted);">No overdue invoices or pending revisions!</div>` : ''}
        ${recent.length ? `<div style="padding:8px 14px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);background:var(--bg-surface-subtle);border-top:1px solid var(--border);border-bottom:1px solid var(--border);">Recent Activity</div>` : ''}
        ${recent.map(a => `
          <div class="list-row" style="padding:9px 14px;">
            <div class="list-row-main">
              <div style="font-size:12px;">${esc(a.text)}</div>
              <div class="list-row-meta">${esc(timeAgo(a.ts))}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    notifPop.querySelectorAll('[data-notif-route]').forEach(b => {
      b.addEventListener('click', () => { closePopovers(); ctx.navigate(b.dataset.notifRoute); });
    });
    notifPop.classList.remove('hidden');
    notifBtn.setAttribute('aria-expanded', 'true');
  });

  // Global click & keyboard listeners
  document.addEventListener('click', e => {
    if (!e.target.closest('.popover-anchor')) closePopovers();
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCmd();
    } else if (e.key === 'Escape') {
      closeCommandPalette();
      closePopovers();
      closeModal();
      closeDrawer();
      closeSidebar();
    }
  });
}

function parseInitialHash() {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return;
  const [routePart, queryPart] = raw.split('?');
  if (ROUTES[routePart]) currentRoute = routePart;
  if (queryPart) {
    const sp = new URLSearchParams(queryPart);
    if (sp.get('client')) currentParams = { clientId: sp.get('client') };
  }
}

function boot() {
  parseInitialHash();
  hydrateStaticChrome();
  store.subscribe(() => renderAll());
  window.addEventListener('hashchange', () => {
    if (suppressHashChange) { suppressHashChange = false; return; }
    parseInitialHash();
    renderAll();
  });
  renderAll();
}

boot();
