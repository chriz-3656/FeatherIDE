import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';
import { DiffEngine } from '../ai/diff_engine.js';

export class DiffModalManager {
  constructor(editorManager) {
    this.editorManager = editorManager;
    this.modalEl = null;
    this.currentEdit = null;
    this.bindEvents();
  }

  bindEvents() {
    eventBus.on('diff:requestApproval', (edit) => {
      this.showModal(edit);
    });
  }

  showModal(edit) {
    this.currentEdit = edit;
    const originalContent = this.editorManager ? this.editorManager.getValue() : '';
    const diffLines = DiffEngine.computeLineDiff(originalContent, edit.proposedContent);

    if (this.modalEl) this.modalEl.remove();

    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal-backdrop';
    this.modalEl.innerHTML = `
      <div class="modal-content" style="width: 780px;">
        <div class="modal-header">
          <span>AI Proposed Edits - ${edit.filePath}</span>
          <button id="close-diff-modal" class="btn-icon">${getIcon('close')}</button>
        </div>

        <div class="modal-body" style="padding: 0;">
          <div style="background-color: #09090b; font-family: var(--font-mono); font-size: 12px; padding: 12px; max-height: 450px; overflow-y: auto;">
            ${diffLines.map(line => {
              let bg = 'transparent';
              let color = 'var(--text-secondary)';
              let prefix = ' ';
              if (line.type === 'added') {
                bg = 'rgba(52, 211, 153, 0.15)';
                color = 'var(--status-success)';
                prefix = '+';
              } else if (line.type === 'removed') {
                bg = 'rgba(248, 113, 113, 0.15)';
                color = 'var(--status-error)';
                prefix = '-';
              }
              return `<div style="background-color: ${bg}; color: ${color}; white-space: pre-wrap; padding: 2px 8px;"><span style="user-select: none; opacity: 0.6; display: inline-block; width: 24px;">${prefix}</span>${this.escapeHtml(line.content || '')}</div>`;
            }).join('')}
          </div>
        </div>

        <div style="padding: 12px; border-top: 1px solid var(--border-subtle); display: flex; justify-content: flex-end; gap: 8px; background-color: var(--bg-sidebar);">
          <button id="reject-edit-btn" class="btn-danger">Reject Changes</button>
          <button id="approve-edit-btn" class="btn-primary">Approve & Apply to File</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.modalEl);

    this.modalEl.querySelector('#close-diff-modal').addEventListener('click', () => this.hideModal());
    this.modalEl.querySelector('#reject-edit-btn').addEventListener('click', () => this.hideModal());

    this.modalEl.querySelector('#approve-edit-btn').addEventListener('click', () => {
      eventBus.emit('file:applyApprovedEdit', {
        filePath: edit.filePath,
        content: edit.proposedContent
      });
      this.hideModal();
    });
  }

  hideModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  }

  escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
