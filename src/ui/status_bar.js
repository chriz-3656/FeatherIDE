import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class StatusBarManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.state = {
      branch: 'main',
      aiStatus: 'Ready',
      language: 'Plain Text',
      encoding: 'UTF-8',
      line: 1,
      column: 1,
      message: ''
    };
    this.messageTimer = null;
    this.init();
    this.bindEvents();
  }

  init() {
    this.render();
  }

  bindEvents() {
    eventBus.on('git:statusChanged', ({ branch }) => {
      this.state.branch = branch || 'main';
      this.render();
    });

    eventBus.on('agent:statusChanged', ({ status, message }) => {
      this.state.aiStatus = message || (status === 'thinking' ? 'Thinking...' : 'Ready');
      this.render();
    });

    eventBus.on('tab:activeChanged', (tab) => {
      this.state.language = tab.language || 'Plain Text';
      this.render();
    });

    eventBus.on('editor:cursorChanged', ({ line, column }) => {
      this.state.line = line;
      this.state.column = column;
      this.render();
    });

    eventBus.on('status:message', ({ message }) => {
      this.state.message = message;
      this.render();
      // Clear message after 4 seconds
      if (this.messageTimer) clearTimeout(this.messageTimer);
      this.messageTimer = setTimeout(() => {
        this.state.message = '';
        this.render();
      }, 4000);
    });
  }

  render() {
    this.containerEl.innerHTML = `
      <div class="status-bar-group">
        <span class="status-item">${getIcon('git')} ${this.state.branch}</span>
        <span class="status-item">${getIcon('bot')} AI: ${this.state.aiStatus}</span>
        ${this.state.message ? `<span class="status-item" style="color: var(--text-accent);">${this.state.message}</span>` : ''}
      </div>

      <div class="status-bar-group">
        <span class="status-item">Ln ${this.state.line}, Col ${this.state.column}</span>
        <span class="status-item">${this.state.encoding}</span>
        <span class="status-item">${this.state.language}</span>
      </div>
    `;
  }
}
