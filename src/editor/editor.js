import { eventBus } from '../utils/events.js';
import { settings } from '../settings/settings.js';

export class EditorManager {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.monacoInstance = null;
    this.editor = null;
    this.models = new Map(); // path -> monaco model
    this.activePath = null;
    this.init();
  }

  async init() {
    try {
      // Attempt loading Monaco Editor dynamically or fallback to styled textarea editor if offline/CDN unavailable
      if (window.monaco) {
        this.monacoInstance = window.monaco;
        this.setupMonaco();
      } else {
        // Load monaco from npm package import or cdn loader
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs/loader.js';
        script.onload = () => {
          window.require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' } });
          window.require(['vs/editor/editor.main'], () => {
            this.monacoInstance = window.monaco;
            this.setupMonaco();
          });
        };
        script.onerror = () => {
          this.setupFallbackEditor();
        };
        document.head.appendChild(script);
      }
    } catch (err) {
      console.warn('Monaco load fallback active:', err);
      this.setupFallbackEditor();
    }
  }

  setupMonaco() {
    if (!this.monacoInstance || this.editor) return;

    // Define Dark Slate theme matching Feather IDE tokens
    this.monacoInstance.editor.defineTheme('feather-dark-slate', {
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

    this.editor = this.monacoInstance.editor.create(this.containerEl, {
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

  setupFallbackEditor() {
    this.containerEl.innerHTML = `
      <textarea id="feather-fallback-editor" style="
        width: 100%; height: 100%; background: #0d0d10; color: #f4f4f5;
        font-family: ${settings.get('fontFamily')}; font-size: ${settings.get('fontSize')}px;
        border: none; padding: 12px; resize: none; outline: none; line-height: 1.5;
      " placeholder="// Feather Editor Active"></textarea>
    `;
    const textarea = this.containerEl.querySelector('#feather-fallback-editor');
    textarea.addEventListener('input', () => {
      if (this.activePath) {
        eventBus.emit('editor:contentChanged', { path: this.activePath, content: textarea.value });
      }
    });
    this.fallbackTextarea = textarea;
    eventBus.emit('editor:ready');
  }

  openFile(path, content, language) {
    this.activePath = path;

    if (this.editor && this.monacoInstance) {
      let model = this.models.get(path);
      if (!model) {
        model = this.monacoInstance.editor.createModel(
          content,
          language,
          this.monacoInstance.Uri.file(path)
        );
        this.models.set(path, model);
      } else {
        model.setValue(content);
      }
      this.editor.setModel(model);
    } else if (this.fallbackTextarea) {
      this.fallbackTextarea.value = content;
    }
  }

  getValue() {
    if (this.editor) return this.editor.getValue();
    if (this.fallbackTextarea) return this.fallbackTextarea.value;
    return '';
  }

  setValue(val) {
    if (this.editor) this.editor.setValue(val);
    else if (this.fallbackTextarea) this.fallbackTextarea.value = val;
  }
}
