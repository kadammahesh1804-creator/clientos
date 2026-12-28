/* ClientOS — Invoices Builder, Preview, Print/PDF Export & CSV Export */
import { store } from '../store.js';
import {
  esc, formatMoney, formatFullDate, formatShortDate, calcInvoiceTotals,
  todayISO, isoDateOffset, exportCSV, ICONS,
} from '../utils.js';
import { badge, avatar, emptyState, openModal, closeModal, confirmDialog, showToast } from '../components.js';

let statusFilter = 'All';

export function openInvoiceModal(existing = null, defaultClientId = '', prefillItems = null, onSaved = null) {
  const isEdit = !!existing;
  const clients = store.state.clients;
  const currency = store.getCurrency();
  const inv = existing || {
    number: store.nextInvoiceNumber(),
    clientId: defaultClientId || clients[0]?.id || '',
    status: 'Draft',
    issueDate: todayISO(),
    dueDate: isoDateOffset(14),
    taxRate: Number(store.state.settings.defaultTaxRate) || 0,
    discountRate: 0,
    notes: store.state.settings.paymentTerms || '',
    items: prefillItems || [{ desc: 'Design / Editing Services', qty: 1, rate: 1500 }],
  };
  let lineItems = (inv.items || []).map(it => ({ ...it }));
  if (!lineItems.length) lineItems = [{ desc: '', qty: 1, rate: 0 }];

  const panel = openModal({
    title: isEdit ? `Edit ${inv.number}` : 'Create Invoice',
    size: 'lg',
    body: `
      <form id="inv-form">
        <div class="form-grid mb-4">
          <div class="form-field">
            <label class="form-label">Invoice Number *</label>
            <input class="input mono" name="number" required value="${esc(inv.number)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Client *</label>
            <select class="select" name="clientId" required>
              ${clients.map(c => `<option value="${c.id}" ${inv.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Issue Date</label>
            <input class="input" type="date" name="issueDate" value="${esc(inv.issueDate)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Due Date</label>
            <input class="input" type="date" name="dueDate" value="${esc(inv.dueDate)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Status</label>
            <select class="select" name="status">
              ${['Draft', 'Sent', 'Paid', 'Overdue'].map(st => `<option ${inv.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-field" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <label class="form-label">Tax %</label>
              <input class="input" type="number" min="0" max="50" step="0.5" name="taxRate" value="${esc(inv.taxRate)}" />
            </div>
            <div>
              <label class="form-label">Discount %</label>
              <input class="input" type="number" min="0" max="90" step="0.5" name="discountRate" value="${esc(inv.discountRate)}" />
            </div>
          </div>
        </div>

        <div class="form-label mb-2">Line Items</div>
        <div id="inv-items-wrap" class="flex-col gap-2 mb-3"></div>
        <button type="button" class="btn btn-secondary btn-sm mb-4" id="inv-add-line">${ICONS.plus}<span>Add Line Item</span></button>

        <div style="display:grid;grid-template-columns:1fr 240px;gap:18px;align-items:start;">
          <div class="form-field">
            <label class="form-label">Payment Notes / Terms</label>
            <textarea class="textarea" name="notes" rows="3">${esc(inv.notes)}</textarea>
          </div>
          <div class="card" style="padding:14px;">
            <div class="flex justify-between mb-1" style="font-size:12.5px;"><span class="text-muted">Subtotal</span><span id="inv-sub" class="num">$0</span></div>
            <div class="flex justify-between mb-1" style="font-size:12.5px;"><span class="text-muted">Discount</span><span id="inv-disc" class="num">$0</span></div>
            <div class="flex justify-between mb-2" style="font-size:12.5px;"><span class="text-muted">Tax</span><span id="inv-tax" class="num">$0</span></div>
            <div class="flex justify-between" style="padding-top:8px;border-top:1px solid var(--border);font-weight:800;font-size:16px;">
              <span>Total</span><span id="inv-total" class="num">$0</span>
            </div>
          </div>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="inv-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Invoice' : 'Save Invoice'}</button>
    `,
  });

  if (!panel) return;
  const wrap = panel.querySelector('#inv-items-wrap');
  const form = panel.querySelector('#inv-form');

  const updateTotals = () => {
    const totals = calcInvoiceTotals({
      items: lineItems,
      taxRate: form.taxRate.value,
      discountRate: form.discountRate.value,
    });
    panel.querySelector('#inv-sub').textContent = formatMoney(totals.subtotal, currency);
    panel.querySelector('#inv-disc').textContent = `-${formatMoney(totals.discount, currency)}`;
    panel.querySelector('#inv-tax').textContent = formatMoney(totals.tax, currency);
    panel.querySelector('#inv-total').textContent = formatMoney(totals.total, currency);
  };

  const renderLines = () => {
    wrap.innerHTML = lineItems.map((it, i) => `
      <div class="flex items-center gap-2">
        <input class="input" data-li-desc="${i}" placeholder="Service description" value="${esc(it.desc)}" required style="flex:1;" />
        <input class="input mono" type="number" min="0" step="0.25" data-li-qty="${i}" value="${esc(it.qty)}" style="width:74px;" title="Qty" />
        <input class="input mono" type="number" min="0" step="1" data-li-rate="${i}" value="${esc(it.rate)}" style="width:110px;" title="Rate" />
        <button type="button" class="icon-btn icon-btn-sm" data-li-rm="${i}" aria-label="Remove line" ${lineItems.length <= 1 ? 'disabled style="opacity:0.35;"' : ''}>${ICONS.trash}</button>
      </div>
    `).join('');

    wrap.querySelectorAll('[data-li-desc]').forEach(el => {
      el.addEventListener('input', () => { lineItems[Number(el.dataset.liDesc)].desc = el.value; });
    });
    wrap.querySelectorAll('[data-li-qty]').forEach(el => {
      el.addEventListener('input', () => { lineItems[Number(el.dataset.liQty)].qty = Number(el.value) || 0; updateTotals(); });
    });
    wrap.querySelectorAll('[data-li-rate]').forEach(el => {
      el.addEventListener('input', () => { lineItems[Number(el.dataset.liRate)].rate = Number(el.value) || 0; updateTotals(); });
    });
    wrap.querySelectorAll('[data-li-rm]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (lineItems.length <= 1) return;
        lineItems.splice(Number(btn.dataset.liRm), 1);
        renderLines();
        updateTotals();
      });
    });
    updateTotals();
  };

  panel.querySelector('#inv-add-line').addEventListener('click', () => {
    lineItems.push({ desc: '', qty: 1, rate: 0 });
    renderLines();
  });
  form.taxRate.addEventListener('input', updateTotals);
  form.discountRate.addEventListener('input', updateTotals);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const payload = {
      ...(existing ? { id: existing.id } : {}),
      number: form.number.value.trim(),
      clientId: form.clientId.value,
      status: form.status.value,
      issueDate: form.issueDate.value,
      dueDate: form.dueDate.value,
      taxRate: Number(form.taxRate.value) || 0,
      discountRate: Number(form.discountRate.value) || 0,
      notes: form.notes.value.trim(),
      items: lineItems.filter(it => it.desc.trim()),
    };
    const saved = store.saveInvoice(payload, !isEdit);
    closeModal();
    showToast(isEdit ? 'Invoice updated' : `Created ${saved.number}`, 'success');
    if (onSaved) onSaved(saved);
  });

  renderLines();
}

export function buildInvoiceSheetHTML(inv) {
  const s = store.state.settings;
  const client = store.getClient(inv.clientId);
  const currency = store.getCurrency();
  const totals = calcInvoiceTotals(inv);

  return `
    <div class="invoice-paper">
      <div class="invoice-paper-head">
        <div>
          <div style="font-family:var(--font-display);font-size:22px;font-weight:800;letter-spacing:-0.02em;">${esc(s.studioName)}</div>
          <div style="color:#52545C;font-size:12.5px;margin-top:4px;line-height:1.5;">
            ${s.address ? `${esc(s.address)}<br/>` : ''}
            ${esc(s.ownerEmail)}${s.phone ? ` · ${esc(s.phone)}` : ''}<br/>
            ${s.website ? `${esc(s.website)}` : ''}${s.taxId ? ` · ${esc(s.taxId)}` : ''}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#6B7280;">Invoice</div>
          <div class="mono" style="font-size:20px;font-weight:700;margin-top:2px;">${esc(inv.number)}</div>
          <div style="margin-top:6px;">
            <span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:${inv.status === 'Paid' ? '#ECFDF5' : inv.status === 'Overdue' ? '#FEF2F2' : '#EDF2FF'};color:${inv.status === 'Paid' ? '#047857' : inv.status === 'Overdue' ? '#B91C1C' : '#2B44AE'};">${esc(inv.status)}</span>
          </div>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:20px;margin-top:22px;">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6B7280;margin-bottom:4px;">Bill To</div>
          <div style="font-weight:700;font-size:14.5px;">${esc(client?.name || 'Client')}</div>
          ${client?.contact ? `<div style="color:#52545C;">Attn: ${esc(client.contact)}</div>` : ''}
          ${client?.email ? `<div style="color:#52545C;">${esc(client.email)}</div>` : ''}
        </div>
        <div style="text-align:right;font-size:13px;">
          <div><span style="color:#6B7280;">Issued:</span> <strong>${esc(formatFullDate(inv.issueDate))}</strong></div>
          <div style="margin-top:4px;"><span style="color:#6B7280;">Due Date:</span> <strong>${esc(formatFullDate(inv.dueDate))}</strong></div>
        </div>
      </div>

      <table class="invoice-paper-table">
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align:right;width:80px;">Qty</th>
            <th style="text-align:right;width:120px;">Rate</th>
            <th style="text-align:right;width:120px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${(inv.items || []).map(it => `
            <tr>
              <td>${esc(it.desc)}</td>
              <td class="mono" style="text-align:right;">${esc(it.qty)}</td>
              <td class="mono" style="text-align:right;">${esc(formatMoney(it.rate, currency))}</td>
              <td class="mono" style="text-align:right;font-weight:600;">${esc(formatMoney((Number(it.qty) || 0) * (Number(it.rate) || 0), currency))}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="invoice-paper-totals">
        <div class="invoice-paper-row"><span style="color:#6B7280;">Subtotal</span><span class="mono">${esc(formatMoney(totals.subtotal, currency))}</span></div>
        ${totals.discount > 0 ? `<div class="invoice-paper-row"><span style="color:#6B7280;">Discount (${inv.discountRate}%)</span><span class="mono">-${esc(formatMoney(totals.discount, currency))}</span></div>` : ''}
        ${totals.tax > 0 ? `<div class="invoice-paper-row"><span style="color:#6B7280;">Tax (${inv.taxRate}%)</span><span class="mono">${esc(formatMoney(totals.tax, currency))}</span></div>` : ''}
        <div class="invoice-paper-grand"><span>Total Due</span><span class="mono">${esc(formatMoney(totals.total, currency))}</span></div>
      </div>

      ${(inv.notes || s.paymentTerms) ? `
        <div style="margin-top:30px;padding-top:16px;border-top:1px solid #E5E7EB;font-size:12px;color:#52545C;line-height:1.6;">
          <div style="font-weight:700;color:#17181C;margin-bottom:3px;">Notes & Payment Details</div>
          ${esc(inv.notes || s.paymentTerms)}
        </div>
      ` : ''}
    </div>
  `;
}

export function previewInvoiceModal(inv) {
  const sheet = buildInvoiceSheetHTML(inv);
  openModal({
    title: `Invoice Preview — ${inv.number}`,
    size: 'lg',
    body: sheet,
    footer: `
      ${inv.status !== 'Paid' ? `<button type="button" class="btn btn-success-soft btn-sm" id="prev-mark-paid" style="margin-right:auto;">${ICONS.check}<span>Mark Paid</span></button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" id="prev-edit">${ICONS.edit}<span>Edit</span></button>
      <button type="button" class="btn btn-primary btn-sm" id="prev-print">${ICONS.printer}<span>Print / Save PDF</span></button>
    `,
    onMount: panel => {
      panel.querySelector('#prev-print')?.addEventListener('click', () => {
        const pr = document.getElementById('print-root');
        pr.innerHTML = sheet;
        window.print();
      });
      panel.querySelector('#prev-edit')?.addEventListener('click', () => {
        closeModal();
        openInvoiceModal(inv);
      });
      panel.querySelector('#prev-mark-paid')?.addEventListener('click', () => {
        const client = store.getClient(inv.clientId);
        store.upsert('invoices', { id: inv.id, status: 'Paid' }, `Invoice ${inv.number}${client ? ` (${client.name})` : ''} marked as Paid`);
        closeModal();
        showToast(`${inv.number} marked as Paid!`, 'success');
      });
    },
  });
}

export function renderInvoices(root) {
  const s = store.state;
  const currency = store.getCurrency();
  const sumBy = (fn) => s.invoices.filter(fn).reduce((a, i) => a + calcInvoiceTotals(i).total, 0);

  const filtered = s.invoices
    .filter(i => statusFilter === 'All' || i.status === statusFilter)
    .slice()
    .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));

  root.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Collected (Paid)</div>
        <div class="kpi-value text-success">${esc(formatMoney(sumBy(i => i.status === 'Paid'), currency))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Awaiting Payment</div>
        <div class="kpi-value text-accent">${esc(formatMoney(sumBy(i => i.status === 'Sent'), currency))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Overdue Balance</div>
        <div class="kpi-value text-danger">${esc(formatMoney(sumBy(i => i.status === 'Overdue'), currency))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Draft Invoices</div>
        <div class="kpi-value">${esc(formatMoney(sumBy(i => i.status === 'Draft'), currency))}</div>
      </div>
    </div>

    <div class="toolbar">
      <div class="segmented">
        ${['All', 'Paid', 'Sent', 'Overdue', 'Draft'].map(st => `
          <button type="button" class="seg-btn ${statusFilter === st ? 'active' : ''}" data-inv-filter="${st}">${st}</button>
        `).join('')}
      </div>
      <div class="toolbar-right">
        <button type="button" class="btn btn-secondary btn-sm" id="inv-csv-btn">${ICONS.download}<span>Export CSV</span></button>
        <button type="button" class="btn btn-primary btn-sm" id="inv-add-btn">${ICONS.plus}<span>New Invoice</span></button>
      </div>
    </div>

    <div class="card">
      ${filtered.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Client</th>
                <th>Issued</th>
                <th>Due</th>
                <th>Status</th>
                <th class="right">Total</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(inv => {
                const c = store.getClient(inv.clientId);
                const total = calcInvoiceTotals(inv).total;
                return `
                  <tr class="clickable" data-prev-inv="${inv.id}">
                    <td class="mono" style="font-weight:600;white-space:nowrap;">${esc(inv.number)}</td>
                    <td>${c ? `<div class="flex items-center gap-2">${avatar(c.name, c.color, 'xs')}<span style="white-space:nowrap;">${esc(c.name)}</span></div>` : '—'}</td>
                    <td style="white-space:nowrap;">${esc(formatShortDate(inv.issueDate))}</td>
                    <td style="white-space:nowrap;" class="${inv.status === 'Overdue' ? 'text-danger' : ''}">${esc(formatShortDate(inv.dueDate))}</td>
                    <td>${badge(inv.status, null, true)}</td>
                    <td class="right mono" style="font-weight:700;white-space:nowrap;">${esc(formatMoney(total, currency))}</td>
                    <td class="right" style="white-space:nowrap;" data-stop-row="true">
                      ${inv.status !== 'Paid' ? `<button type="button" class="btn btn-success-soft btn-sm" data-mark-paid="${inv.id}">Mark Paid</button>` : ''}
                      <button type="button" class="icon-btn icon-btn-sm" data-edit-inv="${inv.id}" title="Edit">${ICONS.edit}</button>
                      <button type="button" class="icon-btn icon-btn-sm" data-del-inv="${inv.id}" title="Delete">${ICONS.trash}</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : emptyState({ icon: 'invoices', title: 'No invoices here', desc: 'Create polished, print-ready invoices in seconds.', ctaLabel: 'Create Invoice', ctaId: 'inv-empty-add' })}
    </div>
  `;

  root.querySelectorAll('[data-inv-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      statusFilter = btn.dataset.invFilter;
      renderInvoices(root);
    });
  });
  root.querySelector('#inv-add-btn')?.addEventListener('click', () => openInvoiceModal());
  root.querySelector('#inv-empty-add')?.addEventListener('click', () => openInvoiceModal());
  root.querySelector('#inv-csv-btn')?.addEventListener('click', () => {
    const rows = store.state.invoices.map(inv => ({
      Number: inv.number,
      Client: store.getClient(inv.clientId)?.name || '',
      Status: inv.status,
      IssueDate: inv.issueDate,
      DueDate: inv.dueDate,
      Currency: currency,
      Total: calcInvoiceTotals(inv).total.toFixed(2),
    }));
    exportCSV(rows, `clientos-invoices-${todayISO()}.csv`);
    showToast('Exported invoices CSV', 'success');
  });

  root.querySelectorAll('[data-prev-inv]').forEach(row => {
    row.addEventListener('click', e => {
      if (e.target.closest('[data-stop-row]')) return;
      const inv = store.state.invoices.find(x => x.id === row.dataset.prevInv);
      if (inv) previewInvoiceModal(inv);
    });
  });
  root.querySelectorAll('[data-mark-paid]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inv = store.state.invoices.find(x => x.id === btn.dataset.markPaid);
      if (!inv) return;
      const c = store.getClient(inv.clientId);
      store.upsert('invoices', { id: inv.id, status: 'Paid' }, `Invoice ${inv.number}${c ? ` (${c.name})` : ''} marked as Paid`);
      showToast(`${inv.number} marked Paid!`, 'success');
    });
  });
  root.querySelectorAll('[data-edit-inv]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inv = store.state.invoices.find(x => x.id === btn.dataset.editInv);
      if (inv) openInvoiceModal(inv);
    });
  });
  root.querySelectorAll('[data-del-inv]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const inv = store.state.invoices.find(x => x.id === btn.dataset.delInv);
      if (!inv) return;
      const ok = await confirmDialog({ title: `Delete ${inv.number}?`, message: 'This invoice will be permanently removed.' });
      if (!ok) return;
      store.remove('invoices', inv.id, `Deleted invoice ${inv.number}`);
      showToast('Invoice deleted');
    });
  });
}
