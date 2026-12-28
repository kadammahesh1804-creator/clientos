/* ClientOS — Reactive localStorage State Store */
import { createSeedState, createEmptyState } from './data.js';
import { uid, todayISO } from './utils.js';

const STORAGE_KEY = 'clientos_state_v1';

class Store {
  constructor() {
    this.listeners = new Set();
    this.state = this._load();
    this._applyTheme();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.settings && Array.isArray(parsed.clients)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('ClientOS: failed to read localStorage, loading seed state.', err);
    }
    const seed = createSeedState();
    this._persist(seed);
    return seed;
  }

  _persist(data = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn('ClientOS: failed to persist state.', err);
    }
  }

  _applyTheme() {
    const theme = this.state.settings?.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(changeType = 'update') {
    this._persist();
    this._applyTheme();
    this.listeners.forEach(fn => {
      try { fn(this.state, changeType); } catch (e) { console.error(e); }
    });
  }

  logActivity(text, clientId = '') {
    this.state.activity.unshift({
      id: uid('act'),
      clientId,
      text,
      ts: Date.now(),
    });
    if (this.state.activity.length > 60) {
      this.state.activity = this.state.activity.slice(0, 60);
    }
  }

  /* Helpers */
  getClient(id) {
    return this.state.clients.find(c => c.id === id) || null;
  }

  getProject(id) {
    return this.state.projects.find(p => p.id === id) || null;
  }

  getCurrency() {
    return this.state.settings?.currency || 'USD';
  }

  nextInvoiceNumber() {
    const prefix = (this.state.settings?.invoicePrefix || 'INV').trim();
    const year = new Date().getFullYear();
    const seq = this.state.settings?.nextInvoiceSeq || 1;
    return `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
  }

  /* Generic Upsert / Delete */
  upsert(collection, record, activityText = null) {
    const list = this.state[collection];
    if (!Array.isArray(list)) return null;
    const idx = record.id ? list.findIndex(item => item.id === record.id) : -1;
    let saved;
    if (idx >= 0) {
      saved = { ...list[idx], ...record };
      list[idx] = saved;
    } else {
      const prefix = collection.slice(0, 3);
      saved = { ...record, id: record.id || uid(prefix), createdAt: record.createdAt || Date.now() };
      list.unshift(saved);
    }
    if (activityText) this.logActivity(activityText, saved.clientId || (collection === 'clients' ? saved.id : ''));
    this.emit(collection);
    return saved;
  }

  remove(collection, id, activityText = null) {
    const list = this.state[collection];
    if (!Array.isArray(list)) return;
    const item = list.find(x => x.id === id);
    this.state[collection] = list.filter(x => x.id !== id);
    if (activityText) this.logActivity(activityText, item?.clientId || '');
    this.emit(collection);
  }

  /* Invoices */
  saveInvoice(inv, isNew = false) {
    const saved = this.upsert('invoices', inv);
    if (isNew) {
      this.state.settings.nextInvoiceSeq = (Number(this.state.settings.nextInvoiceSeq) || 1) + 1;
      const client = this.getClient(saved.clientId);
      this.logActivity(`Created invoice ${saved.number}${client ? ` for ${client.name}` : ''}`, saved.clientId);
    }
    this.emit('invoices');
    return saved;
  }

  /* Settings */
  updateSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.emit('settings');
  }

  toggleTheme() {
    const next = this.state.settings.theme === 'dark' ? 'light' : 'dark';
    this.updateSettings({ theme: next });
    return next;
  }

  /* Timer */
  startTimer({ clientId = '', projectId = '', desc = '', hourlyRate = 100, billable = true }) {
    this.state.activeTimer = {
      startedAt: Date.now(),
      clientId,
      projectId,
      desc: desc || 'Client work session',
      hourlyRate: Number(hourlyRate) || 0,
      billable: !!billable,
    };
    this.emit('timer');
  }

  stopTimer() {
    const t = this.state.activeTimer;
    if (!t) return null;
    const elapsedSec = Math.max(60, Math.round((Date.now() - t.startedAt) / 1000));
    const minutes = Math.max(1, Math.round(elapsedSec / 60));
    const entry = {
      id: uid('tm'),
      clientId: t.clientId,
      projectId: t.projectId,
      desc: t.desc || 'Tracked session',
      date: todayISO(),
      minutes,
      hourlyRate: Number(t.hourlyRate) || 0,
      billable: !!t.billable,
      billed: false,
    };
    this.state.timeEntries.unshift(entry);
    this.state.activeTimer = null;
    this.logActivity(`Logged ${minutes}m: ${entry.desc}`, entry.clientId);
    this.emit('timeEntries');
    return entry;
  }

  discardTimer() {
    this.state.activeTimer = null;
    this.emit('timer');
  }

  /* Data Backup / Reset */
  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.clients)) {
      throw new Error('Invalid ClientOS backup file.');
    }
    this.state = parsed;
    this.logActivity('Imported workspace backup');
    this.emit('import');
  }

  resetToDemo() {
    this.state = createSeedState();
    this.emit('reset');
  }

  startBlank() {
    this.state = createEmptyState();
    this.emit('reset');
  }
}

export const store = new Store();
