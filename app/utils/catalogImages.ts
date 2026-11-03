/** Generic category artwork only; do not misrepresent it as a product photo. */
const artwork: Record<string, string> = {
  consoles: '/images/catalog/console.svg',
  monitors: '/images/catalog/monitor.svg',
  computers: '/images/catalog/pc.svg',
  peripherals: '/images/catalog/headset.svg',
  games: '/images/catalog/game.svg',
  digital: '/images/catalog/wallet.svg',
  furniture: '/images/catalog/chair.svg',
  vr: '/images/catalog/setup.svg',
}

export function catalogFallbackImage(categorySlug: string): string {
  return artwork[categorySlug] || '/images/catalog/setup.svg'
}
