/* ClientOS — Interactive Client Portal Preview (Approvals sync directly back to workspace) */
import { store } from '../store.js';
import {
  esc, formatMoney, formatShortDate, calcInvoiceTotals,
  uid, copyToClipboard, ICONS,
} from '../utils.js';
import { badge, emptyState, openModal, closeModal, showToast } from '../components.js';
import { previewInvoiceModal } from './invoices.js';

let selectedClientId = '';

export function renderPortal(root, ctx, params = {}) {
  const s = store.state;
  if (params.clientId) selectedClientId = params.clientId;
  if (!selectedClientId || !store.getClient(selectedClientId)) {
    selectedClientId = s.clients[0]?.id || '';
  }

  const client = store.getClient(selectedClientId);
  if (!client) {
    root.innerHTML = `<div class="card">${emptyState({ icon: 'portal', title: 'No client portals yet', desc: 'Add a client first to preview their branded ClientOS portal.' })}</div>`;
    return;
  }

  const currency = store.getCurrency();
  const projects = s.projects.filter(p => p.clientId === client.id);
  const content = s.content.filter(c => c.clientId === client.id).sort((a, b) => a.date.localeCompare(b.date));
  const invoices = s.invoices.filter(i => i.clientId === client.id && i.status !== 'Draft');
  const assets = s.assets.filter(a => a.clientId === client.id);

  root.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-left">
        <span class="badge badge-accent">Live Portal Preview</span>
        <select class="select select-sm" id="portal-client-sel" aria-label="Choose client portal">
          ${s.clients.map(c => `<option value="${c.id}" ${c.id === client.id ? 'selected' : ''}>Viewing as: ${esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="toolbar-right">
        <button type="button" class="btn btn-secondary btn-sm" id="portal-copy-link">${ICONS.copy}<span>Copy Share Link</span></button>
      </div>
    </div>

    <div class="portal-banner" style="--portal-accent:${esc(client.color || '#3B5BDB')};">
      <div>
        <div style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.08em;opacity:0.8;font-weight:700;margin-bottom:4px;">${esc(s.settings.studioName)} × ${esc(client.name)}</div>
        <h2>Welcome back, ${esc((client.contact || client.name).split(' ')[0])}</h2>
        <p>Review deliverables, approve upcoming posts, grab brand links, and view invoices in one calm place.</p>
      </div>
      <div class="flex gap-3">
        <div style="background:rgba(255,255,255,0.14);padding:12px 16px;border-radius:12px;text-align:center;">
          <div style="font-size:20px;font-weight:800;font-family:var(--font-display);">${projects.length}</div>
          <div style="font-size:11px;opacity:0.85;">Active Projects</div>
        </div>
        <div style="background:rgba(255,255,255,0.14);padding:12px 16px;border-radius:12px;text-align:center;">
          <div style="font-size:20px;font-weight:800;font-family:var(--font-display);">${invoices.filter(i => i.status !== 'Paid').length}</div>
          <div style="font-size:11px;opacity:0.85;">Open Invoices</div>
        </div>
      </div>
    </div>

    <div class="dash-grid">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Deliverables for Review</div>
            <div class="card-subtitle">Approvals & revision notes sync immediately to ${esc(s.settings.studioName)}</div>
          </div>
        </div>
        <div class="list-stack">
          ${projects.flatMap(p => (p.deliverables || []).map(d => ({ p, d }))).length ? projects.flatMap(p => (p.deliverables || []).map(d => ({ p, d }))).map(({ p, d }) => `
            <div class="list-row" style="flex-wrap:wrap;gap:10px;">
              <div class="list-row-main" style="min-width:200px;">
                <div class="list-row-title">${esc(d.title)}</div>
                <div class="list-row-meta">
                  <span>${esc(p.name)}</span><span>·</span><span>${esc(d.format || 'File')}</span><span>·</span><span>${esc(d.rev || 'Rev 1')}</span>
                </div>
              </div>
              <div class="flex items-center gap-2">
                ${badge(d.status, null, true)}
                ${d.status !== 'Approved' ? `
                  <button type="button" class="btn btn-success-soft btn-sm" data-p-approve="${p.id}|${d.id}">${ICONS.check}<span>Approve</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" data-p-revise="${p.id}|${d.id}">Request Edit</button>
                ` : ''}
              </div>
            </div>
          `).join('') : `<div class="empty-state" style="padding:26px;"><div class="empty-desc">No deliverables posted yet.</div></div>`}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div class="card-title">Invoices</div>
        </div>
        <div class="list-stack">
          ${invoices.length ? invoices.map(inv => `
            <div class="list-row clickable" data-p-inv="${inv.id}">
              <div class="list-row-main">
                <div class="list-row-title mono">${esc(inv.number)}</div>
                <div class="list-row-meta">Due ${esc(formatShortDate(inv.dueDate))}</div>
              </div>
              <strong class="num">${esc(formatMoney(calcInvoiceTotals(inv).total, currency))}</strong>
              ${badge(inv.status)}
            </div>
          `).join('') : `<div class="empty-state" style="padding:24px;"><div class="empty-desc">No open invoices.</div></div>`}
        </div>
      </section>
    </div>

    <div class="dash-grid-equal">
      <section class="card">
        <div class="card-header"><div class="card-title">Upcoming Content Drops</div></div>
        <div class="list-stack">
          ${content.length ? content.slice(0, 6).map(post => `
            <div class="list-row">
              <div class="list-row-main">
                <div class="list-row-title">${esc(post.title)}</div>
                <div class="list-row-meta">${esc(post.platform)} · ${esc(post.format)} · ${esc(formatShortDate(post.date))}</div>
              </div>
              ${badge(post.status)}
            </div>
          `).join('') : `<div class="empty-state" style="padding:24px;"><div class="empty-desc">No content posts scheduled for this client.</div></div>`}
        </div>
      </section>

      <section class="card">
        <div class="card-header"><div class="card-title">Shared Brand Links</div></div>
        <div class="list-stack">
          ${assets.length ? assets.map(a => `
            <div class="list-row">
              <div class="list-row-main">
                <div class="list-row-title">${esc(a.title)}</div>
                <div class="list-row-meta">${esc(a.type)}${a.notes ? ` · ${esc(a.notes)}` : ''}</div>
              </div>
              ${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Open</a>` : ''}
            </div>
          `).join('') : `<div class="empty-state" style="padding:24px;"><div class="empty-desc">No shared brand assets yet.</div></div>`}
        </div>
      </section>
    </div>
  `;

  root.querySelector('#portal-client-sel')?.addEventListener('change', e => {
    selectedClientId = e.target.value;
    renderPortal(root, ctx);
  });
  root.querySelector('#portal-copy-link')?.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#portal?client=${encodeURIComponent(client.id)}`;
    await copyToClipboard(shareUrl);
    showToast('Portal preview link copied!', 'success');
  });
  root.querySelectorAll('[data-p-inv]').forEach(el => {
    el.addEventListener('click', () => {
      const inv = store.state.invoices.find(x => x.id === el.dataset.pInv);
      if (inv) previewInvoiceModal(inv);
    });
  });
  root.querySelectorAll('[data-p-approve]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [projId, delId] = btn.dataset.pApprove.split('|');
      const proj = store.getProject(projId);
      const del = proj?.deliverables?.find(d => d.id === delId);
      if (!del) return;
      del.status = 'Approved';
      del.comments = [...(del.comments || []), { id: uid('cmt'), author: client.contact || client.name, text: 'Approved via Client Portal.', ts: Date.now() }];
      store.logActivity(`${client.contact || client.name} approved "${del.title}" via Client Portal`, client.id);
      store.emit('projects');
      showToast(`Approved "${del.title}"`, 'success');
    });
  });
  root.querySelectorAll('[data-p-revise]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [projId, delId] = btn.dataset.pRevise.split('|');
      const proj = store.getProject(projId);
      const del = proj?.deliverables?.find(d => d.id === delId);
      if (!del) return;
      openModal({
        title: `Request Edit — ${del.title}`,
        size: 'sm',
        body: `
          <form id="portal-rev-form" class="flex-col gap-3">
            <div class="form-field">
              <label class="form-label">Timestamp (optional, for video)</label>
              <input class="input mono" name="timecode" placeholder="00:42" />
            </div>
            <div class="form-field">
              <label class="form-label">Feedback Note *</label>
              <textarea class="textarea" name="note" required placeholder="Tell the team what you'd like adjusted..."></textarea>
            </div>
          </form>
        `,
        footer: `
          <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
          <button type="submit" form="portal-rev-form" class="btn btn-primary btn-sm">Send Feedback</button>
        `,
        onMount: panel => {
          panel.querySelector('#portal-rev-form').addEventListener('submit', e => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const note = String(fd.get('note')).trim();
            const timecode = String(fd.get('timecode') || '').trim();
            del.status = 'Revision Requested';
            del.comments = [...(del.comments || []), { id: uid('cmt'), author: client.contact || client.name, text: note, timecode, ts: Date.now() }];
            store.logActivity(`${client.contact || client.name} requested revision on "${del.title}"${timecode ? ` (${timecode})` : ''}`, client.id);
            store.emit('projects');
            closeModal();
            showToast('Revision feedback sent!', 'success');
          });
        },
      });
    });
  });
}
