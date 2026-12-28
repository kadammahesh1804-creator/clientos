/* ClientOS — Overview Dashboard (Command Center) */
import { store } from '../store.js';
import {
  esc, formatMoney, formatRelativeDate, daysUntil, timeAgo,
  calcInvoiceTotals, ICONS, parseISODate,
} from '../utils.js';
import { badge, avatar, renderSparkline, mountBarChart, showToast } from '../components.js';

let categoryFilter = 'All';

export function renderOverview(root, ctx) {
  const s = store.state;
  const currency = store.getCurrency();
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (s.settings.ownerName || 'there').split(' ')[0];
  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  // Category filter helper
  const matchesCat = (clientId, itemCat = '') => {
    if (categoryFilter === 'All') return true;
    const c = store.getClient(clientId);
    const hay = `${itemCat} ${c?.category || ''} ${c?.status || ''}`.toLowerCase();
    return hay.includes(categoryFilter.toLowerCase());
  };

  // KPIs
  const paidInvoices = s.invoices.filter(i => i.status === 'Paid');
  const collectedTotal = paidInvoices.reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
  const outstandingInvs = s.invoices.filter(i => i.status === 'Sent' || i.status === 'Overdue');
  const outstandingTotal = outstandingInvs.reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
  const overdueCount = s.invoices.filter(i => i.status === 'Overdue').length;
  const activeProjects = s.projects.filter(p => p.status !== 'Completed' && matchesCat(p.clientId, p.category));
  const openTasks = s.tasks.filter(t => !t.completed && matchesCat(t.clientId, t.category));
  const pendingApprovals = [];
  s.projects.forEach(p => {
    if (!matchesCat(p.clientId, p.category)) return;
    (p.deliverables || []).forEach(d => {
      if (d.status === 'In Review' || d.status === 'Revision Requested') {
        pendingApprovals.push({ project: p, deliverable: d, client: store.getClient(p.clientId) });
      }
    });
  });

  const mrr = s.clients
    .filter(c => c.status === 'Retainer' || c.status === 'Active')
    .reduce((a, c) => a + (Number(c.retainer) || 0), 0);

  // Build 6-month revenue chart
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      collected: 0,
      billed: 0,
    });
  }
  s.invoices.forEach(inv => {
    if (!inv.issueDate) return;
    const key = inv.issueDate.slice(0, 7);
    const m = months.find(x => x.key === key);
    if (!m) return;
    const total = calcInvoiceTotals(inv).total;
    if (inv.status !== 'Draft') m.billed += total;
    if (inv.status === 'Paid') m.collected += total;
  });

  // Priority tasks (overdue or due soon)
  const priorityTasks = openTasks
    .slice()
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    .slice(0, 6);

  // Upcoming content & deadlines (next 7 days)
  const upcoming = [];
  s.content.forEach(post => {
    const diff = daysUntil(post.date);
    if (diff >= -1 && diff <= 7 && post.status !== 'Published' && matchesCat(post.clientId, 'smm')) {
      upcoming.push({ kind: 'Post', title: post.title, meta: `${post.platform} · ${post.format}`, date: post.date, client: store.getClient(post.clientId), route: 'calendar' });
    }
  });
  s.projects.forEach(p => {
    const diff = daysUntil(p.dueDate);
    if (diff >= -2 && diff <= 7 && p.status !== 'Completed' && matchesCat(p.clientId, p.category)) {
      upcoming.push({ kind: 'Project', title: p.name, meta: p.category, date: p.dueDate, client: store.getClient(p.clientId), route: 'projects' });
    }
  });
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  const filterChips = ['All', 'Design', 'Video', 'SMM', 'Retainer'];

  root.innerHTML = `
    <div class="greeting-banner">
      <div>
        <h2 class="greeting-title">${esc(greet)}, ${esc(firstName)}</h2>
        <p class="greeting-sub">${esc(todayLabel)} · Monthly recurring retainer baseline: <strong class="num">${esc(formatMoney(mrr, currency))}</strong></p>
      </div>
      <div class="segmented" role="tablist" aria-label="Filter dashboard focus">
        ${filterChips.map(ch => `
          <button type="button" class="seg-btn ${categoryFilter === ch ? 'active' : ''}" data-ov-cat="${ch}">${ch}</button>
        `).join('')}
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Collected</span>
          <span class="kpi-icon success">${ICONS.dollar}</span>
        </div>
        <div class="kpi-value">${esc(formatMoney(collectedTotal, currency))}</div>
        <div class="kpi-bottom">
          <span>${paidInvoices.length} paid invoices</span>
          ${renderSparkline(months.map(m => m.collected), 'var(--success)')}
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Outstanding Invoices</span>
          <span class="kpi-icon ${overdueCount ? 'danger' : 'warning'}">${ICONS.alert}</span>
        </div>
        <div class="kpi-value">${esc(formatMoney(outstandingTotal, currency))}</div>
        <div class="kpi-bottom">
          <span class="${overdueCount ? 'text-danger' : ''}">${overdueCount ? `${overdueCount} overdue` : 'All current'} · ${outstandingInvs.length} open</span>
          <button type="button" class="text-accent" style="font-weight:600;font-size:12px;" data-nav="invoices">View →</button>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Active Projects</span>
          <span class="kpi-icon accent">${ICONS.projects}</span>
        </div>
        <div class="kpi-value">${activeProjects.length}</div>
        <div class="kpi-bottom">
          <span>${s.clients.filter(c => c.status === 'Retainer' || c.status === 'Active').length} active clients</span>
          <button type="button" class="text-accent" style="font-weight:600;font-size:12px;" data-nav="projects">Board →</button>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Needs Review / Approval</span>
          <span class="kpi-icon violet">${ICONS.message}</span>
        </div>
        <div class="kpi-value">${pendingApprovals.length}</div>
        <div class="kpi-bottom">
          <span>${openTasks.length} open tasks total</span>
          <button type="button" class="text-accent" style="font-weight:600;font-size:12px;" data-nav="portal">Portal →</button>
        </div>
      </div>
    </div>

    <div class="dash-grid">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Revenue & Cash Flow</div>
            <div class="card-subtitle">Collected vs. billed across the last 6 months</div>
          </div>
          <div class="flex items-center gap-3" style="font-size:12px;color:var(--text-muted);">
            <span class="flex items-center gap-1"><span style="width:10px;height:10px;border-radius:3px;background:var(--accent-soft-border);display:inline-block;"></span>Billed</span>
            <span class="flex items-center gap-1"><span style="width:10px;height:10px;border-radius:3px;background:var(--accent);display:inline-block;"></span>Collected</span>
          </div>
        </div>
        <div class="card-body">
          <div id="ov-revenue-chart"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Needs Approval</div>
            <div class="card-subtitle">Review deliverables awaiting sign-off</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="projects">All</button>
        </div>
        <div class="list-stack">
          ${pendingApprovals.length ? pendingApprovals.slice(0, 4).map(({ project, deliverable, client }) => `
            <div class="list-row">
              ${avatar(client?.name || project.name, client?.color, 'sm')}
              <div class="list-row-main">
                <div class="list-row-title truncate">${esc(deliverable.title)}</div>
                <div class="list-row-meta">
                  <span>${esc(client?.name || 'Client')}</span>
                  <span>·</span>
                  ${badge(deliverable.status === 'Revision Requested' ? 'Revision' : 'In Review')}
                </div>
              </div>
              <button type="button" class="btn btn-success-soft btn-sm" data-approve-proj="${project.id}" data-approve-del="${deliverable.id}" title="Mark approved">
                ${ICONS.check}
              </button>
            </div>
          `).join('') : `<div class="empty-state" style="padding:28px;"><div class="empty-desc">Every deliverable is approved. Nice work!</div></div>`}
        </div>
      </section>
    </div>

    <div class="dash-grid-equal">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Today's Priority Tasks</div>
            <div class="card-subtitle">Check off items as you wrap them up</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="tasks">Manage tasks</button>
        </div>
        <div class="list-stack">
          ${priorityTasks.length ? priorityTasks.map(t => {
            const client = store.getClient(t.clientId);
            const overdue = daysUntil(t.dueDate) < 0;
            return `
              <div class="list-row">
                <button type="button" class="check-btn ${t.completed ? 'checked' : ''}" data-toggle-task="${t.id}" aria-label="Toggle task complete">${ICONS.check}</button>
                <div class="list-row-main">
                  <div class="list-row-title truncate">${esc(t.title)}</div>
                  <div class="list-row-meta">
                    ${client ? `<span style="color:${esc(client.color)};font-weight:600;">${esc(client.name)}</span><span>·</span>` : ''}
                    <span class="${overdue ? 'text-danger' : ''}">${esc(formatRelativeDate(t.dueDate))}</span>
                  </div>
                </div>
                ${badge(t.priority)}
              </div>
            `;
          }).join('') : `<div class="empty-state" style="padding:28px;"><div class="empty-desc">Zero open tasks right now. Enjoy the calm!</div></div>`}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Upcoming Deadlines & Drops</div>
            <div class="card-subtitle">Next 7 days across projects & social calendar</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="calendar">Calendar</button>
        </div>
        <div class="list-stack">
          ${upcoming.length ? upcoming.slice(0, 6).map(u => `
            <div class="list-row clickable" data-nav="${u.route}">
              <div style="width:44px;text-align:center;flex-shrink:0;padding:4px;border-radius:8px;background:var(--bg-surface-subtle);border:1px solid var(--border);">
                <div style="font-size:10px;text-transform:uppercase;font-weight:700;color:var(--text-muted);">${parseISODate(u.date)?.toLocaleDateString('en-US', { month: 'short' }) || ''}</div>
                <div style="font-size:14px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;">${parseISODate(u.date)?.getDate() || ''}</div>
              </div>
              <div class="list-row-main">
                <div class="list-row-title truncate">${esc(u.title)}</div>
                <div class="list-row-meta">
                  <span>${esc(u.client?.name || 'Internal')}</span>
                  <span>·</span>
                  <span>${esc(u.meta)}</span>
                </div>
              </div>
              ${badge(u.kind, u.kind === 'Post' ? 'sky' : 'accent')}
            </div>
          `).join('') : `<div class="empty-state" style="padding:28px;"><div class="empty-desc">Nothing due in the next 7 days.</div></div>`}
        </div>
      </section>
    </div>

    <section class="card mt-4">
      <div class="card-header">
        <div class="card-title">Recent Activity</div>
        <span class="text-muted" style="font-size:12px;">Live workspace log</span>
      </div>
      <div class="list-stack">
        ${s.activity.slice(0, 6).map(a => {
          const client = store.getClient(a.clientId);
          return `
            <div class="list-row" style="padding:10px 18px;">
              <span style="width:8px;height:8px;border-radius:50%;background:${esc(client?.color || 'var(--accent)')};flex-shrink:0;"></span>
              <span style="flex:1;font-size:13px;">${esc(a.text)}</span>
              <span class="text-muted" style="font-size:11.5px;white-space:nowrap;">${esc(timeAgo(a.ts))}</span>
            </div>
          `;
        }).join('') || `<div class="empty-state" style="padding:24px;"><div class="empty-desc">Activity updates will appear here as you work.</div></div>`}
      </div>
    </section>
  `;

  // Mount revenue chart
  mountBarChart(root.querySelector('#ov-revenue-chart'), {
    labels: months.map(m => m.label),
    seriesA: months.map(m => m.collected),
    seriesB: months.map(m => m.billed),
    labelA: 'Collected',
    labelB: 'Billed',
    formatValue: (val, compact) => formatMoney(val, currency, compact),
  });

  // Wire events
  root.querySelectorAll('[data-ov-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      categoryFilter = btn.dataset.ovCat;
      renderOverview(root, ctx);
    });
  });

  root.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', () => ctx.navigate(el.dataset.nav));
  });

  root.querySelectorAll('[data-toggle-task]').forEach(btn => {
    btn.addEventListener('click', () => {
      const task = store.state.tasks.find(x => x.id === btn.dataset.toggleTask);
      if (!task) return;
      task.completed = !task.completed;
      store.logActivity(`${task.completed ? 'Completed' : 'Reopened'} task: ${task.title}`, task.clientId);
      store.emit('tasks');
      showToast(task.completed ? 'Task completed' : 'Task reopened', task.completed ? 'success' : 'default');
    });
  });

  root.querySelectorAll('[data-approve-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const proj = store.getProject(btn.dataset.approveProj);
      const del = proj?.deliverables?.find(d => d.id === btn.dataset.approveDel);
      if (!del) return;
      del.status = 'Approved';
      store.logActivity(`Approved deliverable: ${del.title}`, proj.clientId);
      store.emit('projects');
      showToast(`Approved "${del.title}"`, 'success');
    });
  });
}
