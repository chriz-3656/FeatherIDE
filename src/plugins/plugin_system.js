import { eventBus } from '../utils/events.js';

export class PluginSystem {
  constructor() {
    this.plugins = new Map();
    this.hooks = new Map();
    this.init();
  }

  init() {
    eventBus.on('tab:opened', (tab) => this.triggerHook('onFileOpen', tab));
    eventBus.on('file:saveActiveRequest', (data) => this.triggerHook('onBeforeSave', data));
    eventBus.on('agent:streamChunk', (chunk) => this.triggerHook('onAiStream', chunk));
  }

  registerPlugin(manifest, pluginFn) {
    if (this.plugins.has(manifest.id)) {
      console.warn(`Plugin ${manifest.id} already registered.`);
      return;
    }

    const context = {
      manifest,
      registerHook: (hookName, callback) => this.registerHook(manifest.id, hookName, callback),
      emitEvent: (event, data) => eventBus.emit(event, data)
    };

    try {
      pluginFn(context);
      this.plugins.set(manifest.id, { manifest, context, active: true });
      console.log(`Plugin loaded successfully: ${manifest.name} v${manifest.version}`);
    } catch (e) {
      console.error(`Failed to register plugin ${manifest.id}:`, e);
    }
  }

  registerHook(pluginId, hookName, callback) {
    if (!this.hooks.has(hookName)) {
      this.hooks.set(hookName, []);
    }
    this.hooks.get(hookName).push({ pluginId, callback });
  }

  triggerHook(hookName, payload) {
    if (!this.hooks.has(hookName)) return;
    for (const hook of this.hooks.get(hookName)) {
      try {
        hook.callback(payload);
      } catch (err) {
        console.error(`Plugin ${hook.pluginId} error in hook ${hookName}:`, err);
      }
    }
  }
}

export const pluginSystem = new PluginSystem();
