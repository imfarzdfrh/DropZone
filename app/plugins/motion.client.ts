/** Route-aware entrance effects and pointer lighting.
 * Reveals use IntersectionObserver. Mutations inspect only inserted subtrees;
 * moving the pointer does not repeatedly measure the same card. */
import { installSmoothWheel } from '~/utils/smoothWheel';

export default defineNuxtPlugin((nuxtApp) => {
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () => motionPreference.matches || document.documentElement.classList.contains('dz-reduced-motion');
  if (typeof IntersectionObserver === 'undefined') return;

  const selectors = [
    '.dz-service-strip > div',
    '.dz-home-sidecar-item',
    '.dz-product-spotlight',
    '.dz-hot-deals-copy',
    '.dz-live-grid > .dz-live-card',
    '.dz-live-heading',
    '.dz-live-filters',
    '.dz-pdp-panel',
    '.dz-pdp-related-heading',
    '.dz-live-specs',
    '.dzc-rec',
    '.dzcx-rec',
    '.dz-live-cart-line',
    '.dzc-section-header',
    '.dzc-recommend-head',
    '.dzcx-recommend-heading',
    '.dz-dash-stat',
    '.dz-dash-panel',
    '.dz-orders-v2-stats > article',
    '.dz-orders-v2-process',
    '.support-contact',
    '.support-faq',
    '.process-step',
    '.promise-band',
    '.process-faq',
    '.studio-system-report',
    '.dz-footer-brand',
    '.dz-footer-social',
    '.dz-section-heading',
    '.dz-category-tiles > a',
    '.dz-product-grid > .catalog-product',
    '.dz-digital-banner',
    '.dz-catalog-heading',
    '.dz-breadcrumb',
    '.dz-catalog-toolbar',
    '.dz-filters',
    '.dz-demo-note',
    '.account-panel',
    '.account-stat',
    '.cart-line',
    '.standard-hero > h1',
    '.standard-hero > p',
  ].join(', ');

  const watched = new WeakSet<Element>();
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        // A disconnected element may still have a pending observer notification.
        if (!element.isConnected) {
          reveal.unobserve(element);
          continue;
        }
        element.classList.add('dz-revealed');
        reveal.unobserve(element);
        if (reducedMotion() || element.contains(document.activeElement)) continue;
        element.classList.add('dz-reveal-play');
        const finish = (event: AnimationEvent) => {
          if (event.target !== element || event.animationName !== 'dz-item-arrive') return;
          element.classList.remove('dz-reveal-play');
          element.removeEventListener('animationend', finish);
          element.removeEventListener('animationcancel', finish);
        };
        element.addEventListener('animationend', finish);
        element.addEventListener('animationcancel', finish);
      }
    },
    { threshold: 0, rootMargin: '0px 0px 32px 0px' },
  );

  const observe = (element: HTMLElement) => {
    if (watched.has(element)) return;
    watched.add(element);
    // Only animate staggered peers (not unrelated headings or whole panels).
    const siblings = element.parentElement?.children;
    const index = siblings && element.matches('.catalog-product, .dz-live-card, .dz-category-tiles > a, .dz-dash-stat, .dz-home-sidecar-item, .process-step, .dzc-rec, .dzcx-rec')
      ? Array.prototype.indexOf.call(siblings, element) as number
      : 0;
    element.style.setProperty('--dz-stagger', `${Math.min(index % 4, 3) * 45}ms`);
    reveal.observe(element);
  };

  // Full-page scanning is performed only on mount and completed route changes.
  // Ordinary Vue child updates are limited to the newly inserted subtrees.
  const pending = new Set<ParentNode>();
  let scanFrame = 0;
  // Decorative 3D layers need not consume animation frames when the
  // entire hero is out of view; restore the same animations before re-entry.
  const ambientObserved = new WeakSet<HTMLElement>();
  const ambient = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        (entry.target as HTMLElement).classList.toggle(
          'dz-ambient-offscreen',
          !entry.isIntersecting,
        );
      }
    },
    { rootMargin: '80px 0px 80px 0px' },
  );
  const observeAmbient = (element: HTMLElement) => {
    if (ambientObserved.has(element)) return;
    ambientObserved.add(element);
    ambient.observe(element);
  };
  const scanRoot = (root: ParentNode) => {
    if (root instanceof HTMLElement) {
      if (root.matches(selectors)) observe(root);
      if (root.matches('.dz-showcase-hero')) observeAmbient(root);
    }
    root.querySelectorAll<HTMLElement>(selectors).forEach(observe);
    root.querySelectorAll<HTMLElement>('.dz-showcase-hero').forEach(observeAmbient);
  };
  const flush = () => {
    scanFrame = 0;
    const roots = [...pending];
    pending.clear();
    const rootSet = new Set(roots);
    for (const root of roots) {
      if (root instanceof Element && !root.isConnected) continue;
      // A scheduled full document scan or ancestor already covers this subtree.
      if (root instanceof Element) {
        if (rootSet.has(document)) continue;
        let parent = root.parentElement;
        let covered = false;
        while (parent) {
          if (rootSet.has(parent)) { covered = true; break; }
          parent = parent.parentElement;
        }
        if (covered) continue;
      }
      scanRoot(root);
    }
  };
  const enqueue = (root: ParentNode) => {
    pending.add(root);
    if (!scanFrame) scanFrame = requestAnimationFrame(flush);
  };

  nuxtApp.hook('app:mounted', () => {
    const stopWheel = installSmoothWheel(reducedMotion);
    nuxtApp.hook('page:start', stopWheel);
    // Keyboard focus must never wait for an entrance animation.
    document.addEventListener('focusin', (event) => {
      if (!(event.target instanceof Element)) return;
      for (let element: Element | null = event.target; element; element = element.parentElement) {
        element.classList.remove('dz-reveal-play');
      }
    });
    enqueue(document);
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) enqueue(node);
        }
        // Prevent detached, never-revealed elements from accumulating in the
        // IntersectionObserver over repeated product-filter/page transitions.
        for (const node of record.removedNodes) {
          if (!(node instanceof Element)) continue;
          // A move within the same document is not a removal. Keep its observers.
          if (node.isConnected) continue;
          if (node instanceof HTMLElement && ambientObserved.has(node)) {
            ambient.unobserve(node);
            ambientObserved.delete(node);
          }
          node.querySelectorAll<HTMLElement>('.dz-showcase-hero').forEach((el) => {
            if (ambientObserved.has(el)) {
              ambient.unobserve(el);
              ambientObserved.delete(el);
            }
          });
          if (node instanceof HTMLElement && watched.has(node)) {
            reveal.unobserve(node);
            if (!node.classList.contains('dz-revealed')) watched.delete(node);
          }
          node.querySelectorAll<HTMLElement>(selectors).forEach((element) => {
            if (watched.has(element)) {
              reveal.unobserve(element);
              if (!element.classList.contains('dz-revealed')) watched.delete(element);
            }
          });
        }
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    nuxtApp.hook('page:finish', () => enqueue(document));

    if (!reducedMotion() && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let pointerFrame = 0;
      let hovered: HTMLElement | null = null;
      let measured: HTMLElement | null = null;
      let bounds: DOMRect | null = null;
      let x = 0;
      let y = 0;
      const invalidateBounds = () => { bounds = null; };
      window.addEventListener('resize', invalidateBounds, { passive: true });
      window.addEventListener('scroll', invalidateBounds, { passive: true, capture: true });

      document.addEventListener(
        'pointermove',
        (event) => {
          // The current showcase hero has static background lighting. Its old
          // pointer variables are no longer consumed, so don't update them.
          const target = (event.target as Element | null)?.closest<HTMLElement>(
            '.catalog-product, .dz-hero:not(.dz-showcase-hero)',
          );
          if (!target) {
            hovered = null;
            measured = null;
            bounds = null;
            return;
          }
          hovered = target;
          x = event.clientX;
          y = event.clientY;
          if (pointerFrame) return;
          pointerFrame = requestAnimationFrame(() => {
            pointerFrame = 0;
            if (!hovered?.isConnected) {
              hovered = null;
              measured = null;
              bounds = null;
              return;
            }
            if (measured !== hovered || !bounds) {
              bounds = hovered.getBoundingClientRect();
              measured = hovered;
            }
            hovered.style.setProperty('--dz-pointer-x', `${x - bounds.left}px`);
            hovered.style.setProperty('--dz-pointer-y', `${y - bounds.top}px`);
          });
        },
        { passive: true },
      );
    }
  });
});
