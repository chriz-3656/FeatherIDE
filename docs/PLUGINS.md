# Feather IDE - Plugin Development Guide

Feather IDE features an event-driven plugin system.

## Example Plugin

```javascript
import { pluginSystem } from './src/plugins/plugin_system.js';

pluginSystem.registerPlugin({
  id: 'my-custom-extension',
  name: 'Custom Extension',
  version: '1.0.0'
}, (ctx) => {
  ctx.registerHook('onFileOpen', (file) => {
    console.log('File opened:', file.path);
  });

  ctx.registerHook('onBeforeSave', (file) => {
    console.log('Saving file:', file.path);
  });
});
```
