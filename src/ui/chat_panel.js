import { eventBus } from '../utils/events.js';
import { getIcon } from '../utils/icons.js';
import { DiffEngine } from '../ai/diff_engine.js';

export class ChatPanelManager {
  constructor(containerEl, agentBridge) {
    this.containerEl = containerEl;
    this.agentBridge = agentBridge;
    this.messages = [];
    this.currentStreamingMsgEl = null;
    this.currentStreamingText = '';
    this.status = 'ready'; // 'ready' | 'thinking' | 'error'
    this.init();
  }

  init() {
    this.render();
    this.bindEvents();
  }

  bindEvents() {
    // Status changes
    eventBus.on('agent:statusChanged', ({ status, message }) => {
      this.status = status || 'ready';
      this.updateStatusIndicator(message);
    });

    eventBus.on('agent:streamStart', ({ userPrompt }) => {
      this.addMessage({ author: 'You', type: 'user', content: userPrompt });
      this.currentStreamingText = '';
      this.currentStreamingMsgEl = this.addMessage({ author: 'Agent', type: 'agent', content: '...' });
    });

    eventBus.on('agent:streamChunk', ({ chunk }) => {
      this.currentStreamingText += chunk;
      if (this.currentStreamingMsgEl) {
        const contentEl = this.currentStreamingMsgEl.querySelector('.message-content');
        if (contentEl) {
          contentEl.innerHTML = this.formatMarkdown(this.currentStreamingText);
          // Auto-scroll
          const messagesEl = this.containerEl.querySelector('.ai-chat-messages');
          if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
        }
      }
    });

    eventBus.on('agent:streamEnd', ({ fullResponse }) => {
      if (this.currentStreamingMsgEl) {
        const contentEl = this.currentStreamingMsgEl.querySelector('.message-content');
        if (contentEl) {
          contentEl.innerHTML = this.formatMarkdown(fullResponse);
        }

        // Check if response contains file edits
        const edits = DiffEngine.extractFileEdits(fullResponse);
        if (edits.length > 0) {
          const stepCard = document.createElement('div');
          stepCard.className = 'ai-step-card';
          stepCard.innerHTML = `
            <div class="ai-step-title">${getIcon('check')} Proposed File Modification</div>
            <div style="font-size: 12px; color: var(--text-secondary);">
              Target: <code>${edits[0].filePath}</code>
            </div>
            <div class="ai-step-actions">
              <button class="btn-primary review-diff-btn">Review & Apply</button>
            </div>
          `;
          stepCard.querySelector('.review-diff-btn').addEventListener('click', () => {
            eventBus.emit('diff:requestApproval', edits[0]);
          });
          this.currentStreamingMsgEl.appendChild(stepCard);
        }
      }
      this.currentStreamingMsgEl = null;
    });

    eventBus.on('agent:error', ({ error }) => {
      this.addMessage({ author: 'System', type: 'error', content: `Error: ${error}` });
    });
  }

  updateStatusIndicator(message) {
    const dot = this.containerEl.querySelector('.status-dot');
    const label = this.containerEl.querySelector('.status-label');
    if (!dot) return;

    dot.className = 'status-dot';
    if (this.status === 'thinking') {
      dot.classList.add('busy');
      if (label) label.textContent = message || 'Thinking...';
    } else if (this.status === 'error') {
      dot.classList.add('error');
      if (label) label.textContent = message || 'Error';
    } else {
      if (label) label.textContent = message || 'Ready';
    }
  }

  addMessage({ author, type, content }) {
    const messagesEl = this.containerEl.querySelector('.ai-chat-messages');
    if (!messagesEl) return null;

    const msgEl = document.createElement('div');
    msgEl.className = `chat-message ${type}`;
    msgEl.innerHTML = `
      <div class="message-author">
        ${type === 'agent' ? getIcon('bot') : ''}
        <span>${author}</span>
      </div>
      <div class="message-content">${this.formatMarkdown(content)}</div>
    `;
    messagesEl.appendChild(msgEl);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return msgEl;
  }

  formatMarkdown(text) {
    if (!text) return '';
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Format ```code``` blocks
    html = html.replace(/```(\w+)?[\r\n]+([\s\S]*?)```/g, (match, lang, code) => {
      return `<pre><code>${code.trim()}</code></pre>`;
    });

    // Format `inline code`
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Bold
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    return html.replace(/\n/g, '<br/>');
  }

  render() {
    this.containerEl.innerHTML = `
      <div class="ai-chat-header">
        <div class="ai-status-indicator">
          <span class="status-dot"></span>
          <span class="status-label">Ready</span>
        </div>
        <button id="clear-chat-btn" class="btn-icon" title="Clear Conversation">${getIcon('refresh')}</button>
      </div>

      <div class="ai-chat-messages">
        <div class="chat-message agent">
          <div class="message-author">
            ${getIcon('bot')}
            <span>Agent</span>
          </div>
          <div class="message-content">
            Welcome to Feather IDE. Ask me to write, refactor, or test your code. I can propose edits that you review before applying.
          </div>
        </div>
      </div>

      <div class="ai-chat-input-wrapper">
        <textarea id="ai-user-prompt" class="chat-textarea" placeholder="Ask the AI agent..."></textarea>
        <div class="chat-input-controls">
          <span style="font-size: 11px; color: var(--text-muted);">Enter to send</span>
          <button id="send-ai-btn" class="btn-primary">${getIcon('play')} Send</button>
        </div>
      </div>
    `;

    const textarea = this.containerEl.querySelector('#ai-user-prompt');
    const sendBtn = this.containerEl.querySelector('#send-ai-btn');

    const handleSend = () => {
      const prompt = textarea.value.trim();
      if (prompt && this.agentBridge) {
        textarea.value = '';
        this.agentBridge.sendPrompt(prompt);
      }
    };

    sendBtn.addEventListener('click', handleSend);
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    this.containerEl.querySelector('#clear-chat-btn').addEventListener('click', () => {
      const messages = this.containerEl.querySelector('.ai-chat-messages');
      if (messages) messages.innerHTML = '';
      // Re-add welcome
      this.addMessage({ author: 'Agent', type: 'agent', content: 'Chat cleared. How can I help?' });
    });
  }
}
