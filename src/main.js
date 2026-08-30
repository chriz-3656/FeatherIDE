import { eventBus } from './utils/events.js';
import { getIcon } from './utils/icons.js';
import { TabManager } from './editor/tabs.js';
import { EditorManager } from './editor/editor.js';
import { FileTreeManager } from './explorer/file_tree.js';
import { GitPanelManager } from './git/git_panel.js';
import { ContextCollector } from './ai/context_collector.js';
import { AgentBridge } from './ai/agent_bridge.js';
import { ChatPanelManager } from './ui/chat_panel.js';
import { TerminalManager } from './terminal/terminal.js';
import { CommandPaletteManager } from './ui/command_palette.js';
import { SettingsModalManager } from './ui/settings_modal.js';
import { DiffModalManager } from './ui/diff_modal.js';
import { StatusBarManager } from './ui/status_bar.js';
import { pluginSystem } from './plugins/plugin_system.js';
import { settings } from './settings/settings.js';

class FeatherApp {
  constructor() {
    this.currentWorkspaceRoot = null;
    this.terminalVisible = true;
    this.aiPanelVisible = true;
    this.activeSidebarPanel = 'explorer';
    this.activeMenuId = null;
    this.init();
  }

  async init() {
    console.log('Initializing Feather IDE...');

    // 1. Tab & Editor
    this.tabManager = new TabManager(document.getElementById('editor-tabs-bar'));
    this.editorManager = new EditorManager(document.getElementById('monaco-editor-container'));

    // 2. Sidebar
    this.fileTreeManager = new FileTreeManager(document.getElementById('sidebar-panel-content'));
    this.gitPanelManager = new GitPanelManager(document.createElement('div'));

    // 3. AI
    this.contextCollector = new ContextCollector(this.tabManager, this.editorManager, null);
    this.agentBridge = new AgentBridge(this.contextCollector);
    this.chatPanelManager = new ChatPanelManager(document.getElementById('right-ai-panel'), this.agentBridge);

    // 4. Terminal
    this.terminalManager = new TerminalManager(document.getElementById('xterm-container'));

    // 5. UI
    this.commandPalette = new CommandPaletteManager();
    this.settingsModal = new SettingsModalManager();
    this.diffModal = new DiffModalManager(this.editorManager);
    this.statusBar = new StatusBarManager(document.getElementById('status-bar'));

    // 6. Wire everything
    this.bindEvents();
    this.setupRailNavigation();
    this.setupBottomPanelTabs();
    this.setupTopMenuBar();
    this.setupKeyboardShortcuts();
    this.setupWindowResize();

    // Load demo workspace by default
    this.loadDemoWorkspace();

    // Welcome tab
    this.tabManager.openTab({
      path: 'Welcome.md',
      name: 'Welcome.md',
      content: `# Welcome to Feather IDE

A lightweight, AI-native desktop IDE built with Tauri v2, Rust, and Vanilla JS.

## Quick Start

- **Ctrl+P** — Command Palette
- **Ctrl+Shift+A** — Toggle AI Panel
- **Ctrl+\`** — Toggle Terminal
- **Ctrl+S** — Save File
- **Ctrl+N** — New File
- **Ctrl+O** — Open Folder
- **Ctrl+W** — Close Tab
- **Ctrl+,** — Settings

## Features

- **Monaco Editor** — Full syntax highlighting and IntelliSense
- **Integrated Terminal** — xterm.js with command history
- **AI Agent** — Antigravity CLI integration
- **Git Panel** — Source control status and operations
- **File Explorer** — Workspace navigation
- **Plugin System** — Extensible architecture

## Getting Started

Open a folder from the File menu or Explorer sidebar to start working!
`,
      language: 'markdown'
    });
  }

  loadDemoWorkspace() {
    const root = '~/feather-project';
    this.currentWorkspaceRoot = root;
    this.contextCollector.updateRootPath(root);

    const tree = [
      { name: 'src', path: `${root}/src`, isDir: true, expanded: true, children: [
        { name: 'main.js', path: `${root}/src/main.js`, isDir: false },
        { name: 'app.js', path: `${root}/src/app.js`, isDir: false },
        { name: 'utils.js', path: `${root}/src/utils.js`, isDir: false },
        { name: 'styles.css', path: `${root}/src/styles.css`, isDir: false },
      ]},
      { name: 'tests', path: `${root}/tests`, isDir: true, expanded: false, children: [
        { name: 'main.test.js', path: `${root}/tests/main.test.js`, isDir: false },
      ]},
      { name: 'docs', path: `${root}/docs`, isDir: true, expanded: false, children: [
        { name: 'README.md', path: `${root}/docs/README.md`, isDir: false },
      ]},
      { name: 'package.json', path: `${root}/package.json`, isDir: false },
      { name: '.gitignore', path: `${root}/.gitignore`, isDir: false },
      { name: 'vite.config.js', path: `${root}/vite.config.js`, isDir: false },
      { name: 'README.md', path: `${root}/README.md`, isDir: false },
    ];

    // Demo file contents
    this.demoFiles = {
      [`${root}/src/main.js`]: `import { createApp } from './app.js';\n\nconst app = createApp({\n  name: 'Feather Demo',\n  version: '1.0.0'\n});\n\napp.mount('#root');\nconsole.log('App initialized');\n`,
      [`${root}/src/app.js`]: `export function createApp(config) {\n  return {\n    mount(selector) {\n      const root = document.querySelector(selector);\n      if (root) {\n        root.innerHTML = '<h1>' + config.name + '</h1>';\n      }\n    }\n  };\n}\n`,
      [`${root}/src/utils.js`]: `export function formatDate(date) {\n  return new Intl.DateTimeFormat('en-US', {\n    year: 'numeric',\n    month: 'long',\n    day: 'numeric'\n  }).format(date);\n}\n\nexport function debounce(fn, delay) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}\n`,
      [`${root}/src/styles.css`]: `:root {\n  --primary: #6366f1;\n  --bg: #09090b;\n  --text: #f4f4f5;\n}\n\nbody {\n  background: var(--bg);\n  color: var(--text);\n  font-family: system-ui, sans-serif;\n}\n`,
      [`${root}/tests/main.test.js`]: `import { describe, it, expect } from 'vitest';\nimport { createApp } from '../src/app.js';\n\ndescribe('createApp', () => {\n  it('returns mount function', () => {\n    const app = createApp({ name: 'test' });\n    expect(typeof app.mount).toBe('function');\n  });\n});\n`,
      [`${root}/docs/README.md`]: `# Documentation\n\n## API Reference\n\n### createApp(config)\nCreates a new application instance.\n`,
      [`${root}/package.json`]: `{\n  "name": "feather-demo",\n  "version": "1.0.0",\n  "scripts": {\n    "dev": "vite",\n    "build": "vite build",\n    "test": "vitest"\n  },\n  "dependencies": {\n    "vite": "^5.0.0"\n  }\n}\n`,
      [`${root}/.gitignore`]: `node_modules/\ndist/\n.env\n`,
      [`${root}/vite.config.js`]: `import { defineConfig } from 'vite';\n\nexport default defineConfig({\n  server: { port: 3000 }\n});\n`,
      [`${root}/README.md`]: `# Feather Demo Project\n\nA demo project for testing Feather IDE.\n\n## Setup\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
    };

    this.fileTreeManager.setWorkspace(root, tree);
  }

  bindEvents() {
    // Open file from file tree
    eventBus.on('file:openRequest', async (filePath) => {
      try {
        let content = '';
        if (window.__TAURI_INTERNALS__) {
          content = await window.__TAURI_INTERNALS__.invoke('read_file_content', { path: filePath });
        } else if (this.demoFiles && this.demoFiles[filePath] !== undefined) {
          content = this.demoFiles[filePath];
        } else {
          content = `// ${filePath}\n// New file\n`;
        }
        this.tabManager.openTab({ path: filePath, content });
      } catch (err) {
        console.error('Error opening file:', err);
      }
    });

    // Active tab changed -> editor
    eventBus.on('tab:activeChanged', (tab) => {
      this.editorManager.openFile(tab.path, tab.content, tab.language);
    });

    // Editor content changed -> dirty
    eventBus.on('editor:contentChanged', ({ path }) => {
      if (this.tabManager.activeTabId) {
        this.tabManager.setTabDirty(this.tabManager.activeTabId, true);
        // Update demo file cache
        if (this.demoFiles) {
          this.demoFiles[path] = this.editorManager.getValue();
        }
      }
    });

    // AI diff approval
    eventBus.on('file:applyApprovedEdit', async ({ filePath, content }) => {
      this.editorManager.setValue(content);
      if (this.demoFiles) this.demoFiles[filePath] = content;
      if (window.__TAURI_INTERNALS__) {
        await window.__TAURI_INTERNALS__.invoke('write_file_content', { path: filePath, content });
      }
      const activeTab = this.tabManager.getActiveTab();
      if (activeTab) this.tabManager.setTabDirty(activeTab.id, false);
    });

    // Open folder
    eventBus.on('workspace:openRequest', async () => {
      if (window.__TAURI_INTERNALS__) {
        const selected = await window.__TAURI_INTERNALS__.invoke('open_folder_dialog');
        if (selected) {
          this.currentWorkspaceRoot = selected;
          this.contextCollector.updateRootPath(selected);
          const treeData = await window.__TAURI_INTERNALS__.invoke('read_directory_tree', { path: selected });
          this.fileTreeManager.setWorkspace(selected, treeData);
        }
      } else {
        // Already loaded demo workspace
        this.fileTreeManager.render();
      }
    });

    // New file
    eventBus.on('workspace:newFileRequest', () => {
      const name = prompt('New file name:');
      if (name && name.trim()) {
        const basePath = this.currentWorkspaceRoot || '~';
        const filePath = `${basePath}/${name.trim()}`;
        if (this.demoFiles) this.demoFiles[filePath] = '';
        this.tabManager.openTab({ path: filePath, content: '', name: name.trim() });
      }
    });

    // Save
    eventBus.on('file:saveActiveRequest', () => {
      const activeTab = this.tabManager.getActiveTab();
      if (!activeTab) return;
      const content = this.editorManager.getValue();
      if (this.demoFiles) this.demoFiles[activeTab.path] = content;
      if (window.__TAURI_INTERNALS__) {
        window.__TAURI_INTERNALS__.invoke('write_file_content', { path: activeTab.path, content })
          .then(() => this.tabManager.setTabDirty(activeTab.id, false))
          .catch(err => console.error('Save failed:', err));
      } else {
        this.tabManager.setTabDirty(activeTab.id, false);
      }
    });

    // Toggle panels
    eventBus.on('panel:toggleAiChat', () => this.toggleAIPanel());
    eventBus.on('panel:toggleTerminal', () => this.toggleTerminal());

    // Button clicks
    document.getElementById('top-command-trigger').addEventListener('click', () => eventBus.emit('palette:open'));
    document.getElementById('top-settings-btn').addEventListener('click', () => eventBus.emit('settings:openModal'));
    document.getElementById('rail-settings-btn').addEventListener('click', () => eventBus.emit('settings:openModal'));
    document.getElementById('close-panel-btn').addEventListener('click', () => this.toggleTerminal());
  }

  setupRailNavigation() {
    const railButtons = document.querySelectorAll('.rail-button[data-panel]');
    const panelTitle = document.getElementById('sidebar-panel-title');
    const panelContent = document.getElementById('sidebar-panel-content');

    railButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const panel = btn.getAttribute('data-panel');

        // If clicking the already-active panel, just re-render it
        railButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeSidebarPanel = panel;

        if (panel === 'explorer') {
          panelTitle.textContent = 'EXPLORER';
          this.fileTreeManager.render();
        } else if (panel === 'git') {
          panelTitle.textContent = 'SOURCE CONTROL';
          panelContent.innerHTML = '';
          panelContent.appendChild(this.gitPanelManager.containerEl);
          this.gitPanelManager.refreshStatus();
        } else if (panel === 'search') {
          panelTitle.textContent = 'SEARCH';
          this.renderSearchPanel(panelContent);
        } else if (panel === 'plugins') {
          panelTitle.textContent = 'EXTENSIONS';
          this.renderExtensionsPanel(panelContent);
        }
      });
    });
  }

  renderSearchPanel(container) {
    container.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 8px; height: 100%;">
        <div style="display: flex; gap: 6px;">
          <input type="text" id="search-input" class="palette-input" placeholder="Search files..." style="font-size: 12px; padding: 6px 8px; border-radius: var(--radius-sm); flex: 1;" autofocus />
          <button id="search-btn" class="btn-primary" style="padding: 6px 10px;">Search</button>
        </div>
        <div id="search-results" style="flex: 1; overflow-y: auto;"></div>
      </div>
    `;
    const input = container.querySelector('#search-input');
    const doSearch = () => {
      const q = input.value.trim();
      const results = container.querySelector('#search-results');
      if (!q) { results.innerHTML = ''; return; }
      const matches = [];
      this.tabManager.tabs.forEach(tab => {
        if (tab.content) {
          tab.content.split('\n').forEach((line, i) => {
            if (line.toLowerCase().includes(q.toLowerCase())) {
              matches.push({ file: tab.name, path: tab.path, line: i + 1, text: line.trim() });
            }
          });
        }
      });
      results.innerHTML = matches.length === 0
        ? `<div style="padding: 8px; font-size: 12px; color: var(--text-muted);">No results</div>`
        : matches.slice(0, 50).map(m => `
            <div class="tree-node" data-path="${m.path}" style="flex-direction: column; align-items: flex-start; gap: 2px; padding: 6px 12px;">
              <div style="display: flex; gap: 6px; align-items: center; width: 100%;">
                ${getIcon('file')} <span style="font-size: 11px; color: var(--text-accent);">${m.file}</span>
                <span style="font-size: 10px; color: var(--text-muted);">Ln ${m.line}</span>
              </div>
              <div style="font-size: 11px; color: var(--text-secondary); padding-left: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${m.text}</div>
            </div>
          `).join('');
      results.querySelectorAll('.tree-node').forEach(el => {
        el.addEventListener('click', () => eventBus.emit('file:openRequest', el.dataset.path));
      });
    };
    container.querySelector('#search-btn').addEventListener('click', doSearch);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
    input.focus();
  }

  renderExtensionsPanel(container) {
    const features = [
      { name: 'Monaco Editor', desc: 'Syntax highlighting & IntelliSense', icon: 'file' },
      { name: 'Integrated Terminal', desc: 'xterm.js with command history', icon: 'terminal' },
      { name: 'AI Agent Bridge', desc: 'Antigravity CLI integration', icon: 'bot' },
      { name: 'Git Integration', desc: 'Source control operations', icon: 'git' },
      { name: 'File Explorer', desc: 'Workspace file tree', icon: 'explorer' },
      { name: 'Plugin System', desc: 'Hook-based plugin architecture', icon: 'settings' },
    ];
    container.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 6px;">
        ${features.map(f => `
          <div style="display: flex; align-items: center; gap: 10px; padding: 8px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-card);">
            <div style="color: var(--accent-primary);">${getIcon(f.icon)}</div>
            <div style="flex: 1;">
              <div style="font-size: 12px; font-weight: 600;">${f.name}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${f.desc}</div>
            </div>
            <span style="font-size: 10px; color: var(--status-success); background: rgba(52,211,153,0.1); padding: 2px 6px; border-radius: 4px;">Active</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  setupBottomPanelTabs() {
    const panelTabs = document.querySelectorAll('.panel-tab');
    const panelBody = document.getElementById('bottom-panel-body');

    panelTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        panelTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const tabId = tab.getAttribute('data-tab');

        if (tabId === 'terminal') {
          panelBody.innerHTML = '<div id="xterm-container" style="width:100%;height:100%;"></div>';
          if (this.terminalManager) this.terminalManager.dispose();
          this.terminalManager = new TerminalManager(document.getElementById('xterm-container'));
        } else if (tabId === 'agent-logs') {
          panelBody.innerHTML = `
            <div style="padding: 12px; font-family: var(--font-mono); font-size: 12px;">
              <div style="color: var(--accent-primary); margin-bottom: 8px; font-weight: 600;">Agent PTY Logs</div>
              <div style="color: var(--text-secondary);">Stream agent output here when active.</div>
              <div style="margin-top: 8px; color: var(--status-success);">\u2713 Ready to receive</div>
            </div>`;
        } else if (tabId === 'output') {
          panelBody.innerHTML = `
            <div style="padding: 12px; font-family: var(--font-mono); font-size: 12px;">
              <div style="color: var(--accent-primary); margin-bottom: 8px; font-weight: 600;">Output</div>
              <div style="color: var(--text-secondary);">Build output, lint, and diagnostics.</div>
              <div style="margin-top: 8px; color: var(--status-success);">\u2713 No errors or warnings</div>
            </div>`;
        }
      });
    });
  }

  setupTopMenuBar() {
    const menus = {
      'menu-file': [
        { label: 'New File', shortcut: 'Ctrl+N', action: () => eventBus.emit('workspace:newFileRequest') },
        { label: 'Open Folder...', shortcut: 'Ctrl+O', action: () => eventBus.emit('workspace:openRequest') },
        { label: 'Open Demo Files', action: () => this.openDemoFiles() },
        null,
        { label: 'Save', shortcut: 'Ctrl+S', action: () => eventBus.emit('file:saveActiveRequest') },
        null,
        { label: 'Close Tab', shortcut: 'Ctrl+W', action: () => { const t = this.tabManager.getActiveTab(); if (t) this.tabManager.closeTab(t.id); } },
      ],
      'menu-edit': [
        { label: 'Undo', shortcut: 'Ctrl+Z', action: () => this.editorManager.editor?.trigger('keyboard', 'undo') },
        { label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: () => this.editorManager.editor?.trigger('keyboard', 'redo') },
        null,
        { label: 'Find', shortcut: 'Ctrl+F', action: () => this.editorManager.editor?.getAction('actions.find')?.run() },
        { label: 'Replace', shortcut: 'Ctrl+H', action: () => this.editorManager.editor?.getAction('editor.action.startFindReplaceAction')?.run() },
        null,
        { label: 'Select All', shortcut: 'Ctrl+A', action: () => this.editorManager.editor?.trigger('keyboard', 'editor.action.selectAll') },
      ],
      'menu-view': [
        { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: () => this.toggleTerminal() },
        { label: 'Toggle AI Panel', shortcut: 'Ctrl+Shift+A', action: () => this.toggleAIPanel() },
        null,
        { label: 'Zoom In', shortcut: 'Ctrl+=', action: () => { if (this.editorManager.editor) this.editorManager.editor.updateOptions({ fontSize: (this.editorManager.editor.getOption(44) || 14) + 1 }); } },
        { label: 'Zoom Out', shortcut: 'Ctrl+-', action: () => { if (this.editorManager.editor) this.editorManager.editor.updateOptions({ fontSize: Math.max(8, (this.editorManager.editor.getOption(44) || 14) - 1) }); } },
        null,
        { label: 'Command Palette', shortcut: 'Ctrl+Shift+P', action: () => eventBus.emit('palette:open') },
        { label: 'Settings', shortcut: 'Ctrl+,', action: () => eventBus.emit('settings:openModal') },
      ],
      'menu-ai': [
        { label: 'Toggle AI Panel', shortcut: 'Ctrl+Shift+A', action: () => this.toggleAIPanel() },
        null,
        { label: 'AI Settings', action: () => eventBus.emit('settings:openModal') },
      ],
      'menu-terminal': [
        { label: 'New Terminal', action: () => { if (!this.terminalVisible) this.toggleTerminal(); } },
        { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: () => this.toggleTerminal() },
        null,
        { label: 'Clear Terminal', action: () => { if (this.terminalManager && this.terminalManager.term) { this.terminalManager.term.clear(); this.terminalManager.writePrompt(); } } },
      ],
      'menu-help': [
        { label: 'About Feather IDE', action: () => alert('Feather IDE v0.2.0\nAI-Native Desktop IDE\nBuilt with Tauri v2 + Rust + Vanilla JS') },
        { label: 'Keyboard Shortcuts', action: () => eventBus.emit('palette:open') },
        null,
        { label: 'View on GitHub', action: () => window.open('https://github.com/chriz-3656/FeatherIDE', '_blank') },
      ],
    };

    Object.entries(menus).forEach(([id, items]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showDropdownMenu(el, items);
      });
    });
  }

  showDropdownMenu(anchorEl, items) {
    // Close any open menu first
    this.closeAllMenus();

    const menu = document.createElement('div');
    menu.id = 'feather-dropdown-menu';
    menu.className = 'feather-dropdown';

    items.forEach(item => {
      if (item === null) {
        const sep = document.createElement('div');
        sep.className = 'feather-dropdown-separator';
        menu.appendChild(sep);
        return;
      }
      const el = document.createElement('div');
      el.className = 'feather-dropdown-item';
      el.innerHTML = `<span>${item.label}</span>${item.shortcut ? `<span class="feather-dropdown-shortcut">${item.shortcut}</span>` : ''}`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeAllMenus();
        item.action();
      });
      menu.appendChild(el);
    });

    const rect = anchorEl.getBoundingClientRect();
    menu.style.left = rect.left + 'px';
    menu.style.top = rect.bottom + 'px';
    document.body.appendChild(menu);

    // Mark as open
    this.activeMenuId = 'feather-dropdown-menu';
  }

  closeAllMenus() {
    const existing = document.getElementById('feather-dropdown-menu');
    if (existing) existing.remove();
    this.activeMenuId = null;
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 's') { e.preventDefault(); eventBus.emit('file:saveActiveRequest'); }
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'n') { e.preventDefault(); eventBus.emit('workspace:newFileRequest'); }
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); eventBus.emit('workspace:openRequest'); }
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'w') { e.preventDefault(); const t = this.tabManager.getActiveTab(); if (t) this.tabManager.closeTab(t.id); }
      if (ctrl && e.key === '`') { e.preventDefault(); this.toggleTerminal(); }
      if (ctrl && e.key === ',') { e.preventDefault(); eventBus.emit('settings:openModal'); }
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'a') { e.preventDefault(); this.toggleAIPanel(); }
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); eventBus.emit('palette:open'); }
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); eventBus.emit('palette:open'); }
      if (e.key === 'Escape') { this.closeAllMenus(); }
    });
  }

  setupWindowResize() {
    window.addEventListener('resize', () => {
      if (this.terminalManager) this.terminalManager.fit();
      if (this.editorManager?.editor) this.editorManager.editor.layout();
    });
  }

  openDemoFiles() {
    if (!this.currentWorkspaceRoot) return;
    const files = ['src/main.js', 'src/app.js', 'src/utils.js', 'src/styles.css', 'package.json', 'README.md'];
    files.forEach(name => {
      const path = `${this.currentWorkspaceRoot}/${name}`;
      eventBus.emit('file:openRequest', path);
    });
  }

  toggleTerminal() {
    const panel = document.getElementById('bottom-panel');
    if (!panel) return;
    this.terminalVisible = !this.terminalVisible;
    panel.style.display = this.terminalVisible ? 'flex' : 'none';
    if (this.terminalVisible && this.terminalManager) {
      requestAnimationFrame(() => this.terminalManager.fit());
    }
    if (this.editorManager?.editor) this.editorManager.editor.layout();
  }

  toggleAIPanel() {
    const panel = document.getElementById('right-ai-panel');
    if (!panel) return;
    this.aiPanelVisible = !this.aiPanelVisible;
    panel.style.display = this.aiPanelVisible ? 'flex' : 'none';
    if (this.editorManager?.editor) this.editorManager.editor.layout();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.featherApp = new FeatherApp();
});
