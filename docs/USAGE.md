# Feather IDE - User Guide

## Installation & Setup

1. Prerequisites: Node.js 18+, Rust toolchain (Cargo/Rustc).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run dev server:
   ```bash
   npm run tauri dev
   ```

## Key Shortcuts

| Action | Shortcut |
| --- | --- |
| Command Palette | `Ctrl+P` or `Ctrl+Shift+P` |
| Save Active File | `Ctrl+S` |
| Open Folder | `Ctrl+O` |
| Toggle Integrated Terminal | `Ctrl+\`` |
| Settings | `Ctrl+,` |

## AI Agent Integration

1. Type your prompt in the right-side AI Chat panel.
2. The agent will gather workspace context and stream output in real-time.
3. If code edits are proposed, click **Review & Approve Edits** to inspect line-by-line diffs before applying.
