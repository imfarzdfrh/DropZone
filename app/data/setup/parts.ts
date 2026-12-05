/**
 * Illustrative setup configurator inventory, NOT verified manufacturer specs or live stock.
 * Exact sellable catalog SKUs are indicated by catalogId; custom internal PC parts remain previews.
 */
export const setupSlots = [
  'desk', 'monitor', 'keyboard', 'mouse', 'case', 'motherboard', 'cpu',
  'gpu', 'ram', 'psu', 'cooler', 'storage',
] as const;

export type SetupSlot = (typeof setupSlots)[number];
export type SetupSelection = Partial<Record<SetupSlot, string>>;
export type MemoryType = 'DDR4' | 'DDR5';
export type SocketType = 'AM4' | 'AM5' | 'LGA1700' | 'LGA1851';
export type FormFactor = 'ATX' | 'mATX' | 'ITX';

export interface SetupPart {
  id: string;
  slot: SetupSlot;
  /** Brand / chipset vendor used by the per-category brand filter. */
  brand: string;
  name: string;
  faName: string;
  price: number;
  /** Server-sourced live commerce values: never convert Toman BigInt to a floating-point dollar price. */
  priceToman?: string;
  catalogVariantId?: string;
  availableUnits?: number;
  catalogSlug?: string;
  imageUrl?: string;
  detail: string;
  faDetail: string;
  accent: string;
  /** Existing DropZone catalog SKU, never a made-up product ID. */
  catalogId?: number;
  /** Manufacturer specification source for this exact model. A generic GPU family is not an exact board SKU. */
  specSourceUrl?: string;
  /** ISO date when exact fields were independently checked against the source. */
  specVerifiedOn?: string;
  /** Explicit allowlist: unlisted fields stay demonstration-only, even if another field is sourced. */
  verifiedFields?: ReadonlyArray<keyof SetupPart>;

  socket?: SocketType;
  supportedSockets?: SocketType[];
  memory?: MemoryType;
  formFactor?: FormFactor;
  supportsBoards?: FormFactor[];
  maxGpuLength?: number;
  maxCoolerHeight?: number;
  gpuLength?: number;
  coolerHeight?: number;
  cpuWatts?: number;
  gpuWatts?: number;
  recommendedPsu?: number;
  psuWatts?: number;
  /** Connector, slot and BIOS evidence must refer to the exact hardware SKU. */
  powerConnectors?: string[];
  requiredPowerConnectors?: string[];
  storageInterfaces?: Array<'M2_NVME' | 'SATA'>;
  storageInterface?: 'M2_NVME' | 'SATA';
  supportedCpuIds?: string[];
  /** Dimension checks for exact SKU/revision, never inferred from the brand. */
  supportedPsuForms?: Array<'ATX' | 'SFX' | 'SFX-L'>;
  psuFormFactor?: 'ATX' | 'SFX' | 'SFX-L';
  maxPsuLength?: number;
  psuLength?: number;
  ramSlots?: number;
  ramModules?: number;
  maxGpuSlots?: number;
  gpuSlots?: number;
  m2Lengths?: number[];
  storageLengthMm?: number;

  monitorResolution?: '1080p' | '1440p';
  gpuTier?: 'entry' | 'balanced' | 'high';
}

export const slotLabels: Record<SetupSlot, { en: string; fa: string; icon: string }> = {
  desk: { en: 'Desk', fa: 'میز', icon: '▤' },
  monitor: { en: 'Monitor', fa: 'مانیتور', icon: '▣' },
  keyboard: { en: 'Keyboard', fa: 'کیبورد', icon: '⌨' },
  mouse: { en: 'Mouse', fa: 'ماوس', icon: '◉' },
  case: { en: 'Case', fa: 'کیس', icon: '▥' },
  motherboard: { en: 'Motherboard', fa: 'مادربرد', icon: '▦' },
  cpu: { en: 'Processor', fa: 'پردازنده', icon: '◈' },
  gpu: { en: 'Graphics card', fa: 'کارت گرافیک', icon: '▰' },
  ram: { en: 'Memory', fa: 'رم', icon: '▥' },
  psu: { en: 'Power supply', fa: 'پاور', icon: 'ϟ' },
  cooler: { en: 'CPU cooler', fa: 'خنک‌کننده', icon: '❄' },
  storage: { en: 'Storage', fa: 'حافظه', icon: '▭' },
};

export const setupParts: SetupPart[] = [
  { id: 'desk-carbon', brand: 'demo', slot: 'desk', name: 'Command 140 Gaming Desk', faName: 'میز گیمینگ کامند ۱۴۰', price: 199, detail: '140 × 70 cm · cable tray', faDetail: '۱۴۰ × ۷۰ سانتی‌متر · مدیریت کابل', accent: 'var(--color-primary-shade-45)', catalogId: 124 },
  { id: 'desk-neon', brand: 'demo', slot: 'desk', name: 'Neon Command Desk', faName: 'میز نئون کامند', price: 199, detail: 'Ambient-edge RGB · 140 cm', faDetail: 'نورپردازی RGB · عرض ۱۴۰ سانتی‌متر', accent: 'var(--color-primary-shade-60)' },
  { id: 'monitor-horizon', brand: 'demo', slot: 'monitor', name: 'Horizon 27 Gaming Monitor', faName: 'مانیتور گیمینگ هورایزن ۲۷', price: 279, detail: '27″ · QHD · 180 Hz', faDetail: '۲۷ اینچ · QHD · ۱۸۰ هرتز', accent: 'var(--color-primary-tint-25)', catalogId: 104, monitorResolution: '1440p' },
  { id: 'monitor-velocity', brand: 'demo', slot: 'monitor', name: 'Velocity 24 FHD', faName: 'مانیتور ولوسیتی ۲۴ FHD', price: 189, detail: '24″ · FHD · 165 Hz', faDetail: '۲۴ اینچ · FHD · ۱۶۵ هرتز', accent: 'var(--color-info)', monitorResolution: '1080p' },
  { id: 'keyboard-strike', brand: 'demo', slot: 'keyboard', name: 'Strike 75 Mechanical Keyboard', faName: 'کیبورد مکانیکی استرایک ۷۵', price: 119, detail: '75% mechanical · hot-swap', faDetail: 'مکانیکی ۷۵٪ · سوییچ قابل تعویض', accent: 'var(--color-primary-tint-25)', catalogId: 102 },
  { id: 'keyboard-ghost', brand: 'demo', slot: 'keyboard', name: 'Ghost TKL', faName: 'کیبورد گوست TKL', price: 89, detail: 'Compact · RGB backlight', faDetail: 'کامپکت · نورپردازی RGB', accent: 'var(--color-info)' },
  { id: 'mouse-vector', brand: 'demo', slot: 'mouse', name: 'Vector Wireless Mouse', faName: 'ماوس بی‌سیم وکتور', price: 59, detail: '58 g · 26K optical sensor', faDetail: '۵۸ گرم · حسگر ۲۶K', accent: 'var(--color-muted)', catalogId: 105 },
  { id: 'mouse-echo', brand: 'demo', slot: 'mouse', name: 'Echo Precision Mouse', faName: 'ماوس اکو پریسیژن', price: 39, detail: 'Lightweight · wired', faDetail: 'سبک · سیمی', accent: 'var(--color-muted)' },
  { id: 'case-flow', brand: 'demo', slot: 'case', name: 'Flow ATX Mid Tower', faName: 'کیس فلو ATX', price: 109, detail: 'ATX / mATX / ITX · 360 mm GPU', faDetail: 'پشتیبانی از ATX · گرافیک تا ۳۶۰ میلی‌متر', accent: 'var(--color-info-shade-75)', supportsBoards: ['ATX', 'mATX', 'ITX'], maxGpuLength: 360, maxCoolerHeight: 170 },
  { id: 'case-mini', brand: 'demo', slot: 'case', name: 'Nova Compact ITX', faName: 'کیس کوچک نوا ITX', price: 129, detail: 'ITX only · 290 mm GPU', faDetail: 'فقط ITX · گرافیک تا ۲۹۰ میلی‌متر', accent: 'var(--color-primary)', supportsBoards: ['ITX'], maxGpuLength: 290, maxCoolerHeight: 145 },
  { id: 'mb-asus-b650', specSourceUrl: 'https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/', specVerifiedOn: '2026-11-05', verifiedFields: ['socket', 'memory', 'formFactor', 'storageInterfaces'], brand: 'asus', slot: 'motherboard', storageInterfaces: ['M2_NVME', 'SATA'], name: 'ASUS TUF GAMING B650-PLUS WIFI', faName: 'مادربرد ASUS TUF GAMING B650-PLUS WIFI', price: 209, detail: 'AM5 · ATX · DDR5', faDetail: 'سوکت AM5 · فرم ATX · رم DDR5', accent: 'var(--color-primary-tint-25)', socket: 'AM5', formFactor: 'ATX', memory: 'DDR5' },
  { id: 'mb-msi-b650i', specSourceUrl: 'https://www.msi.com/Motherboard/MPG-B650I-EDGE-WIFI/Specification', specVerifiedOn: '2026-11-05', verifiedFields: ['socket', 'memory', 'formFactor'], brand: 'msi', slot: 'motherboard', storageInterfaces: ['M2_NVME', 'SATA'], name: 'MSI MPG B650I EDGE WIFI', faName: 'مادربرد MSI MPG B650I EDGE WIFI', price: 229, detail: 'AM5 · ITX · DDR5', faDetail: 'سوکت AM5 · فرم ITX · رم DDR5', accent: 'var(--color-muted)', socket: 'AM5', formFactor: 'ITX', memory: 'DDR5' },
  { id: 'mb-asus-b760', specSourceUrl: 'https://www.asus.com/motherboards-components/motherboards/prime/prime-b760-plus-d4/', specVerifiedOn: '2026-11-05', verifiedFields: ['socket', 'memory', 'formFactor'], brand: 'asus', slot: 'motherboard', storageInterfaces: ['M2_NVME', 'SATA'], name: 'ASUS PRIME B760-PLUS D4', faName: 'مادربرد ASUS PRIME B760-PLUS D4', price: 149, detail: 'LGA1700 · ATX · DDR4', faDetail: 'سوکت LGA1700 · فرم ATX · رم DDR4', accent: 'var(--color-info)', socket: 'LGA1700', formFactor: 'ATX', memory: 'DDR4' },
  { id: 'cpu-7600', specSourceUrl: 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html', specVerifiedOn: '2026-11-05', verifiedFields: ['socket', 'cpuWatts'], brand: 'amd', slot: 'cpu', name: 'AMD Ryzen 5 7600', faName: 'پردازنده AMD Ryzen 5 7600', price: 209, detail: 'AM5 · sample 65 W', faDetail: 'سوکت AM5 · توان نمونه ۶۵ وات', accent: 'var(--color-primary-shade-90)', socket: 'AM5', cpuWatts: 65 },
  { id: 'cpu-7800x3d', specSourceUrl: 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7800x3d.html', specVerifiedOn: '2026-11-05', verifiedFields: ['socket', 'cpuWatts'], brand: 'amd', slot: 'cpu', name: 'AMD Ryzen 7 7800X3D', faName: 'پردازنده AMD Ryzen 7 7800X3D', price: 359, detail: 'AM5 · sample 120 W', faDetail: 'سوکت AM5 · توان نمونه ۱۲۰ وات', accent: 'var(--color-primary-tint-25)', socket: 'AM5', cpuWatts: 120 },
  { id: 'cpu-12400f', specSourceUrl: 'https://www.intel.com/content/www/us/en/products/sku/134587/intel-core-i512400f-processor-18m-cache-up-to-4-40-ghz/specifications.html', specVerifiedOn: '2026-11-05', verifiedFields: ['socket'], brand: 'intel', slot: 'cpu', name: 'Intel Core i5-12400F', faName: 'پردازنده Intel Core i5-12400F', price: 139, detail: 'LGA1700 · sample 117 W peak', faDetail: 'سوکت LGA1700 · اوج توان نمونه ۱۱۷ وات', accent: 'var(--color-info)', socket: 'LGA1700', cpuWatts: 117 },
  { id: 'gpu-7600', brand: 'amd', slot: 'gpu', name: 'Radeon RX 7600', faName: 'کارت گرافیک Radeon RX 7600', price: 259, detail: '240 mm · sample 165 W · FHD', faDetail: '۲۴۰ میلی‌متر · نمونه ۱۶۵ وات · FHD', accent: 'var(--color-danger-shade-75)', gpuLength: 240, gpuWatts: 165, recommendedPsu: 550, gpuTier: 'entry' },
  { id: 'gpu-4070s', brand: 'nvidia', slot: 'gpu', name: 'GeForce RTX 4070 SUPER', faName: 'کارت گرافیک GeForce RTX 4070 SUPER', price: 599, detail: '300 mm · sample 220 W · QHD', faDetail: '۳۰۰ میلی‌متر · نمونه ۲۲۰ وات · QHD', accent: 'var(--color-success-tint-25)', gpuLength: 300, gpuWatts: 220, recommendedPsu: 650, gpuTier: 'high' },
  { id: 'gpu-7800xt', brand: 'amd', slot: 'gpu', name: 'Radeon RX 7800 XT', faName: 'کارت گرافیک Radeon RX 7800 XT', price: 499, detail: '310 mm · sample 263 W · QHD', faDetail: '۳۱۰ میلی‌متر · نمونه ۲۶۳ وات · QHD', accent: 'var(--color-danger)', gpuLength: 310, gpuWatts: 263, recommendedPsu: 700, gpuTier: 'high' },
  { id: 'gpu-arc-b580', brand: 'intel', slot: 'gpu', name: 'Intel Arc B580 (Demo)', faName: 'کارت گرافیک Intel Arc B580 (نمونه)', price: 299, detail: 'Sample 272 mm · sample 190 W · QHD', faDetail: 'طول نمونه ۲۷۲ میلی‌متر · توان نمونه ۱۹۰ وات · QHD', accent: 'var(--color-info)', gpuLength: 272, gpuWatts: 190, recommendedPsu: 600, gpuTier: 'balanced' },
  { id: 'ram-ddr5', brand: 'demo', slot: 'ram', name: '32 GB DDR5 6000 Kit', faName: 'رم ۳۲ گیگابایت DDR5 6000', price: 99, detail: '2 × 16 GB · DDR5', faDetail: 'دو ماژول ۱۶ گیگابایت · DDR5', accent: 'var(--color-muted)', memory: 'DDR5' },
  { id: 'ram-ddr4', brand: 'demo', slot: 'ram', name: '32 GB DDR4 3200 Kit', faName: 'رم ۳۲ گیگابایت DDR4 3200', price: 69, detail: '2 × 16 GB · DDR4', faDetail: 'دو ماژول ۱۶ گیگابایت · DDR4', accent: 'var(--color-info)', memory: 'DDR4' },
  { id: 'psu-550', brand: 'demo', slot: 'psu', name: '550 W Bronze PSU', faName: 'پاور ۵۵۰ وات برنز', price: 69, detail: 'Sample 550 W · 80+ Bronze', faDetail: 'نمونه ۵۵۰ وات · استاندارد برنز', accent: 'var(--color-neutral-80)', psuWatts: 550 },
  { id: 'psu-750', brand: 'demo', slot: 'psu', name: '750 W Gold PSU', faName: 'پاور ۷۵۰ وات گلد', price: 119, detail: 'Sample 750 W · 80+ Gold', faDetail: 'نمونه ۷۵۰ وات · استاندارد گلد', accent: 'var(--color-primary-tint-50)', psuWatts: 750 },
  { id: 'psu-850', brand: 'demo', slot: 'psu', name: '850 W Gold PSU', faName: 'پاور ۸۵۰ وات گلد', price: 149, detail: 'Sample 850 W · 80+ Gold', faDetail: 'نمونه ۸۵۰ وات · استاندارد گلد', accent: 'var(--color-muted)', psuWatts: 850 },
  { id: 'cooler-air', brand: 'demo', slot: 'cooler', name: 'Breeze Air 155', faName: 'خنک‌کننده بریز ۱۵۵', price: 49, detail: '155 mm · AM5 / LGA1700', faDetail: 'ارتفاع ۱۵۵ میلی‌متر · AM5 و LGA1700', accent: 'var(--color-info)', coolerHeight: 155, supportedSockets: ['AM5', 'LGA1700'] },
  { id: 'cooler-low', brand: 'demo', slot: 'cooler', name: 'Arctic Low Profile 130', faName: 'خنک‌کننده آرتیک کوتاه ۱۳۰', price: 69, detail: '130 mm · AM5 / LGA1700', faDetail: 'ارتفاع ۱۳۰ میلی‌متر · AM5 و LGA1700', accent: 'var(--color-info-shade-90)', coolerHeight: 130, supportedSockets: ['AM5', 'LGA1700'] },
  { id: 'storage-1tb', brand: 'demo', slot: 'storage', name: '1 TB NVMe SSD', faName: 'SSD یک ترابایت NVMe', price: 79, detail: 'M.2 NVMe · sample drive', faDetail: 'M.2 NVMe · حافظه نمونه', accent: 'var(--color-info)' },
  { id: 'storage-2tb', brand: 'demo', slot: 'storage', name: '2 TB NVMe SSD', faName: 'SSD دو ترابایت NVMe', price: 139, detail: 'M.2 NVMe · sample drive', faDetail: 'M.2 NVMe · حافظه نمونه', accent: 'var(--color-info-shade-90)' },
];

export const getSetupPart = (id: string | undefined, inventory: readonly SetupPart[] = setupParts): SetupPart | undefined =>
  inventory.find((part) => part.id === id);

export const partsForSlot = (slot: SetupSlot, inventory: readonly SetupPart[] = setupParts): SetupPart[] =>
  inventory.filter((part) => part.slot === slot);

export const selectableSetupSlots: SetupSlot[] = ['desk', 'monitor', 'keyboard', 'mouse', 'case'];
export const internalSetupSlots: SetupSlot[] = ['motherboard', 'cpu', 'gpu', 'ram', 'psu', 'cooler', 'storage'];
