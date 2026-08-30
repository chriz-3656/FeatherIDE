import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { eventBus } from '../utils/events.js';
import { settings } from '../settings/settings.js';

export class TerminalManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.term = null;
    this.fitAddon = null;
    this.commandHistory = [];
    this.historyIndex = -1;
    this.currentLine = '';
    this.cwd = '~';
    this.init();
  }

  init() {
    this.setupXterm();
  }

  setupXterm() {
    if (this.term || !this.containerEl) return;

    try {
      this.term = new Terminal({
        fontFamily: settings.get('fontFamily'),
        fontSize: settings.get('terminalFontSize') || 14,
        theme: {
          background: '#09090b',
          foreground: '#f4f4f5',
          cursor: '#818cf8',
          cursorAccent: '#09090b',
          selectionBackground: '#27272a',
          selectionForeground: '#f4f4f5',
          black: '#18181b',
          red: '#f87171',
          green: '#34d399',
          yellow: '#fbbf24',
          blue: '#6366f1',
          magenta: '#c084fc',
          cyan: '#38bdf8',
          white: '#f4f4f5',
          brightBlack: '#3f3f46',
          brightRed: '#fca5a5',
          brightGreen: '#6ee7b7',
          brightYellow: '#fde68a',
          brightBlue: '#a5b4fc',
          brightMagenta: '#d8b4fe',
          brightCyan: '#7dd3fc',
          brightWhite: '#ffffff'
        },
        cursorBlink: true,
        cursorStyle: 'bar',
        rows: 14,
        cols: 80,
        allowProposedApi: true
      });

      this.fitAddon = new FitAddon();
      this.term.loadAddon(this.fitAddon);

      this.containerEl.innerHTML = '';
      this.term.open(this.containerEl);

      // Wait for DOM to settle, then fit
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.fitAddon.fit();
        });
      });

      // Welcome message
      this.term.writeln('\x1b[1;36m  ____ _____ _   _ _____ ____  _     ___ _   _ _____ ____  \x1b[0m');
      this.term.writeln('\x1b[1;36m |  _ \\_ _| \\ | |_   _|  _ \\| |   |_ _| \\ | | ____|  _ \\ \x1b[0m');
      this.term.writeln('\x1b[1;36m | |_) | ||  \\| | | | | |_) | |    | ||  \\| |  _| | | | |\x1b[0m');
      this.term.writeln('\x1b[1;36m |  __/| || |\\  | | | |  __/| |___ | || |\\  | |___| |_| |\x1b[0m');
      this.term.writeln('\x1b[1;36m |_|  |___|_| \\_| |_| |_|   |_____|___|_| \\_|_____|____/ \x1b[0m');
      this.term.writeln('');
      this.term.writeln('\x1b[90m  Web Terminal \u2022 Type "help" for available commands\x1b[0m');
      this.term.writeln('');

      this.writePrompt();

      // Handle keyboard input
      this.term.onData((data) => {
        if (window.__TAURI_INTERNALS__) {
          window.__TAURI_INTERNALS__.invoke('pty_write', { data });
        } else {
          this.handleWebInput(data);
        }
      });

      // Listen for focus events
      this.term.onRender(() => {
        // Auto-scroll on new content
      });

      eventBus.emit('terminal:ready');
    } catch (err) {
      console.error('Terminal init failed:', err);
      // Fallback: plain textarea terminal
      this.setupFallbackTerminal();
    }
  }

  setupFallbackTerminal() {
    this.containerEl.innerHTML = '';
    const textarea = document.createElement('textarea');
    textarea.style.cssText = `
      width: 100%; height: 100%; background: #09090b; color: #f4f4f5;
      font-family: var(--font-mono); font-size: 13px; padding: 8px;
      border: none; outline: none; resize: none;
    `;
    textarea.value = 'Feather IDE Terminal (fallback mode)\n> ';
    textarea.spellcheck = false;
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const lines = textarea.value.split('\n');
        const lastLine = lines[lines.length - 1].replace('> ', '');
        const output = this.executeCommand(lastLine);
        textarea.value += '\n' + output + '\n> ';
        textarea.scrollTop = textarea.scrollHeight;
      }
    });
    this.containerEl.appendChild(textarea);
    textarea.focus();
  }

  handleWebInput(data) {
    if (!this.term) return;

    if (data === '\r') {
      // Enter - execute command
      const cmd = this.currentLine.trim();
      this.term.writeln('');

      if (cmd) {
        this.commandHistory.push(cmd);
        this.historyIndex = this.commandHistory.length;

        if (cmd === 'clear' || cmd === 'cls') {
          this.term.clear();
          this.term.write('\x1b[2J\x1b[H');
        } else {
          const output = this.executeCommand(cmd);
          if (output) {
            this.term.writeln(output);
          }
        }
      }

      this.currentLine = '';
      this.writePrompt();
    } else if (data === '\u007F' || data === '\b') {
      // Backspace
      if (this.currentLine.length > 0) {
        this.currentLine = this.currentLine.slice(0, -1);
        this.term.write('\b \b');
      }
    } else if (data === '\x1b[A') {
      // Arrow up - history
      if (this.historyIndex > 0) {
        this.historyIndex--;
        this.clearLine();
        this.currentLine = this.commandHistory[this.historyIndex];
        this.term.write(this.currentLine);
      }
    } else if (data === '\x1b[B') {
      // Arrow down - history
      if (this.historyIndex < this.commandHistory.length - 1) {
        this.historyIndex++;
        this.clearLine();
        this.currentLine = this.commandHistory[this.historyIndex];
        this.term.write(this.currentLine);
      } else {
        this.historyIndex = this.commandHistory.length;
        this.clearLine();
        this.currentLine = '';
      }
    } else if (data === '\x1b[C') {
      // Arrow right - ignore
    } else if (data === '\x1b[D') {
      // Arrow left - ignore
    } else if (data === '\x03') {
      // Ctrl+C
      this.term.writeln('^C');
      this.currentLine = '';
      this.writePrompt();
    } else if (data === '\x0c') {
      // Ctrl+L - clear
      this.term.write('\x1b[2J\x1b[H');
      this.writePrompt();
    } else if (data >= ' ') {
      // Printable character
      this.currentLine += data;
      this.term.write(data);
    }
  }

  clearLine() {
    for (let i = 0; i < this.currentLine.length; i++) {
      this.term.write('\b \b');
    }
  }

  writePrompt() {
    this.term.write(`\x1b[1;36m${this.cwd}\x1b[0m \x1b[1;37m$\x1b[0m `);
  }

  executeCommand(cmd) {
    const parts = cmd.split(/\s+/);
    const command = parts[0];
    const args = parts.slice(1);

    switch (command) {
      case 'help':
        return [
          '\x1b[1;33mAvailable commands:\x1b[0m',
          '  help          Show this help message',
          '  echo [text]   Print text to terminal',
          '  date          Show current date/time',
          '  whoami        Show current user',
          '  pwd           Print working directory',
          '  ls            List directory contents',
          '  cat [file]    Show file contents',
          '  clear         Clear the terminal',
          '  history       Show command history',
          '  version       Show Feather IDE version',
          '  neofetch      Show system info',
          '',
          '\x1b[90mTip: Use arrow keys for command history\x1b[0m'
        ].join('\n');

      case 'echo':
        return args.join(' ');

      case 'date':
        return new Date().toString();

      case 'whoami':
        return 'feather-user';

      case 'pwd':
        return '/home/feather-user';

      case 'ls':
        return [
          '\x1b[1;34msrc/\x1b[0m          \x1b[1;34mdocs/\x1b[0m         \x1b[1;34m.github/\x1b[0m',
          '\x1b[1;34msrc-tauri/\x1b[0m    \x1b[1;34mscripts/\x1b[0m      package.json',
          'vite.config.js    index.html       .gitignore',
          'README.md         tsconfig.json    package-lock.json'
        ].join('\n');

      case 'cat':
        if (args[0] === 'package.json') {
          return '{\n  "name": "feather-ide",\n  "version": "0.1.0",\n  "private": true\n}';
        }
        return args[0] ? `cat: ${args[0]}: No such file or directory` : 'cat: missing operand';

      case 'clear':
      case 'cls':
        return '';

      case 'history':
        return this.commandHistory.map((c, i) => `  ${i + 1}  ${c}`).join('\n') || 'No history';

      case 'version':
        return 'Feather IDE v0.2.0 (AI-Native Desktop IDE)';

      case 'neofetch':
        return [
          '\x1b[1;36m        .--.        \x1b[0m  \x1b[1;33mfeather-user\x1b[0m@\x1b[1;33mfeather-ide\x1b[0m',
          '\x1b[1;36m       |o_o |       \x1b[0m  ─────────────────────',
          '\x1b[1;36m       |:_/ |       \x1b[0m  \x1b[1;33mOS:\x1b[0m Feather IDE Web',
          '\x1b[1;36m      //   \\ \\      \x1b[0m  \x1b[1;33mShell:\x1b[0m Web Terminal',
          '\x1b[1;36m     (|     | )     \x1b[0m  \x1b[1;33mTerminal:\x1b[0m xterm.js',
          '\x1b[1;36m    /\'\\_   _/`\\    \x1b[0m  \x1b[1;33mEditor:\x1b[0m Monaco',
          '\x1b[1;36m    \\___)=(___/    \x1b[0m  \x1b[1;33mTheme:\x1b[0m Flat Dark Slate'
        ].join('\n');

      case 'exit':
        return '\x1b[33mCannot exit web terminal\x1b[0m';

      case 'mkdir':
      case 'touch':
      case 'rm':
      case 'mv':
      case 'cp':
        return `\x1b[33m${command}: operation not available in web mode\x1b[0m`;

      case 'git':
        if (args[0] === 'status') {
          return [
            'On branch \x1b[1;32mmain\x1b[0m',
            'nothing to commit, working tree clean'
          ].join('\n');
        }
        if (args[0] === 'log') {
          return [
            '\x1b[33m8c68ee9\x1b[0m fix: add missing tauri::Emitter import',
            '\x1b[33m94be739\x1b[0m fix: wire all IDE features',
            '\x1b[33m6b86979\x1b[0m feat: add Tauri desktop build CI/CD',
            '\x1b[33mb4b8d5d\x1b[0m fix: fix Monaco/xterm loading'
          ].join('\n');
        }
        return `git: '${args[0] || ''}' is not a git command`;

      default:
        return `\x1b[31mcommand not found: ${command}\x1b[0m`;
    }
  }

  fit() {
    if (this.fitAddon && this.term) {
      try {
        this.fitAddon.fit();
      } catch (e) {
        // Ignore fit errors during layout
      }
    }
  }

  dispose() {
    if (this.term) {
      this.term.dispose();
      this.term = null;
    }
  }
}
