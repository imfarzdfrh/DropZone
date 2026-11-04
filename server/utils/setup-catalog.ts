import type { SetupPart, SetupSlot, SocketType, FormFactor, MemoryType } from '../../app/data/setup/parts';

/**
 * Only real, active PostgreSQL product variants are admitted here. The source
 * identity, verified-field allowlist and prices are deliberately separated.
 * A user-editable text specification by itself is NOT verification.
 */
export interface LiveSetupRow {
  variant_id: string;
  sku: string;
  product_slug: string;
  title_fa: string;
  title_en: string | null;
  brand_slug: string | null;
  image_url: string | null;
  specifications: Record<string, unknown> | null;
  price_toman: string;
  available_units: number;
}

const slots: readonly SetupSlot[] = [
  'desk', 'monitor', 'keyboard', 'mouse', 'case', 'motherboard',
  'cpu', 'gpu', 'ram', 'psu', 'cooler', 'storage',
];
const allowKeys = new Set<keyof SetupPart>([
  'socket', 'memory', 'formFactor', 'supportsBoards', 'maxGpuLength',
  'maxCoolerHeight', 'gpuLength', 'coolerHeight', 'supportedSockets',
  'psuWatts', 'recommendedPsu', 'storageInterfaces', 'storageInterface',
  'powerConnectors', 'requiredPowerConnectors', 'supportedCpuIds',
  'supportedPsuForms', 'psuFormFactor', 'maxPsuLength', 'psuLength',
  'ramSlots', 'ramModules', 'maxGpuSlots', 'gpuSlots', 'm2Lengths', 'storageLengthMm',
]);
const officialDomains: Record<string, string[]> = {
  asus: ['asus.com'], msi: ['msi.com'], gigabyte: ['gigabyte.com'],
  asrock: ['asrock.com'], amd: ['amd.com'], intel: ['intel.com'],
  nvidia: ['nvidia.com'], corsair: ['corsair.com'], nzxt: ['nzxt.com'],
  samsung: ['samsung.com'], kingston: ['kingston.com'],
  gskill: ['gskill.com'], crucial: ['crucial.com'], noctua: ['noctua.at'],
  deepcool: ['deepcool.com'], seasonic: ['seasonic.com'],
  thermaltake: ['thermaltake.com'], bequiet: ['bequiet.com'],
  coolermaster: ['coolermaster.com'], arctic: ['arctic.de'],
  logitech: ['logitech.com'], razer: ['razer.com'],
  steelseries: ['steelseries.com'], hyperx: ['hyperx.com'],
};
const safeText = (value: unknown, length = 180) =>
  typeof value === 'string' ? value.trim().slice(0, length) : '';
const socket = (value: unknown): SocketType | undefined =>
  ['AM4', 'AM5', 'LGA1700', 'LGA1851'].includes(String(value)) ? value as SocketType : undefined;
const memory = (value: unknown): MemoryType | undefined =>
  value === 'DDR4' || value === 'DDR5' ? value : undefined;
const board = (value: unknown): FormFactor | undefined => {
  const x = safeText(value).toLowerCase().replace(/[-_\s]/g, '');
  return x === 'atx' ? 'ATX' : ['matx', 'microatx'].includes(x)
    ? 'mATX' : ['itx', 'miniitx'].includes(x) ? 'ITX' : undefined;
};
const number = (value: unknown): number | undefined => {
  const n = typeof value === 'string' && /^\d{1,5}$/.test(value.trim())
    ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 100000
    ? n : undefined;
};
const list = (value: unknown): string[] => safeText(value, 400)
  .split(',').map(v => v.trim()).filter(v => /^[A-Za-z0-9_-]{2,35}$/.test(v));

function officialSource(brand: string, value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 500) return;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return;
    const hosts = officialDomains[brand];
    if (!hosts?.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return;
    return url.href;
  } catch { return; }
}

export function fromLiveCatalog(row: LiveSetupRow): SetupPart | null {
  const spec = row.specifications;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return null;
  const slot = safeText(spec.setupSlot) as SetupSlot;
  // Never infer an exact PC part from product title or GPU chipset family.
  if (!slots.includes(slot) || !safeText(spec.setupExactModel, 150)) return null;
  if (!/^[0-9a-f-]{36}$/i.test(row.variant_id)
    || !/^(0|[1-9]\d{0,12})$/.test(row.price_toman)
    || !Number.isInteger(row.available_units) || row.available_units < 0) return null;
  const brand = safeText(row.brand_slug, 60) || 'unbranded';
  const source = officialSource(brand, spec.setupSpecSourceUrl);
  const day = safeText(spec.setupSpecVerifiedOn, 10);
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day))
    && Date.parse(day) <= Date.now();
  const reviewed = spec.setupReviewed === true || spec.setupReviewed === 'true';
  const declared = list(spec.setupVerifiedFields);
  // Only audited fields from the manufacturer's own domain may be trusted.
  const verifiedFields = source && validDay && reviewed
    ? declared.filter(key => allowKeys.has(key as keyof SetupPart)) as Array<keyof SetupPart>
    : [];
  const supportsBoards = safeText(spec.supportsBoards || spec.formFactor, 120)
    .split(/[,/]/).map(board).filter((x): x is FormFactor => !!x);
  const supportedSockets = list(spec.supportedSockets)
    .map(socket).filter((x): x is SocketType => !!x);
  const storageInterfaces = list(spec.storageInterfaces).filter((x): x is 'M2_NVME' | 'SATA' =>
    x === 'M2_NVME' || x === 'SATA');
  const storageInterface = spec.storageInterface === 'M2_NVME' || spec.storageInterface === 'SATA'
    ? spec.storageInterface : undefined;

  const psuForms = (value: unknown): Array<'ATX' | 'SFX' | 'SFX-L'> =>
    safeText(value, 100).split(',').map(x => x.trim().toUpperCase())
      .filter((x): x is 'ATX' | 'SFX' | 'SFX-L' => x === 'ATX' || x === 'SFX' || x === 'SFX-L');
  const supportedPsuForms = psuForms(spec.supportedPsuForms);
  const psuFormFactor = psuForms(spec.psuFormFactor)[0];
  const m2Lengths = safeText(spec.m2Lengths, 100).split(',').map(v => number(v))
    .filter((value): value is number => value !== undefined);

  const candidate: SetupPart = {
    id: 'live:' + row.variant_id,
    slot, brand, name: safeText(spec.setupExactModel, 150),
    faName: safeText(row.title_fa, 150) || safeText(spec.setupExactModel, 150),
    // Placeholder for the legacy demo-only price field; NEVER used as real money.
    price: 0, priceToman: row.price_toman,
    catalogVariantId: row.variant_id, catalogSlug: row.product_slug,
    availableUnits: row.available_units, imageUrl: row.image_url ?? undefined,
    detail: 'SKU: ' + safeText(row.sku, 90),
    faDetail: 'شناسه محصول: ' + safeText(row.sku, 90),
    accent: '#a58ad5', specSourceUrl: source,
    specVerifiedOn: validDay && source && reviewed ? day : undefined,
    verifiedFields,
    socket: socket(spec.socket),
    memory: memory(spec.ramType ?? spec.memoryType),
    formFactor: board(spec.boardFormFactor ?? spec.formFactor),
    supportsBoards: supportsBoards.length ? supportsBoards : undefined,
    maxGpuLength: number(spec.gpuClearanceMm),
    maxCoolerHeight: number(spec.coolerClearanceMm),
    gpuLength: number(spec.lengthMm),
    coolerHeight: number(spec.coolerHeightMm),
    psuWatts: number(spec.psuWatts),
    recommendedPsu: number(spec.recommendedPsuW),
    cpuWatts: number(spec.tdpW),
    gpuWatts: number(spec.powerW),
    supportedSockets: supportedSockets.length ? supportedSockets : undefined,
    storageInterfaces: storageInterfaces.length ? storageInterfaces : undefined,
    storageInterface,
    powerConnectors: list(spec.powerConnectors),
    requiredPowerConnectors: list(spec.requiredPowerConnectors),
    supportedCpuIds: list(spec.supportedCpuIds),
    supportedPsuForms: supportedPsuForms.length ? supportedPsuForms : undefined,
    psuFormFactor, maxPsuLength: number(spec.maxPsuLength),
    psuLength: number(spec.psuLength), ramSlots: number(spec.ramSlots),
    ramModules: number(spec.ramModules), maxGpuSlots: number(spec.maxGpuSlots),
    gpuSlots: number(spec.gpuSlots), m2Lengths: m2Lengths.length ? m2Lengths : undefined,
    storageLengthMm: number(spec.storageLengthMm),
  };
  // Only existing, correctly parsed properties may retain verified status.
  candidate.verifiedFields = verifiedFields.filter(field =>
    candidate[field] !== undefined && !(Array.isArray(candidate[field]) && !(candidate[field] as unknown[]).length));
  return candidate;
}
