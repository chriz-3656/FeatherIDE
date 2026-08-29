import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsManager } from './settings.js';

describe('SettingsManager', () => {
  let manager;

  beforeEach(() => {
    // Mock localStorage
    const storage = {};
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key) => storage[key] || null),
      setItem: vi.fn((key, value) => { storage[key] = value; }),
      removeItem: vi.fn((key) => { delete storage[key]; }),
    });

    manager = new SettingsManager();
  });

  it('should return default settings', () => {
    expect(manager.get('fontSize')).toBe(13);
    expect(manager.get('tabSize')).toBe(2);
    expect(manager.get('theme')).toBe('dark-slate');
    expect(manager.get('agentCliPath')).toBe('agy');
  });

  it('should set and get a value', () => {
    manager.set('fontSize', 16);
    expect(manager.get('fontSize')).toBe(16);
  });

  it('should save to localStorage when setting', () => {
    manager.set('fontSize', 20);
    expect(localStorage.setItem).toHaveBeenCalled();
  });

  it('should return all settings with getAll()', () => {
    const all = manager.getAll();
    expect(all).toHaveProperty('fontSize');
    expect(all).toHaveProperty('tabSize');
    expect(all).toHaveProperty('theme');
    expect(all).toHaveProperty('fontFamily');
  });

  it('should update multiple settings with updateAll()', () => {
    manager.updateAll({ fontSize: 18, tabSize: 4 });
    expect(manager.get('fontSize')).toBe(18);
    expect(manager.get('tabSize')).toBe(4);
    // Other defaults should remain
    expect(manager.get('theme')).toBe('dark-slate');
  });
});
