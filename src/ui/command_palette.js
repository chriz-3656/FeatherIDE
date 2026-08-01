import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class CommandPaletteManager {
  constructor() {
    this.modalEl = null;
    this.commands = [
      { id: 'file:openFolder', label: 'File: Open Folder Workspace', shortcut: 'Ctrl+O', action: () => eventBus.emit('workspace:openRequest') },
      { id: 'file:newFile', label: 'File: New File', shortcut: 'Ctrl+N', action: () => eventBus.emit('workspace:newFileRequest') },
      { id: 'file:save', label: 'File: Save Current File', shortcut: 'Ctrl+S', action: () => eventBus.emit('file:saveActiveRequest') },
      { id: 'ai:toggleChat', label: 'AI: Toggle Chat Panel', shortcut: 'Ctrl+Alt+A', action: () => eventBus.emit('panel:toggleAiChat') },
      { id: 'term:toggle', label: 'Terminal: Toggle Integrated Terminal', shortcut: 'Ctrl+`', action: () => eventBus.emit('panel:toggleTerminal') },
      { id: 'git:refresh', label: 'Git: Refresh Repository Status', shortcut: '', action: () => eventBus.emit('git:refreshRequest') },
      { id: 'settings:open', label: 'Preferences: Open Feather IDE Settings', shortcut: 'Ctrl+,', action: () => eventBus.emit('settings:openModal') }
    ];
    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        this.toggleModal();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        this.toggleModal();
      }
    });

    eventBus.on('palette:open', () => this.showModal());
  }

  toggleModal() {
    if (this.modalEl) this.hideModal();
    else this.showModal();
  }

  showModal() {
    if (this.modalEl) return;

    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal-backdrop';
    this.modalEl.innerHTML = `
      <div class="modal-content">
        <input type="text" id="palette-search-input" class="palette-input" placeholder="Type a command or search file..." autofocus />
        <div id="palette-results-list" class="modal-body" style="padding: 4px;"></div>
      </div>
    `;

    document.body.appendChild(this.modalEl);

    const input = this.modalEl.querySelector('#palette-search-input');
    const resultsContainer = this.modalEl.querySelector('#palette-results-list');

    const renderResults = (query = '') => {
      resultsContainer.innerHTML = '';
      const filtered = this.commands.filter(c => c.label.toLowerCase().includes(query.toLowerCase()));

      filtered.forEach((cmd, index) => {
        const item = document.createElement('div');
        item.className = `palette-item ${index === 0 ? 'selected' : ''}`;
        item.innerHTML = `
          <span>${cmd.label}</span>
          ${cmd.shortcut ? `<span class="palette-shortcut">${cmd.shortcut}</span>` : ''}
        `;
        item.addEventListener('click', () => {
          cmd.action();
          this.hideModal();
        });
        resultsContainer.appendChild(item);
      });
    };

    renderResults();

    input.addEventListener('input', (e) => renderResults(e.target.value));

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.hideModal();
      else if (e.key === 'Enter') {
        const selected = resultsContainer.querySelector('.palette-item.selected');
        if (selected) selected.click();
      }
    });

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.hideModal();
    });
  }

  hideModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  }
}
