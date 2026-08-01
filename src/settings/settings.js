/**
 * Feather IDE Configuration & Settings Manager
 */
const DEFAULT_SETTINGS = {
  theme: 'dark-slate',
  fontSize: 13,
  fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
  tabSize: 2,
  wordWrap: 'off',
  autoSave: 'afterDelay',
  autoSaveDelay: 1000,
  agentCliPath: 'agy',
  agentModel: 'default',
  terminalShell: 'powershell.exe',
  terminalFontSize: 12
};

export class SettingsManager {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.load();
  }

  load() {
    try {
      const stored = localStorage.getItem('feather_settings');
      if (stored) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Failed to load settings from localStorage, using defaults:', e);
    }
  }

  save() {
    try {
      localStorage.setItem('feather_settings', JSON.stringify(this.settings));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  }

  get(key) {
    return this.settings[key];
  }

  set(key, value) {
    this.settings[key] = value;
    this.save();
  }

  getAll() {
    return { ...this.settings };
  }

  updateAll(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.save();
  }
}

export const settings = new SettingsManager();
