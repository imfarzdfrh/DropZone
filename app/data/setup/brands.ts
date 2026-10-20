import type { SetupSlot } from '~/data/setup/parts';

/** Manufacturer / product-family facets, not an inventory claim. */
export interface SetupBrand {
  id: string;
  en: string;
  fa: string;
}

const brand = (id: string, en: string = id, fa: string = en): SetupBrand => ({ id, en, fa });
const demo = brand('demo', 'Demo / unbranded', 'نمونه / بدون برند');

/**
 * Known brands for each hardware category. A zero product count is expected
 * until real vendor-SKU data is connected.
 * On GPUs these are GPU chip vendors (not board partners); on CPUs the visible
 * "Ryzen" and "Core" labels describe product families, not extra companies.
 */
export const setupBrands: Record<SetupSlot, readonly SetupBrand[]> = {
  desk: [
    demo, brand('cougar', 'COUGAR'), brand('dxracer', 'DXRacer'),
    brand('secretlab', 'Secretlab'), brand('eureka', 'Eureka Ergonomic'),
    brand('thermaltake', 'Thermaltake'), brand('coolermaster', 'Cooler Master'),
  ],
  monitor: [
    demo, brand('asus', 'ASUS'), brand('msi', 'MSI'), brand('samsung', 'Samsung'),
    brand('lg', 'LG'), brand('aoc', 'AOC'), brand('acer', 'Acer'),
    brand('benq', 'BenQ'), brand('gigabyte', 'Gigabyte'), brand('viewsonic', 'ViewSonic'),
    brand('dell', 'Dell Alienware'),
  ],
  keyboard: [
    demo, brand('logitech', 'Logitech'), brand('razer', 'Razer'),
    brand('corsair', 'Corsair'), brand('steelseries', 'SteelSeries'),
    brand('hyperx', 'HyperX'), brand('keychron', 'Keychron'),
    brand('asus', 'ASUS'), brand('redragon', 'Redragon'),
  ],
  mouse: [
    demo, brand('logitech', 'Logitech'), brand('razer', 'Razer'),
    brand('steelseries', 'SteelSeries'), brand('hyperx', 'HyperX'),
    brand('glorious', 'Glorious'), brand('asus', 'ASUS'),
    brand('zowie', 'ZOWIE'), brand('corsair', 'Corsair'),
  ],
  case: [
    demo, brand('corsair', 'Corsair'), brand('nzxt', 'NZXT'),
    brand('lianli', 'Lian Li'), brand('coolermaster', 'Cooler Master'),
    brand('fractal', 'Fractal Design'), brand('thermaltake', 'Thermaltake'),
    brand('deepcool', 'DeepCool'), brand('asus', 'ASUS'),
    brand('msi', 'MSI'),
  ],
  motherboard: [
    brand('asus', 'ASUS'), brand('msi', 'MSI'),
    brand('gigabyte', 'Gigabyte'), brand('asrock', 'ASRock'),
    brand('biostar', 'BIOSTAR'),
  ],
  cpu: [
    brand('amd', 'AMD · Ryzen', 'ای‌ام‌دی · رایزن'),
    brand('intel', 'Intel · Core', 'اینتل · کور'),
  ],
  gpu: [
    brand('nvidia', 'NVIDIA · GeForce', 'انویدیا · جی‌فورس'),
    brand('amd', 'AMD · Radeon', 'ای‌ام‌دی · رادئون'),
    brand('intel', 'Intel · Arc', 'اینتل · آرک'),
  ],
  ram: [
    demo, brand('corsair', 'Corsair'), brand('kingston', 'Kingston'),
    brand('gskill', 'G.Skill'), brand('crucial', 'Crucial'),
    brand('teamgroup', 'TeamGroup'), brand('adata', 'ADATA'),
    brand('patriot', 'Patriot'),
  ],
  psu: [
    demo, brand('corsair', 'Corsair'), brand('seasonic', 'Seasonic'),
    brand('coolermaster', 'Cooler Master'), brand('bequiet', 'be quiet!'),
    brand('msi', 'MSI'), brand('asus', 'ASUS'),
    brand('thermaltake', 'Thermaltake'),
  ],
  cooler: [
    demo, brand('noctua', 'Noctua'), brand('deepcool', 'DeepCool'),
    brand('coolermaster', 'Cooler Master'), brand('thermalright', 'Thermalright'),
    brand('corsair', 'Corsair'), brand('nzxt', 'NZXT'),
    brand('bequiet', 'be quiet!'), brand('arctic', 'ARCTIC'),
  ],
  storage: [
    demo, brand('samsung', 'Samsung'), brand('western-digital', 'Western Digital'),
    brand('kingston', 'Kingston'), brand('crucial', 'Crucial'),
    brand('seagate', 'Seagate'), brand('lexar', 'Lexar'),
    brand('adata', 'ADATA'),
  ],
};

export function brandsForSlot(slot: SetupSlot): readonly SetupBrand[] {
  return setupBrands[slot];
}

export function setupBrandLabel(slot: SetupSlot, brandId: string, fa: boolean): string {
  const match = setupBrands[slot].find((item) => item.id === brandId);
  return (fa ? match?.fa : match?.en) ?? brandId;
}

/** Pure filtering keeps compatibility ranking from the existing recommender. */
export function filterByBrand<T extends { part: { brand: string } }>(
  entries: readonly T[], brandId: string,
): T[] {
  return brandId === 'all' ? [...entries] : entries.filter((entry) => entry.part.brand === brandId);
}
