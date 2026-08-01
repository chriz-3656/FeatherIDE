import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class TabManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.tabs = []; // Array of { id, path, name, isDirty, model }
    this.activeTabId = null;
  }

  openTab(tabData) {
    // Check if tab is already open
    const existing = this.tabs.find(t => t.path === tabData.path);
    if (existing) {
      this.setActiveTab(existing.id);
      return existing;
    }

    const tab = {
      id: 'tab_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      path: tabData.path,
      name: tabData.name || tabData.path.split(/[/\\]/).pop(),
      content: tabData.content || '',
      isDirty: false,
      language: tabData.language || this.detectLanguage(tabData.path)
    };

    this.tabs.push(tab);
    this.render();
    this.setActiveTab(tab.id);
    eventBus.emit('tab:opened', tab);
    return tab;
  }

  closeTab(tabId) {
    const index = this.tabs.findIndex(t => t.id === tabId);
    if (index === -1) return;

    const closedTab = this.tabs[index];
    this.tabs.splice(index, 1);

    if (this.activeTabId === tabId) {
      if (this.tabs.length > 0) {
        const nextActive = this.tabs[Math.max(0, index - 1)];
        this.setActiveTab(nextActive.id);
      } else {
        this.activeTabId = null;
        eventBus.emit('tab:allClosed');
      }
    }

    this.render();
    eventBus.emit('tab:closed', closedTab);
  }

  setActiveTab(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    this.activeTabId = tabId;
    this.render();
    eventBus.emit('tab:activeChanged', tab);
  }

  setTabDirty(tabId, isDirty) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (tab) {
      tab.isDirty = isDirty;
      this.render();
    }
  }

  getActiveTab() {
    return this.tabs.find(t => t.id === this.activeTabId) || null;
  }

  detectLanguage(filePath) {
    const ext = filePath.split('.').pop().toLowerCase();
    const map = {
      js: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      html: 'html',
      css: 'css',
      json: 'json',
      rs: 'rust',
      py: 'python',
      md: 'markdown',
      sh: 'shell',
      ps1: 'powershell',
      toml: 'toml',
      yaml: 'yaml',
      yml: 'yaml'
    };
    return map[ext] || 'plaintext';
  }

  render() {
    this.containerEl.innerHTML = '';
    this.tabs.forEach(tab => {
      const el = document.createElement('div');
      el.className = `tab-item ${tab.id === this.activeTabId ? 'active' : ''}`;
      el.innerHTML = `
        <span class="tab-name">${tab.name} ${tab.isDirty ? '●' : ''}</span>
        <button class="tab-close-btn" title="Close Tab">${getIcon('close')}</button>
      `;

      el.addEventListener('click', (e) => {
        if (!e.target.closest('.tab-close-btn')) {
          this.setActiveTab(tab.id);
        }
      });

      const closeBtn = el.querySelector('.tab-close-btn');
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeTab(tab.id);
      });

      this.containerEl.appendChild(el);
    });
  }
}
