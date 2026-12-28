/* ClientOS — Sales CRM Pipeline Kanban Board (Drag & Drop + Convert to Client) */
import { store } from '../store.js';
import {
  esc, formatMoney, formatRelativeDate, isoDateOffset, SWATCH_PALETTE, ICONS,
} from '../utils.js';
import { badge, openModal, closeModal, confirmDialog, showToast } from '../components.js';

const STAGES = ['New Inquiry', 'Discovery Call', 'Proposal Sent', 'Negotiation', 'Won'];
const SERVICES = ['Brand Design', 'Video Editing', 'SMM Retainer', 'Web Design', 'Consulting'];

export function openDealModal(existing = null, defaultStage = 'New Inquiry') {
  const isEdit = !!existing;
  const d = existing || {
    title: '', company: '', contact: '', email: '',
    value: 3000, stage: defaultStage, service: 'Brand Design',
    probability: 40, followUp: isoDateOffset(2), notes: '',
  };

  openModal({
    title: isEdit ? 'Edit Deal' : 'New Pipeline Deal',
    body: `
      <form id="deal-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Deal Title *</label>
          <input class="input" name="title" required value="${esc(d.title)}" placeholder="e.g. Monthly Reels Editing Retainer" />
        </div>
        <div class="form-field">
          <label class="form-label">Company / Prospect *</label>
          <input class="input" name="company" required value="${esc(d.company)}" placeholder="ScaleUp Media" />
        </div>
        <div class="form-field">
          <label class="form-label">Contact Name</label>
          <input class="input" name="contact" value="${esc(d.contact)}" placeholder="Nadia Gomez" />
        </div>
        <div class="form-field">
          <label class="form-label">Email</label>
          <input class="input" type="email" name="email" value="${esc(d.email)}" placeholder="nadia@company.com" />
        </div>
        <div class="form-field">
          <label class="form-label">Deal Value (${store.getCurrency()})</label>
          <input class="input" type="number" min="0" step="50" name="value" value="${esc(d.value)}" />
        </div>
        <div class="form-field">
          <label class="form-label">Stage</label>
          <select class="select" name="stage">
            ${STAGES.map(st => `<option ${d.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Service</label>
          <select class="select" name="service">
            ${SERVICES.map(s => `<option ${d.service === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Win Probability (%)</label>
          <input class="input" type="number" min="0" max="100" name="probability" value="${esc(d.probability)}" />
        </div>
        <div class="form-field">
          <label class="form-label">Next Follow-Up</label>
          <input class="input" type="date" name="followUp" value="${esc(d.followUp)}" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Notes</label>
          <textarea class="textarea" name="notes" placeholder="Scope, decision timeline, budget notes...">${esc(d.notes)}</textarea>
        </div>
      </form>
    `,
    footer: `
      ${isEdit ? `<button type="button" class="btn btn-danger-soft btn-sm" id="deal-del-btn" style="margin-right:auto;">${ICONS.trash}<span>Delete</span></button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="deal-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Deal' : 'Add Deal'}</button>
    `,
    onMount: panel => {
      panel.querySelector('#deal-del-btn')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Delete deal?', message: `Remove "${d.title}" from your pipeline?` });
        if (!ok) return;
        store.remove('deals', d.id, `Removed deal: ${d.title}`);
        closeModal();
        showToast('Deal deleted');
      });

      panel.querySelector('#deal-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title')).trim();
        const company = String(fd.get('company')).trim();
        if (!title || !company) return;
        store.upsert('deals', {
          ...(existing ? { id: existing.id } : {}),
          title, company,
          contact: String(fd.get('contact') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          value: Number(fd.get('value')) || 0,
          stage: String(fd.get('stage')),
          service: String(fd.get('service')),
          probability: Math.min(100, Math.max(0, Number(fd.get('probability')) || 0)),
          followUp: String(fd.get('followUp') || ''),
          notes: String(fd.get('notes') || '').trim(),
        }, isEdit ? `Updated deal: ${title}` : `New pipeline deal: ${company} — ${title}`);
        closeModal();
        showToast(isEdit ? 'Deal updated' : 'Deal added to pipeline', 'success');
      });
    },
  });
}

function convertDealToClient(deal) {
  const color = SWATCH_PALETTE[Math.floor(Math.random() * SWATCH_PALETTE.length)];
  const newClient = store.upsert('clients', {
    name: deal.company,
    contact: deal.contact || '',
    email: deal.email || '',
    phone: '',
    website: '',
    category: deal.service || 'Consulting',
    status: 'Onboarding',
    retainer: deal.service === 'SMM Retainer' ? Number(deal.value) || 0 : 0,
    color,
    handles: '',
    notes: `Converted from won deal: ${deal.title}. ${deal.notes || ''}`.trim(),
  }, `Converted won deal "${deal.company}" into an active client`);

  store.upsert('projects', {
    clientId: newClient.id,
    name: deal.title,
    category: deal.service || 'Brand Design',
    status: 'Planning',
    budget: Number(deal.value) || 0,
    dueDate: isoDateOffset(21),
    description: deal.notes || 'Kickoff project created from pipeline.',
    deliverables: [],
  });

  store.remove('deals', deal.id);
  showToast(`${deal.company} converted to Client + Kickoff Project!`, 'success');
}

export function renderPipeline(root) {
  const s = store.state;
  const currency = store.getCurrency();

  const totalPipeline = s.deals.reduce((a, d) => a + (Number(d.value) || 0), 0);
  const weighted = s.deals.reduce((a, d) => a + ((Number(d.value) || 0) * ((Number(d.probability) || 0) / 100)), 0);
  const wonSum = s.deals.filter(d => d.stage === 'Won').reduce((a, d) => a + (Number(d.value) || 0), 0);

  root.innerHTML = `
    <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
      <div class="kpi-card">
        <div class="kpi-label">Total Pipeline Value</div>
        <div class="kpi-value">${esc(formatMoney(totalPipeline, currency))}</div>
        <div class="kpi-bottom"><span>${s.deals.length} active deals</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Weighted Forecast</div>
        <div class="kpi-value text-accent">${esc(formatMoney(weighted, currency))}</div>
        <div class="kpi-bottom"><span>Adjusted by win probability</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Ready to Onboard (Won)</div>
        <div class="kpi-value text-success">${esc(formatMoney(wonSum, currency))}</div>
        <div class="kpi-bottom"><span>Convert won deals in 1 click</span></div>
      </div>
    </div>

    <div class="toolbar">
      <div class="toolbar-left">
        <span class="text-muted" style="font-size:12.5px;">Drag and drop cards between stages, or use the stage selector on each card.</span>
      </div>
      <div class="toolbar-right">
        <button type="button" class="btn btn-primary btn-sm" id="add-deal-btn">${ICONS.plus}<span>New Deal</span></button>
      </div>
    </div>

    <div class="kanban-wrap">
      ${STAGES.map(stage => {
        const list = s.deals.filter(d => d.stage === stage);
        const sum = list.reduce((a, d) => a + (Number(d.value) || 0), 0);
        return `
          <section class="kanban-col" data-stage="${esc(stage)}">
            <div class="kanban-col-head">
              <div class="kanban-col-title">
                <span>${esc(stage)}</span>
                <span class="nav-count">${list.length}</span>
              </div>
              <span class="kanban-col-sum">${esc(formatMoney(sum, currency, true))}</span>
            </div>
            <div class="kanban-col-body">
              ${list.map(d => `
                <article class="kanban-card" draggable="true" data-deal-id="${d.id}">
                  <div class="flex justify-between items-center gap-2">
                    ${badge(d.service, d.service.includes('Video') ? 'violet' : d.service.includes('SMM') ? 'sky' : 'neutral')}
                    <span class="text-muted mono" style="font-size:11px;">${d.probability}%</span>
                  </div>
                  <div class="kanban-card-title" data-edit-deal="${d.id}" style="cursor:pointer;">${esc(d.title)}</div>
                  <div class="text-muted" style="font-size:12px;">${esc(d.company)}${d.contact ? ` · ${esc(d.contact)}` : ''}</div>
                  <div class="kanban-card-val">${esc(formatMoney(d.value, currency))}</div>
                  <div class="kanban-card-meta">
                    <span>${d.followUp ? `Follow-up: ${esc(formatRelativeDate(d.followUp))}` : 'No follow-up'}</span>
                    <button type="button" class="icon-btn icon-btn-sm" data-edit-deal="${d.id}" aria-label="Edit deal">${ICONS.edit}</button>
                  </div>
                  ${stage === 'Won' ? `
                    <button type="button" class="btn btn-success-soft btn-sm w-full" data-convert-deal="${d.id}">
                      ${ICONS.sparkles}<span>Convert to Client</span>
                    </button>
                  ` : `
                    <select class="select select-sm w-full" data-move-deal="${d.id}" aria-label="Move stage">
                      ${STAGES.map(st => `<option value="${st}" ${d.stage === st ? 'selected' : ''}>Stage: ${st}</option>`).join('')}
                    </select>
                  `}
                </article>
              `).join('')}
              <button type="button" class="btn btn-ghost btn-sm w-full" style="justify-content:flex-start;color:var(--text-muted);" data-add-stage="${esc(stage)}">
                ${ICONS.plus}<span>Add deal</span>
              </button>
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;

  root.querySelector('#add-deal-btn')?.addEventListener('click', () => openDealModal());
  root.querySelectorAll('[data-add-stage]').forEach(btn => {
    btn.addEventListener('click', () => openDealModal(null, btn.dataset.addStage));
  });
  root.querySelectorAll('[data-edit-deal]').forEach(el => {
    el.addEventListener('click', () => {
      const deal = store.state.deals.find(x => x.id === el.dataset.editDeal);
      if (deal) openDealModal(deal);
    });
  });
  root.querySelectorAll('[data-convert-deal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const deal = store.state.deals.find(x => x.id === btn.dataset.convertDeal);
      if (deal) convertDealToClient(deal);
    });
  });
  root.querySelectorAll('[data-move-deal]').forEach(sel => {
    sel.addEventListener('change', () => {
      const deal = store.state.deals.find(x => x.id === sel.dataset.moveDeal);
      if (!deal) return;
      const newStage = sel.value;
      const probMap = { 'New Inquiry': 20, 'Discovery Call': 40, 'Proposal Sent': 65, 'Negotiation': 85, 'Won': 100 };
      store.upsert('deals', { id: deal.id, stage: newStage, probability: probMap[newStage] ?? deal.probability }, `Moved "${deal.title}" to ${newStage}`);
      showToast(`Moved to ${newStage}`);
    });
  });

  // HTML5 Drag & Drop
  let dragId = null;
  root.querySelectorAll('.kanban-card[draggable="true"]').forEach(card => {
    card.addEventListener('dragstart', () => {
      dragId = card.dataset.dealId;
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  root.querySelectorAll('.kanban-col').forEach(col => {
    col.addEventListener('dragover', e => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('drag-over');
      if (!dragId) return;
      const newStage = col.dataset.stage;
      const deal = store.state.deals.find(x => x.id === dragId);
      if (deal && deal.stage !== newStage) {
        const probMap = { 'New Inquiry': 20, 'Discovery Call': 40, 'Proposal Sent': 65, 'Negotiation': 85, 'Won': 100 };
        store.upsert('deals', { id: deal.id, stage: newStage, probability: probMap[newStage] ?? deal.probability }, `Moved "${deal.title}" to ${newStage}`);
        showToast(`Moved to ${newStage}`, 'success');
      }
      dragId = null;
    });
  });
}
