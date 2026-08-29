import * as monaco from 'monaco-editor';
import { eventBus } from '../utils/events.js';
import { settings } from '../settings/settings.js';

// Configure Monaco worker for Vite
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker();
  },
};

export class EditorManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.editor = null;
    this.models = new Map();
    this.activePath = null;
    this.init();
  }

  init() {
    this.setupMonaco();
  }

  setupMonaco() {
    if (this.editor) return;

    // Define Dark Slate theme matching Feather IDE tokens
    monaco.editor.defineTheme('feather-dark-slate', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', background: '0d0d10', foreground: 'f4f4f5' },
        { token: 'comment', foreground: '71717a', fontStyle: 'italic' },
        { token: 'keyword', foreground: '818cf8', fontStyle: 'bold' },
        { token: 'string', foreground: '34d399' },
        { token: 'number', foreground: 'fbbf24' },
        { token: 'type', foreground: '38bdf8' }
      ],
      colors: {
        'editor.background': '#0d0d10',
        'editor.foreground': '#f4f4f5',
        'editorLineNumber.foreground': '#3f3f46',
        'editorLineNumber.activeForeground': '#a1a1aa',
        'editorCursor.foreground': '#818cf8',
        'editor.selectionBackground': '#27272a',
        'editor.inactiveSelectionBackground': '#18181b',
        'editorIndentGuide.background': '#18181b',
        'editorIndentGuide.activeBackground': '#27272a'
      }
    });

    this.editor = monaco.editor.create(this.containerEl, {
      theme: 'feather-dark-slate',
      fontFamily: settings.get('fontFamily'),
      fontSize: settings.get('fontSize'),
      tabSize: settings.get('tabSize'),
      automaticLayout: true,
      minimap: { enabled: true },
      lineNumbers: 'on',
      scrollBeyondLastLine: false,
      renderLineHighlight: 'all'
    });

    this.editor.onDidChangeModelContent(() => {
      if (this.activePath) {
        const val = this.editor.getValue();
        eventBus.emit('editor:contentChanged', { path: this.activePath, content: val });
      }
    });

    this.editor.onDidChangeCursorPosition((e) => {
      eventBus.emit('editor:cursorChanged', {
        line: e.position.lineNumber,
        column: e.position.column
      });
    });

    eventBus.emit('editor:ready');
  }

  openFile(path, content, language) {
    this.activePath = path;

    if (this.editor) {
      let model = this.models.get(path);
      if (!model) {
        model = monaco.editor.createModel(
          content,
          language,
          monaco.Uri.file(path)
        );
        this.models.set(path, model);
      } else {
        model.setValue(content);
      }
      this.editor.setModel(model);
    }
  }

  getValue() {
    if (this.editor) return this.editor.getValue();
    return '';
  }

  setValue(val) {
    if (this.editor) this.editor.setValue(val);
  }
}
