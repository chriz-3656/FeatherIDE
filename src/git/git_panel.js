import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class GitPanelManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.status = {
      branch: 'main',
      staged: [],
      unstaged: [],
      isGitRepo: true
    };
    this.init();
  }

  init() {
    this.render();
  }

  updateStatus(status) {
    this.status = { ...this.status, ...status };
    this.render();
  }

  render() {
    this.containerEl.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 12px; height: 100%;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 8px;">
          <div style="font-weight: 600; font-size: 12px; display: flex; align-items: center; gap: 6px;">
            ${getIcon('git')}
            <span>Branch: <strong style="color: var(--text-accent);">${this.status.branch}</strong></span>
          </div>
          <button id="git-refresh-btn" class="btn-icon" title="Refresh Git Status">${getIcon('refresh')}</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px;">
          <input type="text" id="git-commit-msg" placeholder="Commit message (Ctrl+Enter)..." class="palette-input" style="font-size: 12px; padding: 6px 8px; border-radius: var(--radius-sm);" />
          <div style="display: flex; gap: 6px;">
            <button id="git-commit-btn" class="btn-primary" style="flex: 1;">Commit</button>
            <button id="git-sync-btn" class="btn-secondary" style="flex: 1;">Sync</button>
          </div>
        </div>

        <div style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; margin-top: 4px;">
          <!-- Staged Files -->
          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">
              Staged Changes (${this.status.staged.length})
            </div>
            ${this.status.staged.length === 0 ? '<div style="font-size: 12px; color: var(--text-muted); padding: 4px 0;">No staged files</div>' : ''}
            ${this.status.staged.map(f => `
              <div class="tree-node" style="justify-content: space-between;">
                <span style="display: flex; align-items: center; gap: 6px;">
                  ${getIcon('file')}
                  <span>${f.path}</span>
                </span>
                <span style="font-size: 10px; color: var(--status-success);">Staged</span>
              </div>
            `).join('')}
          </div>

          <!-- Unstaged Files -->
          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">
              Changes (${this.status.unstaged.length})
            </div>
            ${this.status.unstaged.length === 0 ? '<div style="font-size: 12px; color: var(--text-muted); padding: 4px 0;">No modified files</div>' : ''}
            ${this.status.unstaged.map(f => `
              <div class="tree-node" style="justify-content: space-between;">
                <span style="display: flex; align-items: center; gap: 6px;">
                  ${getIcon('file')}
                  <span>${f.path}</span>
                </span>
                <span style="font-size: 10px; color: var(--status-warning);">${f.status || 'M'}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    const refreshBtn = this.containerEl.querySelector('#git-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => eventBus.emit('git:refreshRequest'));

    const commitBtn = this.containerEl.querySelector('#git-commit-btn');
    if (commitBtn) {
      commitBtn.addEventListener('click', () => {
        const msg = this.containerEl.querySelector('#git-commit-msg').value;
        if (msg) eventBus.emit('git:commitRequest', { message: msg });
      });
    }
  }
}
