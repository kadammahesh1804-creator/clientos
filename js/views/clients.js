/* ClientOS — Clients CRM Directory & Rich Client Detail Drawer */
import { store } from '../store.js';
import {
  esc, formatMoney, formatShortDate, timeAgo, calcInvoiceTotals,
  SWATCH_PALETTE, ICONS,
} from '../utils.js';
import {
  badge, avatar, emptyState, openModal, closeModal,
  openDrawer, closeDrawer, confirmDialog, showToast,
} from '../components.js';

let viewMode = 'grid';
let searchQ = '';
let statusFilter = 'All';

const CLIENT_STATUSES = ['Retainer', 'Active', 'Onboarding', 'Paused', 'Lead'];
const CLIENT_CATEGORIES = ['SMM Retainer', 'Video Editing', 'Brand Design', 'Web Design', 'Consulting', 'Photography'];

export function openClientModal(existing = null, onSaved = null) {
  const isEdit = !!existing;
  const c = existing || {
    name: '', contact: '', email: '', phone: '', website: '',
    category: 'Brand Design', status: 'Active', retainer: 0,
    color: SWATCH_PALETTE[0], handles: '', notes: '',
  };

  openModal({
    title: isEdit ? `Edit ${c.name}` : 'New Client',
    body: `
      <form id="client-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Company / Client Name *</label>
          <input class="input" name="name" required value="${esc(c.name)}" placeholder="e.g. Kettl Matcha Bar" />
        </div>
        <div class="form-field">
          <label class="form-label">Primary Contact</label>
          <input class="input" name="contact" value="${esc(c.contact)}" placeholder="Maya Lin" />
        </div>
        <div class="form-field">
          <label class="form-label">Email</label>
          <input class="input" type="email" name="email" value="${esc(c.email)}" placeholder="maya@company.co" />
        </div>
        <div class="form-field">
          <label class="form-label">Phone</label>
          <input class="input" name="phone" value="${esc(c.phone)}" placeholder="+1 (555) 000-0000" />
        </div>
        <div class="form-field">
          <label class="form-label">Website / Social Handle</label>
          <input class="input" name="website" value="${esc(c.website)}" placeholder="company.co" />
        </div>
        <div class="form-field">
          <label class="form-label">Service Category</label>
          <select class="select" name="category">
            ${CLIENT_CATEGORIES.map(cat => `<option ${c.category === cat ? 'selected' : ''}>${cat}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Status</label>
          <select class="select" name="status">
            ${CLIENT_STATUSES.map(st => `<option ${c.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Monthly Retainer (${store.getCurrency()})</label>
          <input class="input" type="number" min="0" step="50" name="retainer" value="${esc(c.retainer)}" />
        </div>
        <div class="form-field">
          <label class="form-label">Social Handle</label>
          <input class="input" name="handles" value="${esc(c.handles)}" placeholder="@brandhandle" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Brand Color</label>
          <div class="swatch-row" id="client-swatches">
            ${SWATCH_PALETTE.map(hex => `<button type="button" class="swatch-opt ${c.color === hex ? 'selected' : ''}" data-color="${hex}" style="background:${hex};" aria-label="Color ${hex}"></button>`).join('')}
          </div>
          <input type="hidden" name="color" value="${esc(c.color)}" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Notes & Preferences</label>
          <textarea class="textarea" name="notes" placeholder="Approval cadence, editing preferences, billing notes...">${esc(c.notes)}</textarea>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="client-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Changes' : 'Add Client'}</button>
    `,
    onMount: panel => {
      const colorInput = panel.querySelector('[name="color"]');
      panel.querySelectorAll('.swatch-opt').forEach(btn => {
        btn.addEventListener('click', () => {
          panel.querySelectorAll('.swatch-opt').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          colorInput.value = btn.dataset.color;
        });
      });

      panel.querySelector('#client-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name') || '').trim();
        if (!name) return;
        const payload = {
          ...(existing ? { id: existing.id } : {}),
          name,
          contact: String(fd.get('contact') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          website: String(fd.get('website') || '').trim(),
          category: String(fd.get('category')),
          status: String(fd.get('status')),
          retainer: Number(fd.get('retainer')) || 0,
          handles: String(fd.get('handles') || '').trim(),
          color: String(fd.get('color') || SWATCH_PALETTE[0]),
          notes: String(fd.get('notes') || '').trim(),
        };
        const saved = store.upsert('clients', payload, isEdit ? `Updated client ${name}` : `Added new client ${name}`);
        closeModal();
        showToast(isEdit ? 'Client updated' : `Added ${name}`, 'success');
        if (onSaved) onSaved(saved);
      });
    },
  });
}

export function openClientDrawer(clientId, ctx, activeTab = 'overview') {
  const client = store.getClient(clientId);
  if (!client) return;
  const currency = store.getCurrency();
  const projects = store.state.projects.filter(p => p.clientId === client.id);
  const invoices = store.state.invoices.filter(i => i.clientId === client.id);
  const assets = store.state.assets.filter(a => a.clientId === client.id);
  const acts = store.state.activity.filter(a => a.clientId === client.id);

  const billed = invoices.filter(i => i.status !== 'Draft').reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
  const paid = invoices.filter(i => i.status === 'Paid').reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
  const outstanding = billed - paid;

  let tabBody = '';
  if (activeTab === 'overview') {
    tabBody = `
      <div class="dash-grid-3 mb-4" style="grid-template-columns:repeat(3,1fr);">
        <div class="card" style="padding:12px;">
          <div class="metric-mini-label">Total Paid</div>
          <div class="metric-mini-val text-success" style="font-size:16px;">${esc(formatMoney(paid, currency))}</div>
        </div>
        <div class="card" style="padding:12px;">
          <div class="metric-mini-label">Outstanding</div>
          <div class="metric-mini-val ${outstanding > 0 ? 'text-warning' : ''}" style="font-size:16px;">${esc(formatMoney(outstanding, currency))}</div>
        </div>
        <div class="card" style="padding:12px;">
          <div class="metric-mini-label">Retainer / mo</div>
          <div class="metric-mini-val" style="font-size:16px;">${esc(formatMoney(client.retainer || 0, currency))}</div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-body flex-col gap-2" style="font-size:13px;">
          <div class="flex justify-between"><span class="text-muted">Contact</span><span>${esc(client.contact || '—')}</span></div>
          <div class="flex justify-between"><span class="text-muted">Email</span><span>${client.email ? `<a class="text-accent" href="mailto:${esc(client.email)}">${esc(client.email)}</a>` : '—'}</span></div>
          <div class="flex justify-between"><span class="text-muted">Phone</span><span>${esc(client.phone || '—')}</span></div>
          <div class="flex justify-between"><span class="text-muted">Website</span><span>${esc(client.website || '—')}</span></div>
          <div class="flex justify-between"><span class="text-muted">Social Handle</span><span>${esc(client.handles || '—')}</span></div>
        </div>
      </div>

      <div class="form-field mb-4">
        <label class="form-label">Client Notes & Preferences</label>
        <textarea class="textarea" id="drawer-client-notes" rows="4">${esc(client.notes || '')}</textarea>
        <div class="flex justify-between items-center mt-1">
          <span class="form-hint">Saved directly to this client record</span>
          <button type="button" class="btn btn-secondary btn-sm" id="save-notes-btn">Save Notes</button>
        </div>
      </div>

      <div class="flex gap-2 flex-wrap">
        <button type="button" class="btn btn-primary btn-sm" id="cd-open-portal">${ICONS.portal}<span>Open Client Portal</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="cd-new-inv">${ICONS.invoices}<span>New Invoice</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="cd-edit">${ICONS.edit}<span>Edit</span></button>
        <button type="button" class="btn btn-danger-soft btn-sm" id="cd-delete">${ICONS.trash}<span>Delete</span></button>
      </div>
    `;
  } else if (activeTab === 'projects') {
    tabBody = projects.length ? `
      <div class="flex-col gap-2">
        ${projects.map(p => {
          const dels = p.deliverables || [];
          const done = dels.filter(d => d.status === 'Approved').length;
          const pct = dels.length ? Math.round((done / dels.length) * 100) : 0;
          return `
            <div class="card" style="padding:14px;">
              <div class="flex justify-between items-center mb-2">
                <strong style="font-size:14px;">${esc(p.name)}</strong>
                ${badge(p.status)}
              </div>
              <div class="text-muted" style="font-size:12px;margin-bottom:8px;">${esc(p.category)} · Due ${esc(formatShortDate(p.dueDate))} · ${done}/${dels.length} deliverables approved</div>
              <div class="progress"><div class="progress-fill ${pct === 100 ? 'success' : ''}" style="width:${pct}%;"></div></div>
            </div>
          `;
        }).join('')}
      </div>
    ` : `<div class="empty-state"><div class="empty-desc">No projects yet for ${esc(client.name)}.</div></div>`;
  } else if (activeTab === 'invoices') {
    tabBody = invoices.length ? `
      <div class="list-stack card">
        ${invoices.map(inv => `
          <div class="list-row">
            <div class="list-row-main">
              <div class="list-row-title mono">${esc(inv.number)}</div>
              <div class="list-row-meta">Due ${esc(formatShortDate(inv.dueDate))}</div>
            </div>
            <strong class="num">${esc(formatMoney(calcInvoiceTotals(inv).total, currency))}</strong>
            ${badge(inv.status)}
          </div>
        `).join('')}
      </div>
    ` : `<div class="empty-state"><div class="empty-desc">No invoices for ${esc(client.name)} yet.</div></div>`;
  } else if (activeTab === 'assets') {
    tabBody = assets.length ? `
      <div class="flex-col gap-2">
        ${assets.map(a => `
          <div class="card" style="padding:13px;">
            <div class="flex justify-between items-center">
              <strong>${esc(a.title)}</strong>
              ${badge(a.type, 'accent')}
            </div>
            ${a.notes ? `<p class="text-muted mt-1" style="font-size:12px;">${esc(a.notes)}</p>` : ''}
            ${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" class="text-accent mt-2" style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:600;">${ICONS.link}<span>Open Link</span></a>` : ''}
          </div>
        `).join('')}
      </div>
    ` : `<div class="empty-state"><div class="empty-desc">No brand assets linked to this client yet.</div></div>`;
  } else if (activeTab === 'activity') {
    tabBody = `
      <form id="cd-log-form" class="flex gap-2 mb-4">
        <input class="input" name="note" placeholder="Log a call, update, or client note..." required />
        <button class="btn btn-primary btn-sm" type="submit">Log</button>
      </form>
      <div class="list-stack card">
        ${acts.length ? acts.map(a => `
          <div class="list-row">
            <span class="list-row-main" style="font-size:13px;">${esc(a.text)}</span>
            <span class="text-muted" style="font-size:11.5px;">${esc(timeAgo(a.ts))}</span>
          </div>
        `).join('') : `<div class="empty-state" style="padding:24px;"><div class="empty-desc">No activity recorded yet.</div></div>`}
      </div>
    `;
  }

  openDrawer({
    headerHTML: `
      <div class="flex items-center gap-3">
        ${avatar(client.name, client.color, 'lg')}
        <div style="min-width:0;">
          <h2 class="modal-title truncate">${esc(client.name)}</h2>
          <div class="flex items-center gap-2 mt-1">${badge(client.status, null, true)} ${badge(client.category, 'neutral')}</div>
        </div>
      </div>
    `,
    bodyHTML: `
      <div class="tabs mb-4">
        ${[
          ['overview', 'Overview'],
          ['projects', `Projects (${projects.length})`],
          ['invoices', `Invoices (${invoices.length})`],
          ['assets', `Assets (${assets.length})`],
          ['activity', 'Activity'],
        ].map(([id, lbl]) => `
          <button type="button" class="tab-btn ${activeTab === id ? 'active' : ''}" data-cd-tab="${id}">${lbl}</button>
        `).join('')}
      </div>
      ${tabBody}
    `,
    onMount: panel => {
      panel.querySelectorAll('[data-cd-tab]').forEach(btn => {
        btn.addEventListener('click', () => openClientDrawer(client.id, ctx, btn.dataset.cdTab));
      });
      panel.querySelector('#save-notes-btn')?.addEventListener('click', () => {
        const val = panel.querySelector('#drawer-client-notes').value.trim();
        store.upsert('clients', { id: client.id, notes: val }, `Updated notes for ${client.name}`);
        showToast('Notes saved', 'success');
      });
      panel.querySelector('#cd-edit')?.addEventListener('click', () => {
        closeDrawer();
        openClientModal(client, () => openClientDrawer(client.id, ctx, 'overview'));
      });
      panel.querySelector('#cd-open-portal')?.addEventListener('click', () => {
        closeDrawer();
        ctx.navigate('portal', { clientId: client.id });
      });
      panel.querySelector('#cd-new-inv')?.addEventListener('click', () => {
        closeDrawer();
        ctx.openQuickInvoice(client.id);
      });
      panel.querySelector('#cd-delete')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: `Delete ${client.name}?`,
          message: 'This removes the client from your CRM directory. Existing invoices and history remain intact.',
          confirmLabel: 'Delete Client',
        });
        if (!ok) return;
        store.remove('clients', client.id, `Removed client ${client.name}`);
        closeDrawer();
        showToast(`Deleted ${client.name}`);
      });
      panel.querySelector('#cd-log-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const text = new FormData(e.target).get('note').toString().trim();
        if (!text) return;
        store.logActivity(text, client.id);
        store.emit('activity');
        openClientDrawer(client.id, ctx, 'activity');
      });
    },
  });
}

export function renderClients(root, ctx) {
  const s = store.state;
  const currency = store.getCurrency();
  const q = searchQ.trim().toLowerCase();

  const filtered = s.clients.filter(c => {
    const matchStatus = statusFilter === 'All' || c.status === statusFilter;
    const matchQ = !q || `${c.name} ${c.contact} ${c.email} ${c.category} ${c.handles}`.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const mrr = s.clients.reduce((a, c) => a + ((c.status === 'Retainer' || c.status === 'Active') ? (Number(c.retainer) || 0) : 0), 0);
  const lifetime = s.invoices.filter(i => i.status === 'Paid').reduce((a, i) => a + calcInvoiceTotals(i).total, 0);

  const clientStats = (clientId) => {
    const activeP = s.projects.filter(p => p.clientId === clientId && p.status !== 'Completed').length;
    const paid = s.invoices.filter(i => i.clientId === clientId && i.status === 'Paid').reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
    return { activeP, paid };
  };

  root.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Clients</div>
        <div class="kpi-value">${s.clients.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Active Retainers</div>
        <div class="kpi-value">${s.clients.filter(c => c.status === 'Retainer').length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Monthly Retainer (MRR)</div>
        <div class="kpi-value">${esc(formatMoney(mrr, currency))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Lifetime Collected</div>
        <div class="kpi-value">${esc(formatMoney(lifetime, currency))}</div>
      </div>
    </div>

    <div class="toolbar">
      <div class="toolbar-left">
        <div class="search-field">
          ${ICONS.search}
          <input id="cli-search" class="input" type="search" placeholder="Search clients, contacts..." value="${esc(searchQ)}" />
        </div>
        <select id="cli-status" class="select select-sm">
          <option value="All" ${statusFilter === 'All' ? 'selected' : ''}>All Statuses</option>
          ${CLIENT_STATUSES.map(st => `<option ${statusFilter === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
      </div>
      <div class="toolbar-right">
        <div class="segmented">
          <button type="button" class="seg-btn ${viewMode === 'grid' ? 'active' : ''}" data-cli-view="grid">${ICONS.grid}<span>Cards</span></button>
          <button type="button" class="seg-btn ${viewMode === 'table' ? 'active' : ''}" data-cli-view="table">${ICONS.list}<span>Table</span></button>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="cli-add-btn">${ICONS.plus}<span>Add Client</span></button>
      </div>
    </div>

    ${!filtered.length ? `
      <div class="card">${emptyState({ icon: 'clients', title: 'No clients found', desc: 'Try clearing your filters or add your first client workspace.', ctaLabel: 'Add Client', ctaId: 'cli-empty-add' })}</div>
    ` : viewMode === 'grid' ? `
      <div class="cards-grid">
        ${filtered.map(c => {
          const st = clientStats(c.id);
          return `
            <article class="client-card" style="--client-color:${esc(c.color)};" data-open-client="${c.id}">
              <div class="client-card-head">
                ${avatar(c.name, c.color)}
                <div class="client-card-info">
                  <div class="client-card-name truncate">${esc(c.name)}</div>
                  <div class="client-card-contact truncate">${esc(c.contact || c.email || 'No contact')}</div>
                </div>
                ${badge(c.status, null, true)}
              </div>
              <div class="client-card-metrics">
                <div>
                  <div class="metric-mini-label">Retainer</div>
                  <div class="metric-mini-val">${c.retainer ? esc(formatMoney(c.retainer, currency, true)) : '—'}</div>
                </div>
                <div>
                  <div class="metric-mini-label">Paid</div>
                  <div class="metric-mini-val">${esc(formatMoney(st.paid, currency, true))}</div>
                </div>
                <div>
                  <div class="metric-mini-label">Projects</div>
                  <div class="metric-mini-val">${st.activeP} active</div>
                </div>
              </div>
              <div class="client-card-foot">
                ${badge(c.category, 'neutral')}
                <span class="text-muted" style="font-size:12px;">${esc(c.handles || c.website || '')}</span>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Category</th>
                <th>Status</th>
                <th>Retainer</th>
                <th>Paid</th>
                <th>Projects</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(c => {
                const st = clientStats(c.id);
                return `
                  <tr class="clickable" data-open-client="${c.id}">
                    <td>
                      <div class="flex items-center gap-3">
                        ${avatar(c.name, c.color, 'sm')}
                        <div>
                          <div style="font-weight:600;">${esc(c.name)}</div>
                          <div class="text-muted" style="font-size:12px;">${esc(c.contact || c.email)}</div>
                        </div>
                      </div>
                    </td>
                    <td>${badge(c.category, 'neutral')}</td>
                    <td>${badge(c.status, null, true)}</td>
                    <td class="num">${c.retainer ? esc(formatMoney(c.retainer, currency)) : '—'}</td>
                    <td class="num">${esc(formatMoney(st.paid, currency))}</td>
                    <td class="num">${st.activeP}</td>
                    <td class="right"><span class="text-accent" style="font-weight:600;font-size:12px;">Open →</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;

  root.querySelector('#cli-search')?.addEventListener('input', e => {
    searchQ = e.target.value;
    renderClients(root, ctx);
    const el = root.querySelector('#cli-search');
    if (el) { el.focus(); el.setSelectionRange(searchQ.length, searchQ.length); }
  });
  root.querySelector('#cli-status')?.addEventListener('change', e => {
    statusFilter = e.target.value;
    renderClients(root, ctx);
  });
  root.querySelectorAll('[data-cli-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.cliView;
      renderClients(root, ctx);
    });
  });
  root.querySelector('#cli-add-btn')?.addEventListener('click', () => openClientModal());
  root.querySelector('#cli-empty-add')?.addEventListener('click', () => openClientModal());
  root.querySelectorAll('[data-open-client]').forEach(el => {
    el.addEventListener('click', () => openClientDrawer(el.dataset.openClient, ctx));
  });
}
