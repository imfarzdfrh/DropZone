/** Scroll entrances and pointer lighting, loaded only in the browser.
 * Static content is never hidden before hydration. No animation dependencies. */
export default defineNuxtPlugin((nuxtApp) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const selectors = [
    '.dz-service-strip > div',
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
    '.order-summary',
    '.standard-hero > h1',
    '.standard-hero > p',
  ].join(', ');

  const watched = new WeakSet<Element>();
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        element.classList.add('dz-revealed', 'dz-reveal-play');
        // Remove fill-mode after the entrance so card hover transforms remain interactive.
        const finish = (event: AnimationEvent) => {
          if (event.target !== element) return;
          element.classList.remove('dz-reveal-play');
          element.removeEventListener('animationend', finish);
        };
        element.addEventListener('animationend', finish);
        reveal.unobserve(element);
      }
    },
    { threshold: 0.06, rootMargin: '0px 0px -12px 0px' },
  );

  let frame = 0;
  const scan = () => {
    frame = 0;
    document.querySelectorAll<HTMLElement>(selectors).forEach((element) => {
      if (watched.has(element)) return;
      watched.add(element);
      const siblings = element.parentElement?.children;
      const index = siblings ? Array.prototype.indexOf.call(siblings, element) : 0;
      element.style.setProperty('--dz-stagger', `${Math.min(index % 5, 4) * 65}ms`);
      reveal.observe(element);
    });
  };
  const scheduleScan = () => {
    if (!frame) frame = requestAnimationFrame(scan);
  };

  nuxtApp.hook('app:mounted', () => {
    scan();
    const mutations = new MutationObserver(scheduleScan);
    mutations.observe(document.body, { childList: true, subtree: true });
    nuxtApp.hook('page:finish', scheduleScan);

    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let pointerFrame = 0;
      let hovered: HTMLElement | null = null;
      let x = 0;
      let y = 0;
      document.addEventListener(
        'pointermove',
        (event) => {
          const target = (event.target as Element | null)?.closest<HTMLElement>(
            '.dz-hero, .catalog-product',
          );
          if (!target) return;
          hovered = target;
          x = event.clientX;
          y = event.clientY;
          if (pointerFrame) return;
          pointerFrame = requestAnimationFrame(() => {
            pointerFrame = 0;
            if (!hovered?.isConnected) return;
            const rect = hovered.getBoundingClientRect();
            hovered.style.setProperty('--dz-pointer-x', `${x - rect.left}px`);
            hovered.style.setProperty('--dz-pointer-y', `${y - rect.top}px`);
          });
        },
        { passive: true },
      );
    }
  });
});
