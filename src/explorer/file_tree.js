import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';

export class FileTreeManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.rootPath = null;
    this.treeData = [];
    this.selectedPath = null;
  }

  setWorkspace(rootPath, treeData) {
    this.rootPath = rootPath;
    this.treeData = treeData;
    this.render();
  }

  render() {
    this.containerEl.innerHTML = '';

    if (!this.rootPath) {
      this.containerEl.innerHTML = `
        <div style="padding: 16px; text-align: center; color: var(--text-muted);">
          <p style="margin-bottom: 12px;">No workspace open</p>
          <button id="open-folder-btn" class="btn-primary">Open Folder</button>
        </div>
      `;
      const btn = this.containerEl.querySelector('#open-folder-btn');
      if (btn) {
        btn.addEventListener('click', () => eventBus.emit('workspace:openRequest'));
      }
      return;
    }

    const header = document.createElement('div');
    header.className = 'tree-header';
    header.style.cssText = 'padding: 8px 12px; font-weight: 600; font-size: 11px; text-transform: uppercase; color: var(--text-muted); display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle);';
    header.innerHTML = `
      <span>${this.rootPath.split(/[/\\]/).pop()}</span>
      <div style="display: flex; gap: 4px;">
        <button id="new-file-btn" title="New File" class="btn-icon">${getIcon('plus')}</button>
        <button id="refresh-tree-btn" title="Refresh" class="btn-icon">${getIcon('refresh')}</button>
      </div>
    `;

    header.querySelector('#new-file-btn').addEventListener('click', () => {
      eventBus.emit('workspace:newFileRequest', this.selectedPath || this.rootPath);
    });

    header.querySelector('#refresh-tree-btn').addEventListener('click', () => {
      eventBus.emit('workspace:refreshRequest');
    });

    this.containerEl.appendChild(header);

    const list = document.createElement('div');
    list.className = 'tree-list';
    this.renderNodes(this.treeData, list, 0);
    this.containerEl.appendChild(list);
  }

  renderNodes(nodes, parentEl, depth) {
    nodes.forEach(node => {
      const nodeEl = document.createElement('div');
      nodeEl.className = `tree-node ${node.path === this.selectedPath ? 'selected' : ''}`;
      nodeEl.style.paddingLeft = `${12 + depth * 14}px`;

      const isDir = node.isDir || node.is_dir;
      const iconHtml = isDir ? getIcon('folder') : getIcon('file');

      nodeEl.innerHTML = `
        <span class="tree-node-icon">${iconHtml}</span>
        <span class="tree-node-name">${node.name}</span>
      `;

      nodeEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedPath = node.path;
        this.render();

        if (!isDir) {
          eventBus.emit('file:openRequest', node.path);
        } else {
          node.expanded = !node.expanded;
          this.render();
        }
      });

      parentEl.appendChild(nodeEl);

      if (isDir && node.expanded && node.children) {
        this.renderNodes(node.children, parentEl, depth + 1);
      }
    });
  }
}
