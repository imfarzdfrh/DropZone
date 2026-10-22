import {
  getSetupPart, partsForSlot,
  type SetupPart, type SetupSelection, type SetupSlot,
} from '~/data/setup/parts';

export interface SetupIssue {
  key: string;
  severity: 'error' | 'warning';
  slots: SetupSlot[];
  en: string;
  fa: string;
}

export interface RecommendedPart {
  part: SetupPart;
  compatible: boolean;
  issues: SetupIssue[];
  reasonEn: string;
  reasonFa: string;
}

export function selectedParts(selection: SetupSelection) {
  return Object.values(selection)
    .map((id) => getSetupPart(id))
    .filter((part): part is SetupPart => !!part);
}

/** Safety margin on illustrative components, not manufacturer certification. */
export function estimatedPowerRequirement(selection: SetupSelection): number {
  const cpu = getSetupPart(selection.cpu);
  const gpu = getSetupPart(selection.gpu);
  if (!cpu && !gpu) return 0;
  const combined = (cpu?.cpuWatts ?? 0) + (gpu?.gpuWatts ?? 0) + 140;
  const estimate = Math.ceil((combined * 1.25) / 50) * 50;
  return Math.max(estimate, gpu?.recommendedPsu ?? 0);
}

export function analyzeSetup(selection: SetupSelection): SetupIssue[] {
  const m = getSetupPart(selection.motherboard);
  const cpu = getSetupPart(selection.cpu);
  const ram = getSetupPart(selection.ram);
  const gpu = getSetupPart(selection.gpu);
  const pcCase = getSetupPart(selection.case);
  const cooler = getSetupPart(selection.cooler);
  const psu = getSetupPart(selection.psu);
  const monitor = getSetupPart(selection.monitor);
  const issues: SetupIssue[] = [];
  const error = (key: string, slots: SetupSlot[], en: string, fa: string) =>
    issues.push({ key, severity: 'error', slots, en, fa });
  const warning = (key: string, slots: SetupSlot[], en: string, fa: string) =>
    issues.push({ key, severity: 'warning', slots, en, fa });

  if (m?.socket && cpu?.socket && m.socket !== cpu.socket) {
    error('cpu-socket', ['motherboard', 'cpu'],
      `CPU socket ${cpu.socket} does not match motherboard socket ${m.socket}.`,
      `سوکت پردازنده ${cpu.socket} با سوکت مادربرد ${m.socket} سازگار نیست.`);
  }
  if (m?.memory && ram?.memory && m.memory !== ram.memory) {
    error('ram-type', ['motherboard', 'ram'],
      `Motherboard needs ${m.memory}, but selected memory is ${ram.memory}.`,
      `مادربرد به رم ${m.memory} نیاز دارد ولی رم انتخاب‌شده ${ram.memory} است.`);
  }
  if (m?.formFactor && pcCase?.supportsBoards && !pcCase.supportsBoards.includes(m.formFactor)) {
    error('board-size', ['case', 'motherboard'],
      `The ${m.formFactor} motherboard does not fit this case.`,
      `مادربرد ${m.formFactor} داخل این کیس جا نمی‌شود.`);
  }
  if (gpu?.gpuLength && pcCase?.maxGpuLength && gpu.gpuLength > pcCase.maxGpuLength) {
    error('gpu-clearance', ['case', 'gpu'],
      `Graphics card length ${gpu.gpuLength} mm exceeds case clearance ${pcCase.maxGpuLength} mm.`,
      `طول کارت گرافیک (${gpu.gpuLength} میلی‌متر) از فضای کیس (${pcCase.maxGpuLength} میلی‌متر) بیشتر است.`);
  }
  if (cooler?.coolerHeight && pcCase?.maxCoolerHeight && cooler.coolerHeight > pcCase.maxCoolerHeight) {
    error('cooler-height', ['case', 'cooler'],
      `Cooler height ${cooler.coolerHeight} mm exceeds case limit ${pcCase.maxCoolerHeight} mm.`,
      `ارتفاع خنک‌کننده (${cooler.coolerHeight} میلی‌متر) از محدودیت کیس (${pcCase.maxCoolerHeight} میلی‌متر) بیشتر است.`);
  }
  if (cpu?.socket && cooler?.supportedSockets && !cooler.supportedSockets.includes(cpu.socket)) {
    error('cooler-socket', ['cpu', 'cooler'],
      `CPU cooler does not include a mount for socket ${cpu.socket}.`,
      `خنک‌کننده برای سوکت ${cpu.socket} پایه مناسب ندارد.`);
  }
  const minimumPsu = estimatedPowerRequirement(selection);
  if (psu?.psuWatts && minimumPsu > psu.psuWatts) {
    error('psu-watts', ['psu', 'cpu', 'gpu'],
      `Estimated system minimum is ${minimumPsu} W; selected PSU is ${psu.psuWatts} W.`,
      `توان پیشنهادی این ترکیب حدود ${minimumPsu} وات است؛ پاور انتخابی ${psu.psuWatts} وات است.`);
  }
  if (monitor?.monitorResolution === '1440p' && gpu?.gpuTier === 'entry') {
    warning('monitor-gpu', ['monitor', 'gpu'],
      'A stronger GPU may suit this QHD monitor for demanding games; FPS is not benchmarked.',
      'برای بازی‌های سنگین روی مانیتور QHD ممکن است کارت گرافیک قوی‌تری مناسب باشد؛ فریم‌ریت تست نشده است.');
  }
  return issues;
}

/** Suggestions compare every candidate against ALL currently selected hardware. */
export function recommendParts(selection: SetupSelection, slot: SetupSlot): RecommendedPart[] {
  return partsForSlot(slot)
    .map((part) => {
      const candidate = { ...selection, [slot]: part.id };
      const issues = analyzeSetup(candidate);
      const errors = issues.filter((issue) => issue.severity === 'error' && issue.slots.includes(slot));
      const warnings = issues.filter((issue) => issue.severity === 'warning' && issue.slots.includes(slot));
      const compatible = errors.length === 0;
      const matched = !!(selection.motherboard || selection.cpu || selection.case || selection.gpu);
      const reasonEn = !compatible
        ? errors[0]!.en
        : warnings.length
          ? warnings[0]!.en
          : matched
            ? 'Passes selected socket, clearance and power checks.'
            : 'Available in the demo collection; choose more parts to verify fit.';
      const reasonFa = !compatible
        ? errors[0]!.fa
        : warnings.length
          ? warnings[0]!.fa
          : matched
            ? 'از بررسی سوکت، ابعاد و توان قطعات انتخاب‌شده عبور کرده است.'
            : 'در مجموعه نمایشی موجود است؛ برای بررسی دقیق‌تر قطعات بیشتری انتخاب کنید.';
      return { part, compatible, issues: [...errors, ...warnings], reasonEn, reasonFa };
    })
    .sort((a, b) => Number(b.compatible) - Number(a.compatible) ||
      a.issues.length - b.issues.length || a.part.price - b.part.price);
}

/** Only genuine matching, explicitly selected catalog items can be purchased. */
export function catalogReadyIds(selection: SetupSelection): number[] {
  return selectedParts(selection)
    .filter((part) => typeof part.catalogId === 'number')
    .map((part) => part.catalogId!);
}
