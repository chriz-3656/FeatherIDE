# Feather IDE - System Architecture Document

Feather IDE is a lightweight, AI-native desktop IDE designed to offer native performance, clean aesthetics, and deep AI agent integration without the heavy resource footprint of React or Electron.

## 1. Stack Overview

- **Frontend**: Standard HTML5, CSS3 (Flat Dark Slate Theme tokens), ES Modules (Vanilla JS).
- **Editor**: Monaco Editor with fallback and custom syntax themes.
- **Terminal**: xterm.js integrated with native OS shell PTY via `portable-pty`.
- **Backend**: Tauri v2 in Rust (`tokio`, `serde`, `tauri-plugin-fs`, `tauri-plugin-shell`).
- **AI Agent Bridge**: Hidden PTY adapter interfacing directly with the **Antigravity CLI (`agy`)**.

## 2. Key Architectural Components

```
┌────────────────────────────────────────────────────────────────────────┐
│                          Feather IDE Frontend                          │
│ ┌──────────────┐ ┌──────────────┐ ┌───────────────┐ ┌────────────────┐ │
│ │ Monaco Editor│ │ Tab Manager  │ │ AI Chat Panel │ │ Command Palette│ │
│ └──────┬───────┘ └──────┬───────┘ └───────┬───────┘ └───────┬────────┘ │
│        │                │                 │                 │          │
│ ───────┴────────────────┴─────────────────┴─────────────────┴───────── │
│                       EventEmitter Pub/Sub Event Bus                   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Tauri IPC Bridge (invoke / listen)
┌───────────────────────────────────▼────────────────────────────────────┐
│                           Tauri v2 Rust Backend                        │
│ ┌────────────────┐ ┌───────────────────┐ ┌──────────────────────────┐ │
│ │ FS Commands    │ │ Git CLI Commands  │ │ Native PTY Terminal      │ │
│ └────────────────┘ └───────────────────┘ └──────────────────────────┘ │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ Agent Bridge Adapter Trait -> Antigravity CLI Adapter (agy PTY)     │ │
│ └────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

## 3. Mandatory AI Safety & Diff Protocol

To guarantee developer safety:
1. User enters prompt in AI Chat.
2. `ContextCollector` packages workspace root, active file, selection, and open files.
3. Hidden Antigravity CLI adapter runs `agy` in PTY and streams response chunks to UI.
4. `DiffEngine` extracts proposed code changes and opens the **Diff Approval Modal**.
5. Code edits are **never** silently written to disk. The user must click **Approve & Apply** to mutate files.
