import assert from 'node:assert/strict';
import test from 'node:test';
import { installSmoothWheel } from '../app/utils/smoothWheel.ts';

test('discrete wheel eases to its destination without an endless animation frame loop', () => {
  const handlers = new Map();
  const frames = new Map();
  let nextId = 0, time = 0, reduced = false, position = 0;
  class MockElement {}
  const body = new MockElement();
  const documentElement = Object.assign(new MockElement(), { scrollHeight: 3000, clientHeight: 800 });
  const doc = { body, documentElement, hidden: false, querySelector: () => null, addEventListener() {} };
  const win = {
    matchMedia: () => ({ matches: true }),
    get scrollY() { return position; },
    scrollTo: ({ top }) => { position = Math.round(top); },
    addEventListener: (name, callback) => handlers.set(name, callback),
  };
  const bindings = {
    window: win, document: doc, HTMLElement: MockElement,
    requestAnimationFrame: cb => { frames.set(++nextId, cb); return nextId; },
    cancelAnimationFrame: id => frames.delete(id),
  };
  const previous = Object.fromEntries(Object.keys(bindings).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k,v] of Object.entries(bindings)) Object.defineProperty(globalThis, k, { value:v, configurable:true, writable:true });
  try {
    installSmoothWheel(() => reduced);
    const emit = (deltaY, extra = {}) => {
      const event = { deltaY, deltaMode: 0, deltaX: 0, cancelable: true, defaultPrevented: false,
        composedPath: () => [body], preventDefault() { this.defaultPrevented = true; }, ...extra };
      handlers.get('wheel')(event);
      return event.defaultPrevented;
    };
    const tick = () => {
      const current = [...frames.values()];
      frames.clear();
      time += 8.33; // 120 Hz, with integer browser scroll positions
      current.forEach(cb => cb(time));
    };
    const drain = () => {
      for (let i = 0; i < 200 && frames.size; i++) tick();
      assert.equal(frames.size, 0, 'animation must terminate');
    };
    assert.equal(emit(240), true);
    tick();
    assert.ok(position > 0 && position < 240);
    drain();
    assert.ok(Math.abs(position - 240) <= 1);
    assert.equal(emit(240), true);
    tick();
    handlers.get('keydown')();
    assert.equal(frames.size, 0);
    assert.equal(emit(240, {ctrlKey:true}), false);
    assert.equal(emit(15), false);
    reduced = true;
    assert.equal(emit(240), false);
    reduced = false;
    assert.equal(emit(10000), true);
    drain();
    assert.ok(Math.abs(position - 2200) <= 1, 'clamp at document end');
  } finally {
    for (const [k, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, k, descriptor);
      else delete globalThis[k];
    }
  }
});
