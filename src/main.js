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
    this.activeSidebarPanel = 'explorer';
    this.init();
  }

  async init() {
    console.log('Initializing Feather IDE Architecture...');

    // 1. Initialize Tab & Editor Managers
    this.tabManager = new TabManager(document.getElementById('editor-tabs-bar'));
    this.editorManager = new EditorManager(document.getElementById('monaco-editor-container'));

    // 2. Initialize Sidebar Managers
    this.fileTreeManager = new FileTreeManager(document.getElementById('sidebar-panel-content'));
    this.gitPanelManager = new GitPanelManager(document.createElement('div'));

    // 3. Initialize AI Agent Bridge System
    this.contextCollector = new ContextCollector(this.tabManager, this.editorManager, this.currentWorkspaceRoot);
    this.agentBridge = new AgentBridge(this.contextCollector);
    this.chatPanelManager = new ChatPanelManager(document.getElementById('right-ai-panel'), this.agentBridge);

    // 4. Initialize Terminal System
    this.terminalManager = new TerminalManager(document.getElementById('xterm-container'));

    // 5. Initialize Modals, Command Palette & Status Bar
    this.commandPalette = new CommandPaletteManager();
    this.settingsModal = new SettingsModalManager();
    this.diffModal = new DiffModalManager(this.editorManager);
    this.statusBar = new StatusBarManager(document.getElementById('status-bar'));

    // 6. Bind Global System Events & UI Handlers
    this.bindEvents();
    this.setupRailNavigation();
    this.setupBottomPanelTabs();
    this.setupTopMenuBar();
    this.setupKeyboardShortcuts();
    this.setupBottomPanelToggle();
    this.setupWindowResize();

    // Default welcome tab
    this.tabManager.openTab({
      path: 'Welcome.md',
      name: 'Welcome.md',
      content: `# Feather IDE - AI-Native Desktop IDE\n\nProduction-quality, lightweight desktop editor built with Tauri v2, Rust, and Vanilla ES Modules.\n\n### Quick Start\n- Open Palette: **Ctrl+P** or **Ctrl+Shift+P**\n- Toggle AI Panel: **Ctrl+Shift+A**\n- Toggle Terminal: **Ctrl+\`**\n- Save File: **Ctrl+S**\n- New File: **Ctrl+N**\n- Open Folder: **Ctrl+O**\n- Settings: **Ctrl+,**\n\n### Features\n- Monaco Editor with syntax highlighting\n- Integrated terminal with PTY support\n- AI agent bridge (Antigravity CLI)\n- Git integration panel\n- Plugin system\n- Workspace file explorer\n`,
      language: 'markdown'
    });

    // Auto-refresh git status on startup
    setTimeout(() => {
      this.gitPanelManager.refreshStatus();
    }, 500);
  }

  bindEvents() {
    // Open file from file tree request
    eventBus.on('file:openRequest', async (filePath) => {
      try {
        let content = '';
        if (window.__TAURI_INTERNALS__) {
          content = await window.__TAURI_INTERNALS__.invoke('read_file_content', { path: filePath });
        } else {
          content = `// Content of ${filePath}\nconsole.log('Opened in Feather IDE');\n`;
        }
        this.tabManager.openTab({ path: filePath, content });
      } catch (err) {
        console.error('Error reading file:', err);
        eventBus.emit('status:message', { message: `Failed to open: ${filePath}` });
      }
    });

    // Active tab changed -> update editor model
    eventBus.on('tab:activeChanged', (tab) => {
      this.editorManager.openFile(tab.path, tab.content, tab.language);
    });

    // Editor content changed -> mark tab dirty
    eventBus.on('editor:contentChanged', ({ path }) => {
      if (this.tabManager.activeTabId) {
        this.tabManager.setTabDirty(this.tabManager.activeTabId, true);
      }
    });

    // Apply approved edit from AI Diff Approval modal
    eventBus.on('file:applyApprovedEdit', async ({ filePath, content }) => {
      this.editorManager.setValue(content);
      if (window.__TAURI_INTERNALS__) {
        await window.__TAURI_INTERNALS__.invoke('write_file_content', { path: filePath, content });
      }
      const activeTab = this.tabManager.getActiveTab();
      if (activeTab) {
        this.tabManager.setTabDirty(activeTab.id, false);
      }
      eventBus.emit('status:message', { message: `Applied edit to ${filePath}` });
    });

    // Workspace open request
    eventBus.on('workspace:openRequest', async () => {
      if (window.__TAURI_INTERNALS__) {
        const selected = await window.__TAURI_INTERNALS__.invoke('open_folder_dialog');
        if (selected) {
          this.currentWorkspaceRoot = selected;
          this.contextCollector.updateRootPath(selected);
          const treeData = await window.__TAURI_INTERNALS__.invoke('read_directory_tree', { path: selected });
          this.fileTreeManager.setWorkspace(selected, treeData);
          this.gitPanelManager.refreshStatus();
          eventBus.emit('status:message', { message: `Opened workspace: ${selected.split(/[/\\]/).pop()}` });
        }
      } else {
        const mockFolder = 'c:/Projects/FeatherDemo';
        this.currentWorkspaceRoot = mockFolder;
        this.contextCollector.updateRootPath(mockFolder);
        this.fileTreeManager.setWorkspace(mockFolder, [
          { name: 'src', path: `${mockFolder}/src`, isDir: true, expanded: true, children: [
            { name: 'main.js', path: `${mockFolder}/src/main.js`, isDir: false },
            { name: 'editor.js', path: `${mockFolder}/src/editor.js`, isDir: false },
            { name: 'styles.css', path: `${mockFolder}/src/styles.css`, isDir: false }
          ]},
          { name: 'package.json', path: `${mockFolder}/package.json`, isDir: false },
          { name: 'README.md', path: `${mockFolder}/README.md`, isDir: false }
        ]);
        eventBus.emit('status:message', { message: 'Opened demo workspace' });
      }
    });

    // New file request
    eventBus.on('workspace:newFileRequest', (parentPath) => {
      const name = prompt('New file name:');
      if (name && name.trim()) {
        const basePath = parentPath || this.currentWorkspaceRoot || '';
        const filePath = basePath ? `${basePath}/${name.trim()}` : name.trim();
        eventBus.emit('file:openRequest', filePath);
        this.tabManager.openTab({ path: filePath, content: '', name: name.trim() });
        eventBus.emit('status:message', { message: `Created new file: ${name.trim()}` });
      }
    });

    // Refresh workspace tree
    eventBus.on('workspace:refreshRequest', async () => {
      if (this.currentWorkspaceRoot && window.__TAURI_INTERNALS__) {
        const treeData = await window.__TAURI_INTERNALS__.invoke('read_directory_tree', { path: this.currentWorkspaceRoot });
        this.fileTreeManager.setWorkspace(this.currentWorkspaceRoot, treeData);
      }
      eventBus.emit('status:message', { message: 'Workspace refreshed' });
    });

    // Save file request
    eventBus.on('file:saveActiveRequest', async () => {
      const activeTab = this.tabManager.getActiveTab();
      if (!activeTab) return;

      const content = this.editorManager.getValue();
      if (window.__TAURI_INTERNALS__) {
        try {
          await window.__TAURI_INTERNALS__.invoke('write_file_content', {
            path: activeTab.path,
            content
          });
          this.tabManager.setTabDirty(activeTab.id, false);
          eventBus.emit('status:message', { message: `Saved ${activeTab.name}` });
        } catch (err) {
          console.error('Save failed:', err);
          eventBus.emit('status:message', { message: `Save failed: ${err}` });
        }
      } else {
        this.tabManager.setTabDirty(activeTab.id, false);
        eventBus.emit('status:message', { message: `Saved ${activeTab.name}` });
      }
    });

    // Toggle AI chat panel
    eventBus.on('panel:toggleAiChat', () => this.toggleAIPanel());

    // Toggle terminal panel
    eventBus.on('panel:toggleTerminal', () => this.toggleTerminal());

    // Status bar messages
    eventBus.on('status:message', ({ message }) => {
      console.log(`[Status] ${message}`);
    });

    // Command palette trigger button
    document.getElementById('top-command-trigger').addEventListener('click', () => {
      eventBus.emit('palette:open');
    });

    // Settings trigger buttons
    document.getElementById('top-settings-btn').addEventListener('click', () => {
      eventBus.emit('settings:openModal');
    });
    document.getElementById('rail-settings-btn').addEventListener('click', () => {
      eventBus.emit('settings:openModal');
    });
  }

  setupRailNavigation() {
    const railButtons = document.querySelectorAll('.rail-button[data-panel]');
    const panelTitle = document.getElementById('sidebar-panel-title');
    const panelContent = document.getElementById('sidebar-panel-content');

    railButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        railButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const panel = btn.getAttribute('data-panel');
        this.activeSidebarPanel = panel;
        this.renderSidebarPanel(panel, panelTitle, panelContent);
      });
    });
  }

  renderSidebarPanel(panel, panelTitle, panelContent) {
    if (panel === 'explorer') {
      panelTitle.textContent = 'Explorer';
      this.fileTreeManager.render();
    } else if (panel === 'git') {
      panelTitle.textContent = 'Source Control';
      panelContent.innerHTML = '';
      panelContent.appendChild(this.gitPanelManager.containerEl);
      this.gitPanelManager.refreshStatus();
    } else if (panel === 'search') {
      panelTitle.textContent = 'Search';
      this.renderSearchPanel(panelContent);
    } else if (panel === 'plugins') {
      panelTitle.textContent = 'Extensions';
      this.renderExtensionsPanel(panelContent);
    }
  }

  renderSearchPanel(container) {
    container.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 8px;">
        <div style="display: flex; gap: 6px;">
          <input type="text" id="search-input" class="palette-input" placeholder="Search in files..." style="font-size: 12px; padding: 6px 8px; border-radius: var(--radius-sm); flex: 1;" />
          <button id="search-btn" class="btn-primary" style="padding: 6px 10px; white-space: nowrap;">Search</button>
        </div>
        <div id="search-results" style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px;"></div>
      </div>
    `;

    const input = container.querySelector('#search-input');
    const btn = container.querySelector('#search-btn');
    const results = container.querySelector('#search-results');

    const doSearch = () => {
      const query = input.value.trim();
      if (!query) { results.innerHTML = ''; return; }

      const matches = [];
      // Search through all open tabs
      this.tabManager.tabs.forEach(tab => {
        if (tab.content) {
          const lines = tab.content.split('\n');
          lines.forEach((line, idx) => {
            if (line.toLowerCase().includes(query.toLowerCase())) {
              matches.push({ file: tab.name, path: tab.path, line: idx + 1, text: line.trim() });
            }
          });
        }
      });

      if (matches.length === 0) {
        results.innerHTML = `<div style="padding: 8px; font-size: 12px; color: var(--text-muted);">No results for "${query}"</div>`;
      } else {
        results.innerHTML = matches.slice(0, 50).map(m => `
          <div class="tree-node" style="flex-direction: column; align-items: flex-start; gap: 2px; padding: 6px 12px;" data-path="${m.path}" data-line="${m.line}">
            <div style="display: flex; align-items: center; gap: 6px; width: 100%;">
              ${getIcon('file')}
              <span style="font-size: 11px; color: var(--text-accent);">${m.file}</span>
              <span style="font-size: 10px; color: var(--text-muted);">Ln ${m.line}</span>
            </div>
            <div style="font-size: 11px; color: var(--text-secondary); padding-left: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;">
              ${m.text.replace(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<span style="color: var(--status-warning); font-weight: 600;">$1</span>')}
            </div>
          </div>
        `).join('');

        // Click to open file at line
        results.querySelectorAll('.tree-node').forEach(el => {
          el.addEventListener('click', () => {
            eventBus.emit('file:openRequest', el.dataset.path);
          });
        });
      }
    };

    btn.addEventListener('click', doSearch);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
    });
    input.focus();
  }

  renderExtensionsPanel(container) {
    const builtinFeatures = [
      { name: 'Monaco Editor', desc: 'Syntax highlighting, IntelliSense, and code editing', icon: 'file' },
      { name: 'Integrated Terminal', desc: 'PTY terminal with xterm.js', icon: 'terminal' },
      { name: 'AI Agent Bridge', desc: 'Antigravity CLI integration for AI-powered coding', icon: 'bot' },
      { name: 'Git Integration', desc: 'Source control panel with status, commit, and sync', icon: 'git' },
      { name: 'File Explorer', desc: 'Workspace file tree with open, create, and refresh', icon: 'explorer' },
      { name: 'Plugin System', desc: 'Event-driven hook-based plugin architecture', icon: 'plugins' },
    ];

    container.innerHTML = `
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 8px;">
        <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px;">Built-in Features</div>
        ${builtinFeatures.map(f => `
          <div style="display: flex; align-items: flex-start; gap: 10px; padding: 8px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-card);">
            <div style="color: var(--accent-primary); margin-top: 2px;">${getIcon(f.icon)}</div>
            <div style="flex: 1;">
              <div style="font-size: 12px; font-weight: 600; color: var(--text-primary);">${f.name}</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${f.desc}</div>
            </div>
            <span style="font-size: 10px; color: var(--status-success); background: rgba(52, 211, 153, 0.1); padding: 2px 6px; border-radius: 4px;">Active</span>
          </div>
        `).join('')}
        <div style="margin-top: 8px; padding: 12px; text-align: center; border: 1px dashed var(--border-subtle); border-radius: var(--radius-md);">
          <div style="font-size: 12px; color: var(--text-muted);">Community plugins coming soon</div>
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">Use the Plugin API to extend Feather IDE</div>
        </div>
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
          panelBody.innerHTML = '<div id="xterm-container"></div>';
          // Re-init terminal in new container
          if (this.terminalManager) this.terminalManager.dispose();
          this.terminalManager = new TerminalManager(document.getElementById('xterm-container'));
        } else if (tabId === 'agent-logs') {
          panelBody.innerHTML = `
            <div style="padding: 12px; font-size: 12px; color: var(--text-muted); font-family: var(--font-mono);">
              <div style="color: var(--text-accent); margin-bottom: 8px;">Agent PTY Logs</div>
              <div>Agent bridge will stream output here when active.</div>
              <div style="margin-top: 8px; color: var(--text-secondary);">Ready to receive agent output...</div>
            </div>
          `;
        } else if (tabId === 'output') {
          panelBody.innerHTML = `
            <div style="padding: 12px; font-size: 12px; color: var(--text-muted); font-family: var(--font-mono);">
              <div style="color: var(--text-accent); margin-bottom: 8px;">Output Panel</div>
              <div>Build output, lint errors, and diagnostic messages appear here.</div>
              <div style="margin-top: 8px; color: var(--status-success);">✓ No errors or warnings</div>
            </div>
          `;
        }
      });
    });
  }

  setupTopMenuBar() {
    // File menu
    const fileMenu = document.getElementById('menu-file');
    if (fileMenu) {
      fileMenu.addEventListener('click', () => {
        this.showContextMenu(fileMenu, [
          { label: 'New File', shortcut: 'Ctrl+N', action: () => eventBus.emit('workspace:newFileRequest') },
          { label: 'Open Folder...', shortcut: 'Ctrl+O', action: () => eventBus.emit('workspace:openRequest') },
          { type: 'separator' },
          { label: 'Save', shortcut: 'Ctrl+S', action: () => eventBus.emit('file:saveActiveRequest') },
          { type: 'separator' },
          { label: 'Close Tab', action: () => {
            const tab = this.tabManager.getActiveTab();
            if (tab) this.tabManager.closeTab(tab.id);
          }}
        ]);
      });
    }

    // Edit menu
    const editMenu = document.getElementById('menu-edit');
    if (editMenu) {
      editMenu.addEventListener('click', () => {
        this.showContextMenu(editMenu, [
          { label: 'Undo', shortcut: 'Ctrl+Z', action: () => document.execCommand('undo') },
          { label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: () => document.execCommand('redo') },
          { type: 'separator' },
          { label: 'Find', shortcut: 'Ctrl+F', action: () => { if (this.editorManager.editor) this.editorManager.editor.getAction('actions.find')?.run(); } },
          { label: 'Replace', shortcut: 'Ctrl+H', action: () => { if (this.editorManager.editor) this.editorManager.editor.getAction('editor.action.startFindReplaceAction')?.run(); } }
        ]);
      });
    }

    // View menu
    const viewMenu = document.getElementById('menu-view');
    if (viewMenu) {
      viewMenu.addEventListener('click', () => {
        this.showContextMenu(viewMenu, [
          { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: () => this.toggleTerminal() },
          { label: 'Toggle AI Panel', shortcut: 'Ctrl+Shift+A', action: () => this.toggleAIPanel() },
          { type: 'separator' },
          { label: 'Command Palette', shortcut: 'Ctrl+Shift+P', action: () => eventBus.emit('palette:open') },
          { label: 'Settings', shortcut: 'Ctrl+,', action: () => eventBus.emit('settings:openModal') }
        ]);
      });
    }

    // AI menu
    const aiMenu = document.getElementById('menu-ai');
    if (aiMenu) {
      aiMenu.addEventListener('click', () => {
        this.showContextMenu(aiMenu, [
          { label: 'Toggle AI Panel', shortcut: 'Ctrl+Shift+A', action: () => this.toggleAIPanel() },
          { type: 'separator' },
          { label: 'Open Settings', action: () => eventBus.emit('settings:openModal') }
        ]);
      });
    }

    // Terminal menu
    const terminalMenu = document.getElementById('menu-terminal');
    if (terminalMenu) {
      terminalMenu.addEventListener('click', () => {
        this.showContextMenu(terminalMenu, [
          { label: 'New Terminal', action: () => { this.toggleTerminal(); } },
          { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: () => this.toggleTerminal() }
        ]);
      });
    }

    // Help menu
    const helpMenu = document.getElementById('menu-help');
    if (helpMenu) {
      helpMenu.addEventListener('click', () => {
        this.showContextMenu(helpMenu, [
          { label: 'About Feather IDE', action: () => alert('Feather IDE v0.2.0\nAI-Native Desktop IDE\nBuilt with Tauri v2 + Rust + Vanilla JS') },
          { label: 'Keyboard Shortcuts', action: () => eventBus.emit('palette:open') },
          { type: 'separator' },
          { label: 'Documentation', action: () => window.open('https://github.com/chriz-3656/FeatherIDE', '_blank') }
        ]);
      });
    }
  }

  showContextMenu(anchorEl, items) {
    // Remove any existing context menu
    const existing = document.getElementById('feather-context-menu');
    if (existing) existing.remove();

    const menu = document.createElement('div');
    menu.id = 'feather-context-menu';
    menu.style.cssText = `
      position: fixed; z-index: 10000; background: var(--bg-sidebar); border: 1px solid var(--border-strong);
      border-radius: var(--radius-md); box-shadow: 0 4px 12px rgba(0,0,0,0.5); padding: 4px 0;
      min-width: 200px; font-size: 12px;
    `;

    const rect = anchorEl.getBoundingClientRect();
    menu.style.left = rect.left + 'px';
    menu.style.top = rect.bottom + 2 + 'px';

    items.forEach(item => {
      if (item.type === 'separator') {
        const sep = document.createElement('div');
        sep.style.cssText = 'height: 1px; background: var(--border-subtle); margin: 4px 0;';
        menu.appendChild(sep);
        return;
      }

      const el = document.createElement('div');
      el.style.cssText = 'padding: 6px 16px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; color: var(--text-secondary);';
      el.innerHTML = `<span>${item.label}</span>${item.shortcut ? `<span style="color: var(--text-muted); font-size: 11px; margin-left: 24px;">${item.shortcut}</span>` : ''}`;
      el.addEventListener('mouseenter', () => { el.style.background = 'var(--bg-hover)'; el.style.color = 'var(--text-primary)'; });
      el.addEventListener('mouseleave', () => { el.style.background = 'none'; el.style.color = 'var(--text-secondary)'; });
      el.addEventListener('click', () => { menu.remove(); item.action(); });
      menu.appendChild(el);
    });

    document.body.appendChild(menu);

    // Close on click outside
    const close = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', close); } };
    setTimeout(() => document.addEventListener('click', close), 10);
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      const ctrl = e.ctrlKey || e.metaKey;

      // Ctrl+S -> Save
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        eventBus.emit('file:saveActiveRequest');
      }

      // Ctrl+N -> New File
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        eventBus.emit('workspace:newFileRequest');
      }

      // Ctrl+O -> Open Folder
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        eventBus.emit('workspace:openRequest');
      }

      // Ctrl+` -> Toggle Terminal
      if (ctrl && e.key === '`') {
        e.preventDefault();
        this.toggleTerminal();
      }

      // Ctrl+, -> Settings
      if (ctrl && e.key === ',') {
        e.preventDefault();
        eventBus.emit('settings:openModal');
      }

      // Ctrl+Shift+A -> Toggle AI Panel
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        this.toggleAIPanel();
      }

      // Ctrl+Shift+P -> Command Palette
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        eventBus.emit('palette:open');
      }

      // Ctrl+P -> Command Palette (also)
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        eventBus.emit('palette:open');
      }

      // Ctrl+W -> Close Tab
      if (ctrl && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        const tab = this.tabManager.getActiveTab();
        if (tab) this.tabManager.closeTab(tab.id);
      }
    });
  }

  setupBottomPanelToggle() {
    const closeBtn = document.getElementById('close-panel-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.toggleTerminal());
    }
  }

  setupWindowResize() {
    window.addEventListener('resize', () => {
      if (this.terminalManager) {
        this.terminalManager.fit();
      }
      if (this.editorManager && this.editorManager.editor) {
        this.editorManager.editor.layout();
      }
    });
  }

  toggleTerminal() {
    const panel = document.getElementById('bottom-panel');
    if (!panel) return;

    this.terminalVisible = !this.terminalVisible;
    panel.style.display = this.terminalVisible ? 'flex' : 'none';

    if (this.terminalVisible && this.terminalManager) {
      this.terminalManager.fit();
    }
    if (this.editorManager && this.editorManager.editor) {
      this.editorManager.editor.layout();
    }
  }

  toggleAIPanel() {
    const panel = document.getElementById('right-ai-panel');
    if (!panel) return;

    const isVisible = panel.style.display !== 'none';
    panel.style.display = isVisible ? 'none' : 'flex';

    if (!isVisible && this.editorManager.editor) {
      this.editorManager.editor.layout();
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.featherApp = new FeatherApp();
});
