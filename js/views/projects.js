/* ClientOS — Projects & Deliverables with Review Comments */
import { store } from '../store.js';
import {
  esc, formatMoney, formatShortDate, formatRelativeDate, timeAgo,
  isoDateOffset, uid, ICONS,
} from '../utils.js';
import {
  badge, avatar, emptyState, openModal, closeModal,
  openDrawer, closeDrawer, confirmDialog, showToast,
} from '../components.js';

let viewMode = 'list';
let clientFilter = 'All';

const PROJ_STATUSES = ['Planning', 'In Progress', 'In Review', 'Revision', 'Completed'];
const PROJ_CATS = ['Brand Design', 'Video Edit', 'Reels / Shorts', 'SMM Retainer', 'Web Design', 'Photography', 'Consulting'];
const DEL_STATUSES = ['Draft', 'In Review', 'Revision Requested', 'Approved'];

export function openProjectModal(existing = null, defaultClientId = '') {
  const isEdit = !!existing;
  const clients = store.state.clients;
  const p = existing || {
    clientId: defaultClientId || clients[0]?.id || '',
    name: '', category: 'Brand Design', status: 'Planning',
    budget: 2500, dueDate: isoDateOffset(14), description: '',
  };

  openModal({
    title: isEdit ? 'Edit Project' : 'New Project',
    body: `
      <form id="proj-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Project Name *</label>
          <input class="input" name="name" required value="${esc(p.name)}" placeholder="e.g. YouTube Ep 5 Editing Package" />
        </div>
        <div class="form-field">
          <label class="form-label">Client</label>
          <select class="select" name="clientId">
            <option value="">Internal / No client</option>
            ${clients.map(c => `<option value="${c.id}" ${p.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Category</label>
          <select class="select" name="category">
            ${PROJ_CATS.map(cat => `<option ${p.category === cat ? 'selected' : ''}>${cat}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Status</label>
          <select class="select" name="status">
            ${PROJ_STATUSES.map(st => `<option ${p.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Budget (${store.getCurrency()})</label>
          <input class="input" type="number" min="0" step="50" name="budget" value="${esc(p.budget)}" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Target Due Date</label>
          <input class="input" type="date" name="dueDate" value="${esc(p.dueDate)}" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Brief / Scope</label>
          <textarea class="textarea" name="description" placeholder="Key objectives, specs, links to brief...">${esc(p.description)}</textarea>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="proj-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Project' : 'Create Project'}</button>
    `,
    onMount: panel => {
      panel.querySelector('#proj-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name')).trim();
        if (!name) return;
        store.upsert('projects', {
          ...(existing ? { id: existing.id, deliverables: existing.deliverables || [] } : { deliverables: [] }),
          clientId: String(fd.get('clientId')),
          name,
          category: String(fd.get('category')),
          status: String(fd.get('status')),
          budget: Number(fd.get('budget')) || 0,
          dueDate: String(fd.get('dueDate')),
          description: String(fd.get('description') || '').trim(),
        }, isEdit ? `Updated project: ${name}` : `Created project: ${name}`);
        closeModal();
        showToast(isEdit ? 'Project updated' : 'Project created', 'success');
      });
    },
  });
}

export function openProjectDrawer(projectId) {
  const proj = store.getProject(projectId);
  if (!proj) return;
  const client = store.getClient(proj.clientId);
  const dels = proj.deliverables || [];
  const done = dels.filter(d => d.status === 'Approved').length;
  const pct = dels.length ? Math.round((done / dels.length) * 100) : 0;

  openDrawer({
    headerHTML: `
      <div class="flex items-center gap-2 mb-1">
        ${client ? `<span style="font-size:12px;font-weight:700;color:${esc(client.color)};">${esc(client.name)}</span><span class="text-muted">·</span>` : ''}
        ${badge(proj.category, 'neutral')}
        ${badge(proj.status)}
      </div>
      <h2 class="modal-title">${esc(proj.name)}</h2>
    `,
    bodyHTML: `
      <div class="card mb-4" style="padding:14px;">
        <div class="flex justify-between items-center mb-2" style="font-size:12.5px;">
          <span class="text-secondary">Approval Progress</span>
          <strong>${done}/${dels.length} approved (${pct}%)</strong>
        </div>
        <div class="progress"><div class="progress-fill ${pct === 100 ? 'success' : ''}" style="width:${pct}%;"></div></div>
        <div class="flex justify-between mt-3 text-muted" style="font-size:12px;">
          <span>Budget: <strong class="num" style="color:var(--text-primary);">${esc(formatMoney(proj.budget, store.getCurrency()))}</strong></span>
          <span>Due: <strong style="color:var(--text-primary);">${esc(formatShortDate(proj.dueDate))}</strong></span>
        </div>
      </div>

      ${proj.description ? `<p class="text-secondary mb-4" style="font-size:13px;line-height:1.55;">${esc(proj.description)}</p>` : ''}

      <div class="flex gap-2 mb-4 flex-wrap">
        <select class="select select-sm" id="pd-status">
          ${PROJ_STATUSES.map(st => `<option ${proj.status === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-secondary btn-sm" id="pd-edit">${ICONS.edit}<span>Edit</span></button>
        <button type="button" class="btn btn-danger-soft btn-sm" id="pd-delete">${ICONS.trash}<span>Delete</span></button>
      </div>

      <h3 style="font-family:var(--font-display);font-size:14px;font-weight:700;margin-bottom:10px;">Deliverables & Feedback</h3>

      <form id="add-del-form" class="card mb-4" style="padding:12px;">
        <div class="flex gap-2 flex-wrap">
          <input class="input" name="title" placeholder="Add deliverable (e.g. 9:16 Teaser Reel v1)" required style="flex:1;min-width:180px;" />
          <input class="input input-sm" name="format" placeholder="Format (4K / Figma)" style="width:158px;" />
          <button type="submit" class="btn btn-primary btn-sm">${ICONS.plus}<span>Add</span></button>
        </div>
      </form>

      <div class="flex-col gap-3">
        ${dels.length ? dels.map(d => `
          <div class="card" style="padding:14px;">
            <div class="flex justify-between items-center gap-2 flex-wrap">
              <div>
                <div style="font-weight:600;font-size:13.5px;">${esc(d.title)}</div>
                <div class="text-muted" style="font-size:11.5px;">${esc(d.format || 'File')} · ${esc(d.rev || 'Rev 1/3')} ${d.dueDate ? `· Due ${esc(formatShortDate(d.dueDate))}` : ''}</div>
              </div>
              <div class="flex items-center gap-1">
                <select class="select select-sm" data-del-status="${d.id}">
                  ${DEL_STATUSES.map(st => `<option ${d.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
                <button type="button" class="icon-btn icon-btn-sm" data-del-remove="${d.id}" aria-label="Remove deliverable">${ICONS.trash}</button>
              </div>
            </div>

            ${(d.comments || []).length ? `
              <div class="mt-3 pt-2" style="border-top:1px solid var(--border);">
                ${d.comments.map(c => `
                  <div class="comment-item">
                    <div class="comment-bubble">
                      <div class="comment-head">
                        <strong style="color:var(--text-primary);">${esc(c.author)}</strong>
                        <span>${esc(timeAgo(c.ts))}</span>
                      </div>
                      <div style="font-size:12.5px;">
                        ${c.timecode ? `<span class="timecode-tag">${esc(c.timecode)}</span>` : ''}
                        ${esc(c.text)}
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <form class="flex gap-2 mt-3" data-comment-form="${d.id}">
              <input class="input input-sm mono" name="timecode" placeholder="00:42" style="width:68px;" title="Optional video timecode" />
              <input class="input input-sm" name="text" placeholder="Add feedback note or client comment..." required style="flex:1;" />
              <button type="submit" class="btn btn-secondary btn-sm">Post</button>
            </form>
          </div>
        `).join('') : `<div class="empty-state" style="padding:20px;"><div class="empty-desc">Add deliverables above to track versions, revisions & approvals.</div></div>`}
      </div>
    `,
    onMount: panel => {
      panel.querySelector('#pd-status')?.addEventListener('change', e => {
        store.upsert('projects', { id: proj.id, status: e.target.value }, `Updated status of "${proj.name}" to ${e.target.value}`);
        openProjectDrawer(proj.id);
      });
      panel.querySelector('#pd-edit')?.addEventListener('click', () => {
        closeDrawer();
        openProjectModal(proj);
      });
      panel.querySelector('#pd-delete')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Delete project?', message: `Delete "${proj.name}" and all its deliverables?` });
        if (!ok) return;
        store.remove('projects', proj.id, `Deleted project: ${proj.name}`);
        closeDrawer();
        showToast('Project deleted');
      });
      panel.querySelector('#add-del-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title')).trim();
        if (!title) return;
        const next = [...(proj.deliverables || []), {
          id: uid('del'),
          title,
          format: String(fd.get('format') || 'Asset').trim(),
          status: 'Draft',
          rev: 'Rev 1/3',
          dueDate: proj.dueDate,
          comments: [],
        }];
        store.upsert('projects', { id: proj.id, deliverables: next }, `Added deliverable "${title}" to ${proj.name}`);
        openProjectDrawer(proj.id);
      });
      panel.querySelectorAll('[data-del-status]').forEach(sel => {
        sel.addEventListener('change', () => {
          const next = (proj.deliverables || []).map(d => d.id === sel.dataset.delStatus ? { ...d, status: sel.value } : d);
          const changed = next.find(d => d.id === sel.dataset.delStatus);
          store.upsert('projects', { id: proj.id, deliverables: next }, `Set "${changed?.title}" to ${sel.value}`);
          showToast(`Deliverable marked ${sel.value}`, sel.value === 'Approved' ? 'success' : 'default');
          openProjectDrawer(proj.id);
        });
      });
      panel.querySelectorAll('[data-del-remove]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = (proj.deliverables || []).filter(d => d.id !== btn.dataset.delRemove);
          store.upsert('projects', { id: proj.id, deliverables: next });
          openProjectDrawer(proj.id);
        });
      });
      panel.querySelectorAll('[data-comment-form]').forEach(form => {
        form.addEventListener('submit', e => {
          e.preventDefault();
          const delId = form.dataset.commentForm;
          const fd = new FormData(form);
          const text = String(fd.get('text')).trim();
          const timecode = String(fd.get('timecode') || '').trim();
          if (!text) return;
          const next = (proj.deliverables || []).map(d => d.id === delId ? {
            ...d,
            comments: [...(d.comments || []), {
              id: uid('cmt'),
              author: store.state.settings.ownerName || 'You',
              text, timecode,
              ts: Date.now(),
            }],
          } : d);
          store.upsert('projects', { id: proj.id, deliverables: next }, `Commented on deliverable in ${proj.name}`);
          openProjectDrawer(proj.id);
        });
      });
    },
  });
}

export function renderProjects(root) {
  const s = store.state;
  const currency = store.getCurrency();
  const filtered = s.projects.filter(p => clientFilter === 'All' || p.clientId === clientFilter);

  const progressOf = (p) => {
    const dels = p.deliverables || [];
    const done = dels.filter(d => d.status === 'Approved').length;
    return { done, total: dels.length, pct: dels.length ? Math.round((done / dels.length) * 100) : 0 };
  };

  root.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-left">
        <select id="prj-client-filter" class="select select-sm">
          <option value="All">All Clients</option>
          ${s.clients.map(c => `<option value="${c.id}" ${clientFilter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="toolbar-right">
        <div class="segmented">
          <button type="button" class="seg-btn ${viewMode === 'list' ? 'active' : ''}" data-prj-view="list">${ICONS.list}<span>List</span></button>
          <button type="button" class="seg-btn ${viewMode === 'board' ? 'active' : ''}" data-prj-view="board">${ICONS.pipeline}<span>Board</span></button>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="prj-add-btn">${ICONS.plus}<span>New Project</span></button>
      </div>
    </div>

    ${!filtered.length ? `
      <div class="card">${emptyState({ icon: 'projects', title: 'No projects yet', desc: 'Track deliverables, revision rounds, and client feedback in one place.', ctaLabel: 'Create Project', ctaId: 'prj-empty-add' })}</div>
    ` : viewMode === 'list' ? `
      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Client</th>
                <th>Status</th>
                <th>Deliverables</th>
                <th>Budget</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(p => {
                const c = store.getClient(p.clientId);
                const pr = progressOf(p);
                return `
                  <tr class="clickable" data-open-proj="${p.id}">
                    <td>
                      <div style="font-weight:600;">${esc(p.name)}</div>
                      <div class="text-muted" style="font-size:12px;">${esc(p.category)}</div>
                    </td>
                    <td>
                      ${c ? `<div class="flex items-center gap-2">${avatar(c.name, c.color, 'xs')}<span>${esc(c.name)}</span></div>` : '<span class="text-muted">Internal</span>'}
                    </td>
                    <td>${badge(p.status, null, true)}</td>
                    <td style="min-width:150px;">
                      <div class="flex justify-between" style="font-size:11.5px;margin-bottom:4px;">
                        <span>${pr.done}/${pr.total} approved</span>
                        <span class="mono">${pr.pct}%</span>
                      </div>
                      <div class="progress"><div class="progress-fill ${pr.pct === 100 ? 'success' : ''}" style="width:${pr.pct}%;"></div></div>
                    </td>
                    <td class="num">${esc(formatMoney(p.budget, currency))}</td>
                    <td style="white-space:nowrap;">${esc(formatRelativeDate(p.dueDate))}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="kanban-wrap">
        ${PROJ_STATUSES.map(st => {
          const list = filtered.filter(p => p.status === st);
          return `
            <section class="kanban-col">
              <div class="kanban-col-head">
                <div class="kanban-col-title">${esc(st)} <span class="nav-count">${list.length}</span></div>
              </div>
              <div class="kanban-col-body">
                ${list.map(p => {
                  const c = store.getClient(p.clientId);
                  const pr = progressOf(p);
                  return `
                    <article class="kanban-card" data-open-proj="${p.id}" style="cursor:pointer;">
                      <div class="flex items-center justify-between gap-2">
                        ${badge(p.category, 'neutral')}
                        <span class="text-muted" style="font-size:11px;">${esc(formatShortDate(p.dueDate))}</span>
                      </div>
                      <div class="kanban-card-title">${esc(p.name)}</div>
                      ${c ? `<div class="flex items-center gap-2" style="font-size:12px;color:var(--text-secondary);">${avatar(c.name, c.color, 'xs')}${esc(c.name)}</div>` : ''}
                      <div class="progress"><div class="progress-fill ${pr.pct === 100 ? 'success' : ''}" style="width:${pr.pct}%;"></div></div>
                      <div class="kanban-card-meta">
                        <span>${pr.done}/${pr.total} approved</span>
                        <strong class="num">${esc(formatMoney(p.budget, currency, true))}</strong>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>
    `}
  `;

  root.querySelector('#prj-client-filter')?.addEventListener('change', e => {
    clientFilter = e.target.value;
    renderProjects(root);
  });
  root.querySelectorAll('[data-prj-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.prjView;
      renderProjects(root);
    });
  });
  root.querySelector('#prj-add-btn')?.addEventListener('click', () => openProjectModal());
  root.querySelector('#prj-empty-add')?.addEventListener('click', () => openProjectModal());
  root.querySelectorAll('[data-open-proj]').forEach(el => {
    el.addEventListener('click', () => openProjectDrawer(el.dataset.openProj));
  });
}
