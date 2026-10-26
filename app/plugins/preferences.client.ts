/** Browser-only accessibility preference; no server account or tracking service. */
export default defineNuxtPlugin(() => {
  try {
    document.documentElement.classList.toggle(
      'dz-reduced-motion',
      localStorage.getItem('dropzone-reduced-motion') === 'true',
    );
  } catch {
    // Browsers can block storage; the default design still works.
  }
});
