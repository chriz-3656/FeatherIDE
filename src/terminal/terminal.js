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
    this.init();
  }

  init() {
    this.setupXterm();
  }

  setupXterm() {
    if (this.term) return;

    this.term = new Terminal({
      fontFamily: settings.get('fontFamily'),
      fontSize: settings.get('terminalFontSize') || 12,
      theme: {
        background: '#09090b',
        foreground: '#f4f4f5',
        cursor: '#818cf8',
        selectionBackground: '#27272a',
        black: '#18181b',
        red: '#f87171',
        green: '#34d399',
        yellow: '#fbbf24',
        blue: '#6366f1',
        magenta: '#c084fc',
        cyan: '#38bdf8',
        white: '#f4f4f5'
      },
      cursorBlink: true,
      rows: 14
    });

    this.fitAddon = new FitAddon();
    this.term.loadAddon(this.fitAddon);

    this.containerEl.innerHTML = '';
    this.term.open(this.containerEl);
    this.fitAddon.fit();

    this.term.writeln('\x1b[1;36mFeather IDE Terminal Initialized\x1b[0m');
    this.term.writeln('Type shell commands below or interface with workspace tools.');
    this.term.write('\r\n$ ');

    this.term.onData((data) => {
      if (window.__TAURI_INTERNALS__) {
        window.__TAURI_INTERNALS__.invoke('pty_write', { data });
      } else {
        // Echo simulation in web fallback
        if (data === '\r') {
          this.term.write('\r\n$ ');
        } else if (data === '\u007F') {
          this.term.write('\b \b');
        } else {
          this.term.write(data);
        }
      }
    });

    if (window.__TAURI_INTERNALS__) {
      window.__TAURI_INTERNALS__.listen('pty-data', (event) => {
        this.term.write(event.payload.data);
      });
    }

    eventBus.emit('terminal:ready');
  }

  fit() {
    if (this.fitAddon) {
      this.fitAddon.fit();
    }
  }

  dispose() {
    if (this.term) {
      this.term.dispose();
      this.term = null;
    }
  }
}
