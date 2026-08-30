import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class GitPanelManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.status = {
      branch: 'main',
      staged: [],
      unstaged: [],
      isGitRepo: true,
      loading: false
    };
    this.init();
  }

  init() {
    this.render();
    this.bindEvents();
  }

  bindEvents() {
    eventBus.on('git:refreshRequest', () => this.refreshStatus());
    eventBus.on('git:commitRequest', ({ message }) => this.commit(message));
    eventBus.on('git:syncRequest', () => this.sync());
    eventBus.on('git:statusChanged', (status) => this.updateStatus(status));
  }

  async refreshStatus() {
    this.status.loading = true;
    this.render();

    try {
      if (window.__TAURI_INTERNALS__) {
        const cwd = window.featherApp?.currentWorkspaceRoot || '.';
        const result = await window.__TAURI_INTERNALS__.invoke('git_status', { cwd });
        if (result) {
          this.status = {
            ...this.status,
            branch: result.branch || 'main',
            staged: result.staged || [],
            unstaged: result.unstaged || [],
            isGitRepo: result.isGitRepo !== false,
            loading: false
          };
          eventBus.emit('git:statusChanged', { branch: this.status.branch });
        }
      } else {
        // Web fallback: show mock status
        this.status = {
          branch: 'main',
          staged: [],
          unstaged: [
            { path: 'src/main.js', status: 'M' },
            { path: 'src/editor/editor.js', status: 'M' }
          ],
          isGitRepo: true,
          loading: false
        };
        eventBus.emit('git:statusChanged', { branch: this.status.branch });
      }
    } catch (err) {
      console.error('Git refresh failed:', err);
      this.status.loading = false;
      this.render();
    }
  }

  async commit(message) {
    if (!message || !message.trim()) return;

    try {
      if (window.__TAURI_INTERNALS__) {
        // Stage all changes first
        await window.__TAURI_INTERNALS__.invoke('git_stage_all');
        // Commit
        await window.__TAURI_INTERNALS__.invoke('git_commit', { message: message.trim() });
        eventBus.emit('status:message', { message: `Committed: ${message.trim()}` });
      } else {
        eventBus.emit('status:message', { message: `[Web mode] Would commit: ${message.trim()}` });
      }
      // Clear input and refresh
      const input = this.containerEl.querySelector('#git-commit-msg');
      if (input) input.value = '';
      await this.refreshStatus();
    } catch (err) {
      console.error('Git commit failed:', err);
      eventBus.emit('status:message', { message: `Commit failed: ${err}` });
    }
  }

  async sync() {
    try {
      if (window.__TAURI_INTERNALS__) {
        await window.__TAURI_INTERNALS__.invoke('git_push');
        eventBus.emit('status:message', { message: 'Changes pushed to remote' });
      } else {
        eventBus.emit('status:message', { message: '[Web mode] Would push to remote' });
      }
      await this.refreshStatus();
    } catch (err) {
      console.error('Git sync failed:', err);
      eventBus.emit('status:message', { message: `Sync failed: ${err}` });
    }
  }

  updateStatus(status) {
    this.status = { ...this.status, ...status, loading: false };
    this.render();
  }

  render() {
    const stagedCount = this.status.staged.length;
    const unstagedCount = this.status.unstaged.length;

    this.containerEl.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 12px; height: 100%;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 8px;">
          <div style="font-weight: 600; font-size: 12px; display: flex; align-items: center; gap: 6px;">
            ${getIcon('git')}
            <span>Branch: <strong style="color: var(--text-accent);">${this.status.branch}</strong></span>
          </div>
          <button id="git-refresh-btn" class="btn-icon" title="Refresh Git Status" ${this.status.loading ? 'style="opacity:0.5"' : ''}>
            ${getIcon('refresh')}
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px;">
          <input type="text" id="git-commit-msg" placeholder="Commit message (Enter to commit)..." class="palette-input" style="font-size: 12px; padding: 6px 8px; border-radius: var(--radius-sm);" />
          <div style="display: flex; gap: 6px;">
            <button id="git-commit-btn" class="btn-primary" style="flex: 1;">
              ${getIcon('check')} Commit
            </button>
            <button id="git-sync-btn" class="btn-secondary" style="flex: 1;">
              ${getIcon('refresh')} Sync
            </button>
          </div>
        </div>

        <div style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; margin-top: 4px;">
          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px; display: flex; align-items: center; gap: 6px;">
              <span style="color: var(--status-success);">●</span> Staged Changes (${stagedCount})
            </div>
            ${stagedCount === 0 ? '<div style="font-size: 12px; color: var(--text-muted); padding: 4px 0;">No staged files</div>' : ''}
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

          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px; display: flex; align-items: center; gap: 6px;">
              <span style="color: var(--status-warning);">●</span> Changes (${unstagedCount})
            </div>
            ${unstagedCount === 0 ? '<div style="font-size: 12px; color: var(--text-muted); padding: 4px 0;">No modified files</div>' : ''}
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

    // Wire button handlers
    const refreshBtn = this.containerEl.querySelector('#git-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => this.refreshStatus());

    const commitBtn = this.containerEl.querySelector('#git-commit-btn');
    if (commitBtn) {
      commitBtn.addEventListener('click', () => {
        const msg = this.containerEl.querySelector('#git-commit-msg').value;
        this.commit(msg);
      });
    }

    const commitInput = this.containerEl.querySelector('#git-commit-msg');
    if (commitInput) {
      commitInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.commit(commitInput.value);
        }
      });
    }

    const syncBtn = this.containerEl.querySelector('#git-sync-btn');
    if (syncBtn) syncBtn.addEventListener('click', () => this.sync());
  }
}
