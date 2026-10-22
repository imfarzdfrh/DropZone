import type { SetupPart, SetupSlot } from '~/data/setup/parts';

/** Curated demo-only specifications; never imply live manufacturer verification. */
export interface SetupSpec {
  enLabel: string;
  faLabel: string;
  enValue: string;
  faValue: string;
}

const spec = (
  enLabel: string, faLabel: string, enValue: string | number, faValue: string | number = enValue,
): SetupSpec => ({
  enLabel, faLabel, enValue: String(enValue), faValue: String(faValue),
});

const labels: Record<SetupSlot, Array<[string, string]>> = {
  monitor: [['Screen size', 'اندازه نمایشگر'], ['Resolution', 'رزولوشن'], ['Refresh rate', 'نرخ نوسازی']],
  keyboard: [['Keyboard layout', 'چیدمان کیبورد'], ['Switch / lighting', 'سوییچ / نورپردازی']],
  mouse: [['Weight / form', 'وزن / طراحی'], ['Sensor / connection', 'حسگر / اتصال']],
  desk: [['Desk dimensions', 'ابعاد میز'], ['Features', 'امکانات']],
  case: [['Motherboard support', 'پشتیبانی مادربرد'], ['Maximum GPU length', 'حداکثر طول گرافیک']],
  motherboard: [['CPU socket', 'سوکت پردازنده'], ['Form factor', 'اندازه برد'], ['Memory standard', 'نسل رم']],
  cpu: [['CPU socket', 'سوکت پردازنده'], ['Sample power', 'توان نمونه']],
  gpu: [['Card length', 'طول کارت'], ['Sample GPU power', 'توان نمونه گرافیک'], ['Target display', 'نمایشگر هدف']],
  ram: [['Capacity / configuration', 'ظرفیت / چیدمان'], ['Memory standard', 'نوع و سرعت رم']],
  psu: [['Rated output', 'توان نامی'], ['Sample efficiency class', 'رده بازدهی نمونه']],
  cooler: [['Cooler height', 'ارتفاع خنک‌کننده'], ['CPU socket mounts', 'پایه سوکت‌های پردازنده']],
  storage: [['Capacity', 'ظرفیت'], ['Interface / type', 'رابط / نوع']],
};

/**
 * Use the bilingual descriptive data already shipped with each demo product.
 * Structured extra checks appear only where typed metadata exists.
 */
export function setupSpecsFor(part: SetupPart | undefined): SetupSpec[] {
  if (!part) return [];
  const columns = labels[part.slot];
  const en = part.detail.split(' · ').map((s) => s.trim());
  const fa = part.faDetail.split(' · ').map((s) => s.trim());
  const details = columns.map(([enLabel, faLabel], i) =>
    spec(enLabel, faLabel, en[i] ?? '—', fa[i] ?? en[i] ?? '—'),
  );
  // Additional dimensions matter for case + PSU compatibility.
  if (part.slot === 'case' && part.maxCoolerHeight) {
    details.push(spec('CPU cooler clearance', 'ارتفاع مجاز خنک‌کننده',
      `${part.maxCoolerHeight} mm`, `${part.maxCoolerHeight} میلی‌متر`));
  }
  if (part.slot === 'gpu' && part.recommendedPsu) {
    details.push(spec('Sample recommended PSU', 'پاور پیشنهادی نمونه',
      `${part.recommendedPsu} W`, `${part.recommendedPsu} وات`));
  }
  if (part.slot === 'psu' && part.psuWatts && !part.detail.includes(String(part.psuWatts))) {
    details.push(spec('Rated wattage', 'توان خروجی',
      `${part.psuWatts} W`, `${part.psuWatts} وات`));
  }
  return details;
}

export const setupShowcaseArtwork: Record<SetupSlot, string> = {
  desk: '/images/catalog/desk.svg',
  monitor: '/images/catalog/monitor.svg',
  keyboard: '/images/catalog/keyboard.svg',
  mouse: '/images/catalog/mouse.svg',
  case: '/images/catalog/pc.svg',
  motherboard: '/images/setup/motherboard.svg',
  cpu: '/images/setup/cpu.svg',
  gpu: '/images/setup/gpu.svg',
  ram: '/images/setup/ram.svg',
  psu: '/images/setup/psu.svg',
  cooler: '/images/setup/cooler.svg',
  storage: '/images/setup/storage.svg',
};
