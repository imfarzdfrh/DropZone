import {
  getSetupPart, partsForSlot, setupParts, type SetupPart, type SetupSelection, type SetupSlot,
} from '~/data/setup/parts';

/**
 * A mismatch is CONFIRMED only when BOTH compared fields come from the cited
 * specifications for the exact products. Missing/demo data is never a pass.
 */
export type SetupVerdict = 'compatible' | 'incompatible' | 'unknown';
export interface SetupIssue {
  key: string;
  severity: 'error' | 'warning';
  evidence: 'manufacturer' | 'demo' | 'estimate';
  slots: SetupSlot[];
  en: string;
  fa: string;
}
export interface SetupEvaluation {
  verdict: SetupVerdict;
  issues: SetupIssue[];
  verifiedRules: string[];
  pendingRules: string[];
  missingSlots: SetupSlot[];
}
export interface RecommendedPart {
  part: SetupPart;
  /** Backwards-compatible indicator: false only for confirmed conflicts. */
  compatible: boolean;
  verdict: SetupVerdict;
  issues: SetupIssue[];
  reasonEn: string;
  reasonFa: string;
}

/** PC hardware required for a complete gaming-PC proposal. Peripherals remain optional. */
export const essentialPcSlots: SetupSlot[] = [
  'case', 'motherboard', 'cpu', 'gpu', 'ram', 'psu', 'cooler', 'storage',
];

export function selectedParts(selection: SetupSelection, inventory: readonly SetupPart[] = setupParts): SetupPart[] {
  return Object.values(selection)
    .map((id) => getSetupPart(id, inventory))
    .filter((part): part is SetupPart => !!part);
}

/** Current power estimate is advisory ONLY; TDP is not actual maximum draw. */
export function estimatedPowerRequirement(selection: SetupSelection, inventory: readonly SetupPart[] = setupParts): number {
  const cpu = getSetupPart(selection.cpu, inventory);
  const gpu = getSetupPart(selection.gpu, inventory);
  if (!cpu && !gpu) return 0;
  const sum = (cpu?.cpuWatts ?? 0) + (gpu?.gpuWatts ?? 0) + 140;
  return Math.max(Math.ceil(sum * 1.25 / 50) * 50, gpu?.recommendedPsu ?? 0);
}

function verified(part: SetupPart | undefined, field: keyof SetupPart): boolean {
  return !!(part
    && part.specSourceUrl?.startsWith('https://')
    && /^\d{4}-\d{2}-\d{2}$/.test(part.specVerifiedOn ?? '')
    && part.verifiedFields?.includes(field));
}

export function evaluateSetup(selection: SetupSelection, inventory: readonly SetupPart[] = setupParts): SetupEvaluation {
  const m = getSetupPart(selection.motherboard, inventory);
  const cpu = getSetupPart(selection.cpu, inventory);
  const ram = getSetupPart(selection.ram, inventory);
  const gpu = getSetupPart(selection.gpu, inventory);
  const pcCase = getSetupPart(selection.case, inventory);
  const cooler = getSetupPart(selection.cooler, inventory);
  const psu = getSetupPart(selection.psu, inventory);
  const monitor = getSetupPart(selection.monitor, inventory);
  const storage = getSetupPart(selection.storage, inventory);
  const missingSlots = essentialPcSlots.filter(slot => !getSetupPart(selection[slot], inventory));
  const issues: SetupIssue[] = [];
  const verifiedRules: string[] = [];
  const pendingRules: string[] = [];

  function check<A extends keyof SetupPart, B extends keyof SetupPart>(
    key: string,
    a: SetupPart | undefined, fieldA: A,
    b: SetupPart | undefined, fieldB: B,
    fits: (a: NonNullable<SetupPart[A]>, b: NonNullable<SetupPart[B]>) => boolean,
    slots: SetupSlot[],
    en: string, fa: string, advisory = false,
  ): void {
    if (!a || !b || a[fieldA] === undefined || b[fieldB] === undefined) {
      pendingRules.push(key);
      return;
    }
    const matched = fits(a[fieldA] as NonNullable<SetupPart[A]>, b[fieldB] as NonNullable<SetupPart[B]>);
    if (!verified(a, fieldA) || !verified(b, fieldB)) {
      pendingRules.push(key);
      if (!matched) {
        issues.push({
          key: key + '-unverified', severity: 'warning', evidence: 'demo', slots,
          en: 'Unverified sample data suggests a possible mismatch: ' + en,
          fa: 'اطلاعات نمونه و تأییدنشده احتمال ناسازگاری را نشان می‌دهد: ' + fa,
        });
      }
      return;
    }
    verifiedRules.push(key);
    if (!matched) {
      issues.push({ key, severity: advisory ? 'warning' : 'error', evidence: 'manufacturer', slots, en, fa });
    }
  }

  check('cpu-socket', m, 'socket', cpu, 'socket',
    (a, b) => a === b, ['motherboard', 'cpu'],
    'CPU socket ' + (cpu?.socket ?? '?') + ' does not match motherboard socket ' + (m?.socket ?? '?') + '.',
    'سوکت پردازنده ' + (cpu?.socket ?? '؟') + ' با سوکت مادربرد ' + (m?.socket ?? '؟') + ' سازگار نیست.');

  check('ram-type', m, 'memory', ram, 'memory',
    (a, b) => a === b, ['motherboard', 'ram'],
    'Motherboard uses ' + (m?.memory ?? '?') + ', but the selected memory is ' + (ram?.memory ?? '?') + '.',
    'مادربرد از ' + (m?.memory ?? '؟') + ' و رم از ' + (ram?.memory ?? '؟') + ' استفاده می‌کند.');

  check('board-size', pcCase, 'supportsBoards', m, 'formFactor',
    (a, b) => a.includes(b), ['case', 'motherboard'],
    'The ' + (m?.formFactor ?? '?') + ' motherboard does not fit this case.',
    'مادربرد ' + (m?.formFactor ?? '؟') + ' در کیس انتخابی جای نمی‌گیرد.');

  check('gpu-clearance', pcCase, 'maxGpuLength', gpu, 'gpuLength',
    (a, b) => b <= a, ['case', 'gpu'],
    'GPU length ' + (gpu?.gpuLength ?? '?') + ' mm exceeds case clearance ' + (pcCase?.maxGpuLength ?? '?') + ' mm.',
    'طول گرافیک ' + (gpu?.gpuLength ?? '؟') + ' میلی‌متر از فضای کیس ' + (pcCase?.maxGpuLength ?? '؟') + ' میلی‌متر بیشتر است.');

  check('cooler-height', pcCase, 'maxCoolerHeight', cooler, 'coolerHeight',
    (a, b) => b <= a, ['case', 'cooler'],
    'Cooler height ' + (cooler?.coolerHeight ?? '?') + ' mm exceeds case limit ' + (pcCase?.maxCoolerHeight ?? '?') + ' mm.',
    'ارتفاع کولر ' + (cooler?.coolerHeight ?? '؟') + ' میلی‌متر از حد کیس ' + (pcCase?.maxCoolerHeight ?? '؟') + ' میلی‌متر بیشتر است.');

  check('cooler-socket', cooler, 'supportedSockets', cpu, 'socket',
    (a, b) => a.includes(b), ['cooler', 'cpu'],
    'CPU cooler has no verified mounting support for socket ' + (cpu?.socket ?? '?') + '.',
    'پایه مناسب سوکت ' + (cpu?.socket ?? '؟') + ' برای خنک‌کننده تأیید نشده است.');

  check('psu-manufacturer-minimum', psu, 'psuWatts', gpu, 'recommendedPsu',
    (a, b) => a >= b, ['psu', 'gpu'],
    'PSU rating ' + (psu?.psuWatts ?? '?') + ' W is below GPU manufacturer recommendation ' + (gpu?.recommendedPsu ?? '?') + ' W.',
    'توان پاور ' + (psu?.psuWatts ?? '؟') + ' وات از مقدار توصیه‌شده سازنده گرافیک ' + (gpu?.recommendedPsu ?? '؟') + ' وات کمتر است.', true);

  // These must eventually be backed by exact product-model data. Do not
  // mistake plausible demo storage details for a validated interface.
  if (m && storage) {
    check('storage-interface', m, 'storageInterfaces', storage, 'storageInterface',
      (a, b) => a.includes(b), ['motherboard', 'storage'],
      'Storage interface is not supported by the motherboard.',
      'رابط حافظه توسط مادربرد پشتیبانی نمی‌شود.');
  } else {
    pendingRules.push('storage-interface');
  }

  // CPU support is model + BIOS revision dependent, not guaranteed by socket.
  if (m && cpu && m.supportedCpuIds?.includes(cpu.id)
    && verified(m, 'supportedCpuIds')) {
    verifiedRules.push('cpu-bios-support');
  } else {
    pendingRules.push('cpu-bios-support');
  }

  // A GPU can need power cables not provided by a seemingly adequate PSU.
  check('gpu-power-connectors', psu, 'powerConnectors', gpu, 'requiredPowerConnectors',
    (a, b) => b.every((connector, index) =>
      a.filter(item => item === connector).length >= b.slice(0, index + 1).filter(item => item === connector).length), ['psu', 'gpu'],
    'Required GPU power connectors are not available on the PSU.',
    'کانکتورهای برق لازم کارت گرافیک روی پاور موجود نیست.');

  check('psu-form-factor', pcCase, 'supportedPsuForms', psu, 'psuFormFactor',
    (a, b) => a.includes(b), ['case', 'psu'],
    'PSU form factor ' + (psu?.psuFormFactor ?? '?') + ' is not supported by the case.',
    'نوع پاور ' + (psu?.psuFormFactor ?? '؟') + ' در کیس پشتیبانی نمی‌شود.');

  check('psu-clearance', pcCase, 'maxPsuLength', psu, 'psuLength',
    (a, b) => b <= a, ['case', 'psu'],
    'PSU length exceeds the case power-supply clearance.',
    'طول پاور از فضای مجاز کیس بیشتر است.');

  check('ram-slots', m, 'ramSlots', ram, 'ramModules',
    (a, b) => a >= b, ['motherboard', 'ram'],
    'RAM kit uses more modules than available motherboard slots.',
    'تعداد ماژول‌های رم بیشتر از اسلات‌های مادربرد است.');

  check('gpu-thickness', pcCase, 'maxGpuSlots', gpu, 'gpuSlots',
    (a, b) => a >= b, ['case', 'gpu'],
    'GPU thickness exceeds available expansion-slot clearance.',
    'ضخامت کارت گرافیک از فضای اسلات‌های کیس بیشتر است.');

  if (storage?.storageInterface === 'M2_NVME') {
    check('storage-m2-length', m, 'm2Lengths', storage, 'storageLengthMm',
      (a, b) => a.includes(b), ['motherboard', 'storage'],
      'M.2 SSD module length is not supported by the motherboard.',
      'طول ماژول SSD نوع M.2 با مادربرد سازگار نیست.');
  } else if (!storage?.storageInterface) {
    pendingRules.push('storage-m2-length');
  }

  const estimate = estimatedPowerRequirement(selection, inventory);
  if (psu?.psuWatts && estimate > psu.psuWatts) {
    issues.push({
      key: 'psu-estimate', severity: 'warning', evidence: 'estimate',
      slots: ['psu', 'cpu', 'gpu'],
      en: 'Demo load estimate ' + estimate + ' W exceeds PSU ' + psu.psuWatts + ' W; measure peak draw and connectors before purchase.',
      fa: 'برآورد نمایشی توان ' + estimate + ' وات از پاور ' + psu.psuWatts + ' وات بیشتر است؛ پیش از خرید مصرف اوج و کابل‌ها بررسی شود.',
    });
  }
  if (monitor?.monitorResolution === '1440p' && gpu?.gpuTier === 'entry') {
    issues.push({
      key: 'monitor-gpu-performance', severity: 'warning', evidence: 'estimate',
      slots: ['monitor', 'gpu'],
      en: 'A faster GPU may help demanding QHD games; no FPS benchmark has been performed.',
      fa: 'برای بازی‌های سنگین QHD شاید کارت قوی‌تری لازم باشد؛ هیچ بنچمارک FPS انجام نشده است.',
    });
  }
  const verdict: SetupVerdict = issues.some(issue => issue.severity === 'error')
    ? 'incompatible'
    : !missingSlots.length && !pendingRules.length
      ? 'compatible'
      : 'unknown';
  return { verdict, issues, verifiedRules, pendingRules, missingSlots };
}

export function analyzeSetup(selection: SetupSelection, inventory: readonly SetupPart[] = setupParts): SetupIssue[] {
  return evaluateSetup(selection, inventory).issues;
}

/** Candidate recommendations must not use unknown as synonymous with compatible. */
export function recommendParts(selection: SetupSelection, slot: SetupSlot, inventory: readonly SetupPart[] = setupParts): RecommendedPart[] {
  const weight = (v: SetupVerdict) => v === 'compatible' ? 0 : v === 'unknown' ? 1 : 2;
  return partsForSlot(slot, inventory).map((part) => {
    const evaluation = evaluateSetup({ ...selection, [slot]: part.id }, inventory);
    const issues = evaluation.issues.filter(issue => issue.slots.includes(slot));
    const first = issues.find(issue => issue.severity === 'error') ?? issues[0];
    const reasonEn = first?.en ?? (evaluation.verdict === 'compatible'
      ? 'All required checks have verified manufacturer evidence.'
      : 'Not verified: manufacturer data, clearance, BIOS or connectors may still be missing.');
    const reasonFa = first?.fa ?? (evaluation.verdict === 'compatible'
      ? 'تمام بررسی‌های لازم با مدارک سازنده تأیید شده‌اند.'
      : 'تأیید نشده: ممکن است اطلاعات سازنده، ابعاد، BIOS یا کانکتورها ناقص باشند.');
    return {
      part, compatible: evaluation.verdict !== 'incompatible',
      verdict: evaluation.verdict, issues, reasonEn, reasonFa,
    };
  }).sort((a, b) => weight(a.verdict) - weight(b.verdict)
    || a.issues.length - b.issues.length || a.part.price - b.part.price);
}

/** Legacy DEMO shopping only. Never use this mapping for the live commerce cart. */
export function catalogReadyIds(selection: SetupSelection, inventory: readonly SetupPart[] = setupParts): number[] {
  return selectedParts(selection, inventory)
    .filter(part => typeof part.catalogId === 'number')
    .map(part => part.catalogId!);
}
