/* ClientOS — Workspace Settings, Niche Presets, Theme & Data Backup/Restore */
import { store } from '../store.js';
import {
  esc, CURRENCIES, NICHE_PRESETS, downloadFile, todayISO, ICONS,
} from '../utils.js';
import { confirmDialog, showToast } from '../components.js';

export function renderSettings(root) {
  const s = store.state.settings;

  root.innerHTML = `
    <div class="dash-grid">
      <div class="flex-col gap-4">
        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Business Profile</div>
              <div class="card-subtitle">Displayed in your workspace header and on printed PDF invoices</div>
            </div>
          </div>
          <div class="card-body">
            <form id="settings-form" class="form-grid">
              <div class="form-field">
                <label class="form-label">Studio / Business Name</label>
                <input class="input" name="studioName" value="${esc(s.studioName)}" required />
              </div>
              <div class="form-field">
                <label class="form-label">Your Name</label>
                <input class="input" name="ownerName" value="${esc(s.ownerName)}" required />
              </div>
              <div class="form-field">
                <label class="form-label">Email</label>
                <input class="input" type="email" name="ownerEmail" value="${esc(s.ownerEmail)}" />
              </div>
              <div class="form-field">
                <label class="form-label">Phone</label>
                <input class="input" name="phone" value="${esc(s.phone)}" />
              </div>
              <div class="form-field span-2">
                <label class="form-label">Business Address</label>
                <input class="input" name="address" value="${esc(s.address)}" />
              </div>
              <div class="form-field">
                <label class="form-label">Website</label>
                <input class="input" name="website" value="${esc(s.website)}" />
              </div>
              <div class="form-field">
                <label class="form-label">Tax ID / GST / EIN</label>
                <input class="input" name="taxId" value="${esc(s.taxId)}" />
              </div>
              <div class="form-field">
                <label class="form-label">Default Currency</label>
                <select class="select" name="currency">
                  ${Object.entries(CURRENCIES).map(([code, meta]) => `<option value="${code}" ${s.currency === code ? 'selected' : ''}>${esc(meta.label)}</option>`).join('')}
                </select>
              </div>
              <div class="form-field" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div>
                  <label class="form-label">Invoice Prefix</label>
                  <input class="input mono" name="invoicePrefix" value="${esc(s.invoicePrefix)}" />
                </div>
                <div>
                  <label class="form-label">Default Tax %</label>
                  <input class="input mono" type="number" min="0" max="50" step="0.5" name="defaultTaxRate" value="${esc(s.defaultTaxRate)}" />
                </div>
              </div>
              <div class="form-field span-2">
                <label class="form-label">Default Payment Terms (shown on invoices)</label>
                <textarea class="textarea" name="paymentTerms" rows="2">${esc(s.paymentTerms)}</textarea>
              </div>
              <div class="form-field span-2 flex" style="flex-direction:row;justify-content:flex-end;">
                <button type="submit" class="btn btn-primary btn-sm">Save Business Settings</button>
              </div>
            </form>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Workspace Role Preset</div>
              <div class="card-subtitle">Tailors ClientOS labels to how you run your business</div>
            </div>
          </div>
          <div class="card-body">
            <div class="flex-col gap-2">
              ${Object.entries(NICHE_PRESETS).map(([key, meta]) => `
                <button type="button" class="list-row card clickable" data-niche="${key}" style="border-radius:10px;border:1px solid ${s.niche === key ? 'var(--accent)' : 'var(--border)'};background:${s.niche === key ? 'var(--accent-soft)' : 'var(--bg-surface)'};text-align:left;padding:12px 14px;">
                  <div class="list-row-main">
                    <div class="list-row-title" style="color:${s.niche === key ? 'var(--accent-text)' : 'var(--text-primary)'};">${esc(meta.label)}</div>
                    <div class="list-row-meta">${esc(meta.desc)}</div>
                  </div>
                  ${s.niche === key ? `<span style="color:var(--accent);">${ICONS.check}</span>` : ''}
                </button>
              `).join('')}
            </div>
          </div>
        </section>
      </div>

      <div class="flex-col gap-4">
        <section class="card">
          <div class="card-header">
            <div class="card-title">Appearance</div>
          </div>
          <div class="card-body flex justify-between items-center">
            <div>
              <div style="font-weight:600;">Color Theme</div>
              <div class="text-muted" style="font-size:12px;">Currently using ${s.theme === 'dark' ? 'Dark' : 'Light'} mode</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="set-theme-btn">
              ${s.theme === 'dark' ? ICONS.sun : ICONS.moon}
              <span>Switch to ${s.theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Backup & Local Data</div>
              <div class="card-subtitle">All data is stored privately in your browser's localStorage</div>
            </div>
          </div>
          <div class="card-body flex-col gap-3">
            <div class="flex gap-2 flex-wrap">
              <button type="button" class="btn btn-secondary btn-sm" id="set-export-btn">${ICONS.download}<span>Export JSON Backup</span></button>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                ${ICONS.upload}<span>Import Backup</span>
                <input type="file" accept="application/json" id="set-import-input" class="sr-only" />
              </label>
            </div>
            <div style="height:1px;background:var(--border);"></div>
            <div class="flex gap-2 flex-wrap">
              <button type="button" class="btn btn-secondary btn-sm" id="set-reset-demo">Reset to Demo Data</button>
              <button type="button" class="btn btn-danger-soft btn-sm" id="set-start-blank">Clear & Start Blank</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  root.querySelector('#settings-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateSettings({
      studioName: String(fd.get('studioName')).trim() || 'My Studio',
      ownerName: String(fd.get('ownerName')).trim() || 'Owner',
      ownerEmail: String(fd.get('ownerEmail')).trim(),
      phone: String(fd.get('phone')).trim(),
      address: String(fd.get('address')).trim(),
      website: String(fd.get('website')).trim(),
      taxId: String(fd.get('taxId')).trim(),
      currency: String(fd.get('currency')),
      invoicePrefix: String(fd.get('invoicePrefix')).trim() || 'INV',
      defaultTaxRate: Number(fd.get('defaultTaxRate')) || 0,
      paymentTerms: String(fd.get('paymentTerms')).trim(),
    });
    showToast('Settings saved', 'success');
  });

  root.querySelectorAll('[data-niche]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.updateSettings({ niche: btn.dataset.niche });
      showToast(`Switched preset to ${NICHE_PRESETS[btn.dataset.niche].label}`, 'success');
    });
  });

  root.querySelector('#set-theme-btn')?.addEventListener('click', () => {
    store.toggleTheme();
  });

  root.querySelector('#set-export-btn')?.addEventListener('click', () => {
    downloadFile(store.exportJSON(), `clientos-backup-${todayISO()}.json`, 'application/json');
    showToast('Backup JSON downloaded', 'success');
  });

  root.querySelector('#set-import-input')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      showToast('Workspace restored from backup!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not import file', 'danger');
    }
    e.target.value = '';
  });

  root.querySelector('#set-reset-demo')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Reset to demo data?',
      message: 'This replaces your current workspace with the sample ClientOS studio dataset.',
      confirmLabel: 'Reset Workspace',
      danger: false,
    });
    if (!ok) return;
    store.resetToDemo();
    showToast('Workspace reset to demo data', 'success');
  });

  root.querySelector('#set-start-blank')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Start with a blank workspace?',
      message: 'All clients, projects, tasks, content posts, and invoices will be cleared from this browser.',
      confirmLabel: 'Clear Everything',
    });
    if (!ok) return;
    store.startBlank();
    showToast('Workspace cleared');
  });
}
