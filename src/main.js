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

class FeatherApp {
  constructor() {
    this.currentWorkspaceRoot = null;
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

    // Populate Custom SVG Icons
    this.renderIcons();

    // 6. Bind Global System Events & UI Handlers
    this.bindEvents();
    this.setupRailNavigation();

    // Default welcome tab
    this.tabManager.openTab({
      path: 'Welcome.md',
      name: 'Welcome.md',
      content: `# Feather IDE - AI-Native Desktop IDE\n\nProduction-quality, lightweight desktop editor built with Tauri v2, Rust, and Vanilla ES Modules.\n\n### Quick Start\n- Open Palette: **Ctrl+P** or **Ctrl+Shift+P**\n- Toggle AI Panel: Ask prompt on the right side\n- Toggle Terminal: **Ctrl+\`**\n- Settings: **Ctrl+,**\n`,
      language: 'markdown'
    });
  }

  renderIcons() {
    const iconMap = {
      'top-settings-btn': 'settings',
      'rail-explorer-btn': 'explorer',
      'rail-search-btn': 'search',
      'rail-git-btn': 'git',
      'rail-plugins-btn': 'plugins',
      'rail-settings-btn': 'settings',
      'close-panel-btn': 'close'
    };

    for (const [id, iconName] of Object.entries(iconMap)) {
      const el = document.getElementById(id);
      if (el) {
        el.innerHTML = getIcon(iconName);
      }
    }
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
      console.log(`Edit approved and saved to ${filePath}`);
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
        }
      } else {
        const mockFolder = 'c:/Projects/FeatherDemo';
        this.currentWorkspaceRoot = mockFolder;
        this.contextCollector.updateRootPath(mockFolder);
        this.fileTreeManager.setWorkspace(mockFolder, [
          { name: 'src', path: `${mockFolder}/src`, isDir: true, expanded: true, children: [
            { name: 'index.js', path: `${mockFolder}/src/index.js`, isDir: false },
            { name: 'styles.css', path: `${mockFolder}/src/styles.css`, isDir: false }
          ]},
          { name: 'package.json', path: `${mockFolder}/package.json`, isDir: false }
        ]);
      }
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
        if (panel === 'explorer') {
          panelTitle.textContent = 'Explorer';
          this.fileTreeManager.render();
        } else if (panel === 'git') {
          panelTitle.textContent = 'Git Integration';
          panelContent.innerHTML = '';
          panelContent.appendChild(this.gitPanelManager.containerEl);
        } else if (panel === 'search') {
          panelTitle.textContent = 'Search Workspace';
          panelContent.innerHTML = `
            <div style="padding: 12px;">
              <input type="text" class="palette-input" placeholder="Search in files..." style="font-size: 12px; padding: 6px; border-radius: 2px;" />
            </div>
          `;
        } else if (panel === 'plugins') {
          panelTitle.textContent = 'Extensions';
          panelContent.innerHTML = `
            <div style="padding: 12px; font-size: 12px; color: var(--text-muted);">
              Feather IDE Plugin System active.<br/>0 community plugins installed.
            </div>
          `;
        }
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.featherApp = new FeatherApp();
});
