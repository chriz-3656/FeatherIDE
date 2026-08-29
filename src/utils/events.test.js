import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from './events.js';

describe('EventEmitter', () => {
  it('should call listener when event is emitted', () => {
    const emitter = new EventEmitter();
    const callback = vi.fn();

    emitter.on('test', callback);
    emitter.emit('test', { data: 42 });

    expect(callback).toHaveBeenCalledWith({ data: 42 });
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should support multiple listeners on the same event', () => {
    const emitter = new EventEmitter();
    const callback1 = vi.fn();
    const callback2 = vi.fn();

    emitter.on('test', callback1);
    emitter.on('test', callback2);
    emitter.emit('test', 'payload');

    expect(callback1).toHaveBeenCalledWith('payload');
    expect(callback2).toHaveBeenCalledWith('payload');
  });

  it('should remove listener with off()', () => {
    const emitter = new EventEmitter();
    const callback = vi.fn();

    emitter.on('test', callback);
    emitter.off('test', callback);
    emitter.emit('test');

    expect(callback).not.toHaveBeenCalled();
  });

  it('should return unsubscribe function from on()', () => {
    const emitter = new EventEmitter();
    const callback = vi.fn();

    const unsub = emitter.on('test', callback);
    unsub();
    emitter.emit('test');

    expect(callback).not.toHaveBeenCalled();
  });

  it('should not throw when emitting event with no listeners', () => {
    const emitter = new EventEmitter();
    expect(() => emitter.emit('nonexistent')).not.toThrow();
  });

  it('should catch and log errors in listeners', () => {
    const emitter = new EventEmitter();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    emitter.on('test', () => { throw new Error('fail'); });
    emitter.emit('test');

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('should not affect other listeners when one throws', () => {
    const emitter = new EventEmitter();
    const callback2 = vi.fn();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    emitter.on('test', () => { throw new Error('fail'); });
    emitter.on('test', callback2);
    emitter.emit('test');

    expect(callback2).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
