/* ClientOS — Daily Tasks Manager with Inline Quick Add */
import { store } from '../store.js';
import { esc, daysUntil, formatRelativeDate, todayISO, ICONS } from '../utils.js';
import { badge, emptyState, openModal, closeModal, showToast } from '../components.js';

let statusTab = 'open';
let clientFilter = 'All';
let priorityFilter = 'All';

const PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];
const CATEGORIES = ['Design', 'Video Edit', 'SMM', 'Sales', 'Admin', 'Dev'];

export function openTaskModal(existing = null) {
  const isEdit = !!existing;
  const t = existing || {
    title: '', clientId: '', projectId: '', priority: 'Medium',
    dueDate: todayISO(), category: 'Design', completed: false,
  };
  openModal({
    title: isEdit ? 'Edit Task' : 'New Task',
    body: `
      <form id="task-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Task Title *</label>
          <input class="input" name="title" required value="${esc(t.title)}" placeholder="e.g. Export Reel cuts in 9:16" />
        </div>
        <div class="form-field">
          <label class="form-label">Client</label>
          <select class="select" name="clientId">
            <option value="">No specific client</option>
            ${store.state.clients.map(c => `<option value="${c.id}" ${t.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Project</label>
          <select class="select" name="projectId">
            <option value="">None</option>
            ${store.state.projects.map(p => `<option value="${p.id}" ${t.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Priority</label>
          <select class="select" name="priority">
            ${PRIORITIES.map(pr => `<option ${t.priority === pr ? 'selected' : ''}>${pr}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Due Date</label>
          <input class="input" type="date" name="dueDate" value="${esc(t.dueDate)}" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Category</label>
          <select class="select" name="category">
            ${CATEGORIES.map(c => `<option ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="task-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Task' : 'Add Task'}</button>
    `,
    onMount: panel => {
      panel.querySelector('#task-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title')).trim();
        if (!title) return;
        store.upsert('tasks', {
          ...(existing ? { id: existing.id, completed: existing.completed } : { completed: false }),
          title,
          clientId: String(fd.get('clientId')),
          projectId: String(fd.get('projectId')),
          priority: String(fd.get('priority')),
          dueDate: String(fd.get('dueDate')),
          category: String(fd.get('category')),
        }, isEdit ? `Updated task: ${title}` : `Added task: ${title}`);
        closeModal();
        showToast(isEdit ? 'Task updated' : 'Task added', 'success');
      });
    },
  });
}

export function renderTasks(root) {
  const s = store.state;
  const counts = {
    open: s.tasks.filter(t => !t.completed).length,
    today: s.tasks.filter(t => !t.completed && daysUntil(t.dueDate) === 0).length,
    overdue: s.tasks.filter(t => !t.completed && daysUntil(t.dueDate) < 0).length,
    completed: s.tasks.filter(t => t.completed).length,
  };

  const filtered = s.tasks.filter(t => {
    if (statusTab === 'open' && t.completed) return false;
    if (statusTab === 'today' && (t.completed || daysUntil(t.dueDate) !== 0)) return false;
    if (statusTab === 'overdue' && (t.completed || daysUntil(t.dueDate) >= 0)) return false;
    if (statusTab === 'completed' && !t.completed) return false;
    if (clientFilter !== 'All' && t.clientId !== clientFilter) return false;
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    return true;
  }).sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const pRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || (pRank[a.priority] - pRank[b.priority]);
  });

  root.innerHTML = `
    <form id="quick-task-form" class="quick-add-bar">
      <span style="color:var(--accent);display:grid;place-items:center;">${ICONS.plus}</span>
      <input class="input-bare" name="title" placeholder="Quick add a task and press Enter..." required />
      <select class="select select-sm" name="clientId" aria-label="Client">
        <option value="">Any client</option>
        ${s.clients.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
      </select>
      <select class="select select-sm" name="priority" aria-label="Priority">
        ${PRIORITIES.map(pr => `<option ${pr === 'Medium' ? 'selected' : ''}>${pr}</option>`).join('')}
      </select>
      <input class="input input-sm" type="date" name="dueDate" value="${todayISO()}" style="width:142px;" />
      <button type="submit" class="btn btn-primary btn-sm">Add</button>
    </form>

    <div class="toolbar">
      <div class="tabs" style="border-bottom:none;">
        ${[
          ['open', `Open (${counts.open})`],
          ['today', `Today (${counts.today})`],
          ['overdue', `Overdue (${counts.overdue})`],
          ['completed', `Completed (${counts.completed})`],
          ['all', 'All'],
        ].map(([id, lbl]) => `
          <button type="button" class="tab-btn ${statusTab === id ? 'active' : ''}" data-tsk-tab="${id}">${lbl}</button>
        `).join('')}
      </div>
      <div class="toolbar-right">
        <select class="select select-sm" id="tsk-cli-filter">
          <option value="All">All Clients</option>
          ${s.clients.map(c => `<option value="${c.id}" ${clientFilter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select select-sm" id="tsk-pri-filter">
          <option value="All">All Priorities</option>
          ${PRIORITIES.map(pr => `<option ${priorityFilter === pr ? 'selected' : ''}>${pr}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="card">
      ${filtered.length ? `
        <div class="list-stack">
          ${filtered.map(t => {
            const client = store.getClient(t.clientId);
            const proj = store.getProject(t.projectId);
            const overdue = !t.completed && daysUntil(t.dueDate) < 0;
            return `
              <div class="list-row">
                <button type="button" class="check-btn ${t.completed ? 'checked' : ''}" data-tsk-toggle="${t.id}" aria-label="Toggle task">${ICONS.check}</button>
                <div class="list-row-main">
                  <div class="list-row-title ${t.completed ? 'done-strike' : ''}">${esc(t.title)}</div>
                  <div class="list-row-meta">
                    ${[
                      client ? `<span style="color:${esc(client.color)};font-weight:600;">${esc(client.name)}</span>` : '',
                      proj ? `<span>${esc(proj.name)}</span>` : '',
                      t.category ? `<span>${esc(t.category)}</span>` : '',
                      `<span class="${overdue ? 'text-danger' : ''}">${esc(formatRelativeDate(t.dueDate))}</span>`,
                    ].filter(Boolean).join('<span>·</span>')}
                  </div>
                </div>
                ${badge(t.priority)}
                <button type="button" class="icon-btn icon-btn-sm" data-tsk-edit="${t.id}" aria-label="Edit task">${ICONS.edit}</button>
                <button type="button" class="icon-btn icon-btn-sm" data-tsk-del="${t.id}" aria-label="Delete task">${ICONS.trash}</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : emptyState({ icon: 'tasks', title: 'Nothing in this list', desc: 'Use the quick-add bar above to capture your next action item.' })}
    </div>
  `;

  root.querySelector('#quick-task-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const title = String(fd.get('title')).trim();
    if (!title) return;
    store.upsert('tasks', {
      title,
      clientId: String(fd.get('clientId')),
      projectId: '',
      priority: String(fd.get('priority')),
      dueDate: String(fd.get('dueDate') || todayISO()),
      category: 'Design',
      completed: false,
    }, `Added task: ${title}`);
    showToast('Task added', 'success');
  });

  root.querySelectorAll('[data-tsk-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      statusTab = btn.dataset.tskTab;
      renderTasks(root);
    });
  });
  root.querySelector('#tsk-cli-filter')?.addEventListener('change', e => {
    clientFilter = e.target.value;
    renderTasks(root);
  });
  root.querySelector('#tsk-pri-filter')?.addEventListener('change', e => {
    priorityFilter = e.target.value;
    renderTasks(root);
  });
  root.querySelectorAll('[data-tsk-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const task = store.state.tasks.find(x => x.id === btn.dataset.tskToggle);
      if (!task) return;
      task.completed = !task.completed;
      store.logActivity(`${task.completed ? 'Completed' : 'Reopened'} task: ${task.title}`, task.clientId);
      store.emit('tasks');
    });
  });
  root.querySelectorAll('[data-tsk-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const task = store.state.tasks.find(x => x.id === btn.dataset.tskEdit);
      if (task) openTaskModal(task);
    });
  });
  root.querySelectorAll('[data-tsk-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.remove('tasks', btn.dataset.tskDel);
      showToast('Task deleted');
    });
  });
}
