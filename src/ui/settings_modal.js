import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';
import { settings } from '../settings/settings.js';

export class SettingsModalManager {
  constructor() {
    this.modalEl = null;
    this.bindEvents();
  }

  bindEvents() {
    eventBus.on('settings:openModal', () => this.showModal());
  }

  showModal() {
    if (this.modalEl) return;

    const current = settings.getAll();

    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal-backdrop';
    this.modalEl.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <span>Feather IDE Settings</span>
          <button id="close-settings-modal" class="btn-icon">${getIcon('close')}</button>
        </div>

        <div class="modal-body" style="display: flex; flex-direction: column; gap: 16px;">
          <div>
            <label style="font-weight: 600; display: block; margin-bottom: 4px;">Antigravity CLI Executable Path</label>
            <input type="text" id="setting-agent-cli" value="${current.agentCliPath || 'agy'}" class="palette-input" style="border-radius: var(--radius-sm);" />
          </div>

          <div>
            <label style="font-weight: 600; display: block; margin-bottom: 4px;">Editor Font Size (px)</label>
            <input type="number" id="setting-font-size" value="${current.fontSize || 13}" class="palette-input" style="border-radius: var(--radius-sm);" />
          </div>

          <div>
            <label style="font-weight: 600; display: block; margin-bottom: 4px;">Tab Size (Spaces)</label>
            <input type="number" id="setting-tab-size" value="${current.tabSize || 2}" class="palette-input" style="border-radius: var(--radius-sm);" />
          </div>

          <div>
            <label style="font-weight: 600; display: block; margin-bottom: 4px;">Terminal Shell</label>
            <input type="text" id="setting-terminal-shell" value="${current.terminalShell || 'powershell.exe'}" class="palette-input" style="border-radius: var(--radius-sm);" />
          </div>
        </div>

        <div style="padding: 12px; border-top: 1px solid var(--border-subtle); display: flex; justify-content: flex-end; gap: 8px; background-color: var(--bg-sidebar);">
          <button id="cancel-settings-btn" class="btn-secondary">Cancel</button>
          <button id="save-settings-btn" class="btn-primary">Save Changes</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.modalEl);

    this.modalEl.querySelector('#close-settings-modal').addEventListener('click', () => this.hideModal());
    this.modalEl.querySelector('#cancel-settings-btn').addEventListener('click', () => this.hideModal());

    this.modalEl.querySelector('#save-settings-btn').addEventListener('click', () => {
      settings.set('agentCliPath', this.modalEl.querySelector('#setting-agent-cli').value);
      settings.set('fontSize', parseInt(this.modalEl.querySelector('#setting-font-size').value, 10));
      settings.set('tabSize', parseInt(this.modalEl.querySelector('#setting-tab-size').value, 10));
      settings.set('terminalShell', this.modalEl.querySelector('#setting-terminal-shell').value);
      eventBus.emit('settings:updated');
      this.hideModal();
    });
  }

  hideModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  }
}
