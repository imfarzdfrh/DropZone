/** Ease discrete mouse-wheel scrolling without replacing native touch/trackpad scrolling. */
export function installSmoothWheel(reducedMotion: () => boolean) {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0;
  let target = 0;
  let lastPosition = 0;
  let lastTime = 0;

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  };

  const limit = () => Math.max(0,
    document.documentElement.scrollHeight - document.documentElement.clientHeight);
  const clamp = (value: number) => Math.min(limit(), Math.max(0, value));

  const step = (time: number) => {
    frame = 0;
    const position = window.scrollY;
    // Do not fight anchors, browser restoration, or another input method.
    if (reducedMotion() || !finePointer.matches || document.hidden
      || Math.abs(position - lastPosition) > 2) {
      stop();
      return;
    }
    target = clamp(target);
    const remaining = target - position;
    const elapsed = lastTime ? Math.max(1, Math.min(time - lastTime, 50)) : 16.7;
    lastTime = time;
    const distance = Math.min(Math.abs(remaining), Math.max(1, Math.abs(remaining) * (1 - Math.exp(-elapsed / 85))));
    const next = Math.abs(remaining) <= 1.5 ? target : position + Math.sign(remaining) * distance;
    // Explicit instant writes prevent the CSS scroll-behavior from starting
    // a separate browser animation on every frame.
    window.scrollTo({ top: next, behavior: 'instant' });
    lastPosition = window.scrollY;
    if (Math.abs(target - lastPosition) > 1.5) frame = requestAnimationFrame(step);
    else stop();
  };

  const hasLocalScroll = (event: WheelEvent) => {
    for (const node of event.composedPath()) {
      if (!(node instanceof HTMLElement)) continue;
      if (node === document.body || node === document.documentElement) break;
      if (node.matches('input, textarea, select, [contenteditable], [role="slider"], dialog, [role="dialog"], [data-native-scroll]')) return true;
      const style = getComputedStyle(node);
      if (/(auto|scroll|overlay)/.test(style.overflowY)
        && node.scrollHeight > node.clientHeight + 1) return true;
    }
    return false;
  };

  const wheel = (event: WheelEvent) => {
    // Pixel-mode, small or fractional deltas are typically precision
    // trackpads; leave them native. Browsers do not expose the device type.
    const discrete = event.deltaMode === 1 ||
      (event.deltaMode === 0 && Number.isInteger(event.deltaY) && Math.abs(event.deltaY) >= 80);
    if (!finePointer.matches || reducedMotion() || !event.cancelable
      || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey
      || event.altKey || !discrete || !event.deltaY || event.deltaX !== 0
      || document.querySelector('dialog[open], [aria-modal="true"]')
      || hasLocalScroll(event)) {
      stop();
      return;
    }
    const position = window.scrollY;
    if (frame && Math.abs(position - lastPosition) > 2) stop();
    const delta = event.deltaY * (event.deltaMode === 1 ? 32 : 1);
    const start = frame && Math.sign(target - position) === Math.sign(delta) ? target : position;
    const next = clamp(start + delta);
    if (Math.abs(next - position) < 1) {
      stop();
      return;
    }
    event.preventDefault();
    target = next;
    if (!frame) {
      lastPosition = position;
      lastTime = 0;
      frame = requestAnimationFrame(step);
    }
  };

  // Only install a non-passive wheel listener on fine-pointer devices.
  if (finePointer.matches) {
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('pointerdown', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    window.addEventListener('resize', stop, { passive: true });
    document.addEventListener('visibilitychange', stop);
  }
  return stop;
}
