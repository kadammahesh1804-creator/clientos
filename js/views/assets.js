/* ClientOS — Brand Assets, Links & Copyable Color Palettes */
import { store } from '../store.js';
import { esc, copyToClipboard, ICONS } from '../utils.js';
import { badge, avatar, emptyState, openModal, closeModal, showToast } from '../components.js';

let clientFilter = 'All';
let typeFilter = 'All';
const ASSET_TYPES = ['Figma', 'Google Drive', 'Frame.io', 'Logo Kit', 'Brand Colors', 'Brand Guide', 'Contract / PDF'];

function openAssetModal(existing = null) {
  const isEdit = !!existing;
  const clients = store.state.clients;
  const a = existing || {
    clientId: clients[0]?.id || '',
    title: '', type: 'Figma', url: '', colors: [], notes: '',
  };

  openModal({
    title: isEdit ? 'Edit Brand Asset' : 'Add Brand Asset / Link',
    body: `
      <form id="asset-form" class="form-grid">
        <div class="form-field span-2">
          <label class="form-label">Asset Title *</label>
          <input class="input" name="title" required value="${esc(a.title)}" placeholder="e.g. Primary Brand Guidelines / Raw Footage Vault" />
        </div>
        <div class="form-field">
          <label class="form-label">Client</label>
          <select class="select" name="clientId">
            ${clients.map(c => `<option value="${c.id}" ${a.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Type</label>
          <select class="select" name="type">
            ${ASSET_TYPES.map(t => `<option ${a.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-field span-2">
          <label class="form-label">URL Link (optional for Color Palettes)</label>
          <input class="input" type="url" name="url" value="${esc(a.url)}" placeholder="https://www.figma.com/file/..." />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Color Hex Codes (comma separated, optional)</label>
          <input class="input mono" name="colors" value="${esc((a.colors || []).join(', '))}" placeholder="#1E3A2F, #74A17A, #E8EDE6" />
        </div>
        <div class="form-field span-2">
          <label class="form-label">Usage Notes</label>
          <textarea class="textarea" name="notes" rows="2" placeholder="Font rules, safe zones, proxy location...">${esc(a.notes)}</textarea>
        </div>
      </form>
    `,
    footer: `
      <button type="button" class="btn btn-secondary btn-sm" data-close-modal="true">Cancel</button>
      <button type="submit" form="asset-form" class="btn btn-primary btn-sm">${isEdit ? 'Save Asset' : 'Add Asset'}</button>
    `,
    onMount: panel => {
      panel.querySelector('#asset-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title')).trim();
        if (!title) return;
        const colors = String(fd.get('colors') || '')
          .split(',')
          .map(x => x.trim())
          .filter(x => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(x));
        store.upsert('assets', {
          ...(existing ? { id: existing.id } : {}),
          clientId: String(fd.get('clientId')),
          title,
          type: String(fd.get('type')),
          url: String(fd.get('url') || '').trim(),
          colors,
          notes: String(fd.get('notes') || '').trim(),
        }, isEdit ? `Updated asset: ${title}` : `Added brand asset: ${title}`);
        closeModal();
        showToast(isEdit ? 'Asset updated' : 'Asset added', 'success');
      });
    },
  });
}

export function renderAssets(root) {
  const s = store.state;
  const filtered = s.assets.filter(a => {
    if (clientFilter !== 'All' && a.clientId !== clientFilter) return false;
    if (typeFilter !== 'All' && a.type !== typeFilter) return false;
    return true;
  });

  root.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-left">
        <select class="select select-sm" id="ast-cli">
          <option value="All">All Clients</option>
          ${s.clients.map(c => `<option value="${c.id}" ${clientFilter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select select-sm" id="ast-type">
          <option value="All">All Types</option>
          ${ASSET_TYPES.map(t => `<option ${typeFilter === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="ast-add-btn">${ICONS.plus}<span>Add Asset</span></button>
    </div>

    ${filtered.length ? `
      <div class="cards-grid">
        ${filtered.map(a => {
          const c = store.getClient(a.clientId);
          return `
            <article class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px;">
              <div class="flex justify-between items-center gap-2">
                ${badge(a.type, a.type === 'Brand Colors' ? 'violet' : a.type === 'Frame.io' ? 'warning' : 'accent')}
                <div class="flex gap-1">
                  <button type="button" class="icon-btn icon-btn-sm" data-edit-ast="${a.id}" aria-label="Edit asset">${ICONS.edit}</button>
                  <button type="button" class="icon-btn icon-btn-sm" data-del-ast="${a.id}" aria-label="Delete asset">${ICONS.trash}</button>
                </div>
              </div>
              <div>
                <div style="font-family:var(--font-display);font-weight:700;font-size:15px;">${esc(a.title)}</div>
                ${c ? `<div class="flex items-center gap-2 mt-1 text-muted" style="font-size:12px;">${avatar(c.name, c.color, 'xs')}<span>${esc(c.name)}</span></div>` : ''}
              </div>
              ${(a.colors || []).length ? `
                <div>
                  <div class="swatch-card-bar">
                    ${a.colors.map(hex => `<button type="button" class="swatch-chip" style="background:${esc(hex)};" data-copy-hex="${esc(hex)}" title="Click to copy ${esc(hex)}"><span>${esc(hex)}</span></button>`).join('')}
                  </div>
                  <div class="text-muted mt-1" style="font-size:11px;">Click any swatch to copy hex code</div>
                </div>
              ` : ''}
              ${a.notes ? `<p class="text-secondary" style="font-size:12.5px;line-height:1.5;">${esc(a.notes)}</p>` : ''}
              ${a.url ? `
                <div class="mt-1" style="margin-top:auto;">
                  <a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm w-full">${ICONS.portal}<span>Open Resource</span></a>
                </div>
              ` : ''}
            </article>
          `;
        }).join('')}
      </div>
    ` : `<div class="card">${emptyState({ icon: 'assets', title: 'No assets found', desc: 'Store Figma files, Frame.io review rooms, Drive vaults, and brand color palettes.', ctaLabel: 'Add Asset', ctaId: 'ast-empty-add' })}</div>`}
  `;

  root.querySelector('#ast-cli')?.addEventListener('change', e => { clientFilter = e.target.value; renderAssets(root); });
  root.querySelector('#ast-type')?.addEventListener('change', e => { typeFilter = e.target.value; renderAssets(root); });
  root.querySelector('#ast-add-btn')?.addEventListener('click', () => openAssetModal());
  root.querySelector('#ast-empty-add')?.addEventListener('click', () => openAssetModal());
  root.querySelectorAll('[data-edit-ast]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = store.state.assets.find(x => x.id === btn.dataset.editAst);
      if (a) openAssetModal(a);
    });
  });
  root.querySelectorAll('[data-del-ast]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.remove('assets', btn.dataset.delAst);
      showToast('Asset deleted');
    });
  });
  root.querySelectorAll('[data-copy-hex]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const hex = btn.dataset.copyHex;
      await copyToClipboard(hex);
      showToast(`Copied ${hex}`, 'success');
    });
  });
}
