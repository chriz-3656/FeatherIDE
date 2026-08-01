import { eventBus } from '../utils/events.js';
import { settings } from '../settings/settings.js';

export class AgentBridge {
  constructor(contextCollector) {
    this.contextCollector = contextCollector;
    this.isStreaming = false;
    this.unlistenStream = null;
  }

  async sendPrompt(userPrompt) {
    if (this.isStreaming) return;

    this.isStreaming = true;
    eventBus.emit('agent:statusChanged', { status: 'thinking', message: 'Gathering context...' });

    const fullPrompt = this.contextCollector.formatContextPrompt(userPrompt);

    // Stream start event
    eventBus.emit('agent:streamStart', { userPrompt });

    try {
      if (window.__TAURI_INTERNALS__) {
        const { invoke } = window.__TAURI_INTERNALS__;
        const { listen } = window.__TAURI_INTERNALS__;

        // Listen to live stream chunks from Tauri Rust PTY bridge
        this.unlistenStream = await listen('agent-stream', (event) => {
          eventBus.emit('agent:streamChunk', { chunk: event.payload.data });
        });

        const response = await invoke('run_agent_bridge', {
          prompt: fullPrompt,
          cliPath: settings.get('agentCliPath') || 'agy'
        });

        eventBus.emit('agent:streamEnd', { fullResponse: response });
      } else {
        // Fallback simulation mode for web dev server
        await this.simulateAgentStream(fullPrompt);
      }
    } catch (err) {
      console.error('Agent Bridge Error:', err);
      eventBus.emit('agent:error', { error: err.toString() });
    } finally {
      this.isStreaming = false;
      eventBus.emit('agent:statusChanged', { status: 'ready', message: 'Ready' });
    }
  }

  async simulateAgentStream(fullPrompt) {
    const mockChunks = [
      "I have analyzed your request and workspace context.\n\n",
      "Here is the proposed update for your active file:\n\n",
      "```javascript\n",
      "// Feather IDE - Optimized Module\n",
      "export function initializeFeatherApp() {\n",
      "  console.log('Feather IDE AI Agent Bridge active.');\n",
      "  return true;\n",
      "}\n",
      "```\n\n",
      "Review the diff preview below and click **Approve & Apply** to commit changes to your file."
    ];

    let accumulated = '';
    for (const chunk of mockChunks) {
      await new Promise(r => setTimeout(r, 120));
      accumulated += chunk;
      eventBus.emit('agent:streamChunk', { chunk });
    }

    eventBus.emit('agent:streamEnd', { fullResponse: accumulated });
  }
}
