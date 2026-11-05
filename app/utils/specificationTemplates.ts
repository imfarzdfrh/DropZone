/**
 * UI-only templates. Categories are managed in PostgreSQL, so match both their
 * slug and Persian display name. Do not invent values or require template fields.
 */
export interface SpecificationField {
  key: string
  label: string
  placeholder?: string
  unit?: string
  type?: 'text' | 'number' | 'select' | 'boolean'
  options?: string[]
}

export interface SpecificationTemplate {
  id: string
  title: string
  fields: SpecificationField[]
}

const templates: SpecificationTemplate[] = [
  {
    id: 'monitor', title: 'مانیتور',
    fields: [
      { key: 'screenSize', label: 'اندازه نمایشگر', placeholder: '27', unit: 'اینچ' },
      { key: 'resolution', label: 'رزولوشن', placeholder: '2560x1440' },
      { key: 'refreshRateHz', label: 'نرخ نوسازی', type: 'number', unit: 'هرتز', placeholder: '180' },
      { key: 'panelType', label: 'نوع پنل', type: 'select', options: ['IPS', 'VA', 'TN', 'OLED', 'Mini LED'] },
      { key: 'responseTimeMs', label: 'زمان پاسخ‌گویی', type: 'number', unit: 'ms', placeholder: '1' },
      { key: 'adaptiveSync', label: 'همگام‌سازی تطبیقی', type: 'boolean' },
      { key: 'ports', label: 'درگاه‌ها', placeholder: 'HDMI 2.1, DisplayPort 1.4' },
    ],
  },
  {
    id: 'gpu', title: 'کارت گرافیک',
    fields: [
      { key: 'chipset', label: 'چیپست', placeholder: 'RTX 4070 SUPER' },
      { key: 'vramGB', label: 'ظرفیت حافظه گرافیکی', type: 'number', unit: 'GB', placeholder: '12' },
      { key: 'memoryType', label: 'نوع حافظه', type: 'select', options: ['GDDR6', 'GDDR6X', 'GDDR7', 'HBM'] },
      { key: 'boostClockMHz', label: 'فرکانس بوست', type: 'number', unit: 'MHz', placeholder: '2475' },
      { key: 'powerW', label: 'توان مصرفی', type: 'number', unit: 'وات', placeholder: '220' },
      { key: 'lengthMm', label: 'طول کارت', type: 'number', unit: 'میلی‌متر', placeholder: '300' },
      { key: 'gpuSlots', label: 'ضخامت کارت گرافیک (تعداد اسلات)', type: 'number', placeholder: '3' },
      { key: 'recommendedPsuW', label: 'پاور توصیه‌شده سازنده', type: 'number', unit: 'وات' },
      { key: 'requiredPowerConnectors', label: 'کانکتورهای لازم گرافیک', placeholder: 'PCIe8,PCIe8' },
      { key: 'ports', label: 'خروجی تصویر', placeholder: 'HDMI, DisplayPort' },
    ],
  },
  {
    id: 'cpu', title: 'پردازنده',
    fields: [
      { key: 'model', label: 'مدل', placeholder: 'Ryzen 7 7800X3D' },
      { key: 'socket', label: 'سوکت', placeholder: 'AM5 / LGA1700' },
      { key: 'cores', label: 'تعداد هسته', type: 'number', placeholder: '8' },
      { key: 'threads', label: 'تعداد رشته', type: 'number', placeholder: '16' },
      { key: 'baseClockGHz', label: 'فرکانس پایه', type: 'number', unit: 'GHz', placeholder: '4.2' },
      { key: 'boostClockGHz', label: 'فرکانس بوست', type: 'number', unit: 'GHz', placeholder: '5.0' },
      { key: 'tdpW', label: 'توان حرارتی', type: 'number', unit: 'وات', placeholder: '120' },
    ],
  },
  {
    id: 'keyboard', title: 'کیبورد',
    fields: [
      { key: 'switchType', label: 'نوع سوییچ', placeholder: 'Red / Brown / Optical' },
      { key: 'layout', label: 'چیدمان', type: 'select', options: ['100%', '96%', 'TKL', '75%', '65%', '60%'] },
      { key: 'connection', label: 'نوع اتصال', placeholder: 'USB-C / 2.4 GHz / Bluetooth' },
      { key: 'backlight', label: 'نورپردازی', placeholder: 'RGB' },
      { key: 'hotSwappable', label: 'قابلیت تعویض سوییچ', type: 'boolean' },
    ],
  },
  {
    id: 'mouse', title: 'ماوس',
    fields: [
      { key: 'sensor', label: 'حسگر', placeholder: 'Optical / PAW3395' },
      { key: 'maxDpi', label: 'حداکثر DPI', type: 'number', placeholder: '26000' },
      { key: 'pollingRateHz', label: 'نرخ نمونه‌برداری', type: 'number', unit: 'هرتز', placeholder: '1000' },
      { key: 'weightG', label: 'وزن', type: 'number', unit: 'گرم', placeholder: '59' },
      { key: 'connection', label: 'نوع اتصال', placeholder: 'Wired / Wireless' },
      { key: 'programmableButtons', label: 'تعداد کلید قابل برنامه‌ریزی', type: 'number', placeholder: '6' },
    ],
  },
  {
    id: 'case', title: 'کیس کامپیوتر',
    fields: [
      { key: 'formFactor', label: 'فرم‌فکتور', placeholder: 'ATX / Micro-ATX / Mini-ITX' },
      { key: 'material', label: 'جنس بدنه', placeholder: 'Steel / Tempered Glass' },
      { key: 'gpuClearanceMm', label: 'حداکثر طول کارت گرافیک', type: 'number', unit: 'میلی‌متر', placeholder: '360' },
      { key: 'maxGpuSlots', label: 'فضای ضخامت GPU در کیس (اسلات)', type: 'number', placeholder: '3' },
      { key: 'coolerClearanceMm', label: 'حداکثر ارتفاع خنک‌کننده', type: 'number', unit: 'میلی‌متر', placeholder: '170' },
      { key: 'supportedPsuForms', label: 'فرم‌های پاور قابل نصب', placeholder: 'ATX,SFX' },
      { key: 'maxPsuLength', label: 'حداکثر طول پاور', type: 'number', unit: 'میلی‌متر' },
      { key: 'includedFans', label: 'تعداد فن همراه', type: 'number', placeholder: '3' },
      { key: 'radiatorSupport', label: 'پشتیبانی رادیاتور', placeholder: '360mm' },
    ],
  },
  {
    id: 'ram', title: 'حافظه رم',
    fields: [
      { key: 'capacityGB', label: 'ظرفیت', type: 'number', unit: 'GB', placeholder: '32' },
      { key: 'ramModules', label: 'تعداد ماژول واقعی در کیت', type: 'number', placeholder: '2' },
      { key: 'memoryType', label: 'نسل حافظه', type: 'select', options: ['DDR4', 'DDR5'] },
      { key: 'speedMHz', label: 'فرکانس', type: 'number', unit: 'MHz', placeholder: '6000' },
      { key: 'latency', label: 'تأخیر (CL)', placeholder: 'CL30' },
      { key: 'modules', label: 'تعداد ماژول', type: 'number', placeholder: '2' },
    ],
  },
  {
    id: 'storage', title: 'حافظه ذخیره‌سازی',
    fields: [
      { key: 'capacityGB', label: 'ظرفیت', type: 'number', unit: 'GB', placeholder: '1000' },
      { key: 'storageType', label: 'نوع ذخیره‌سازی', type: 'select', options: ['NVMe SSD', 'SATA SSD', 'HDD'] },
      { key: 'interface', label: 'رابط اتصال', placeholder: 'PCIe 4.0 x4' },
      { key: 'storageInterface', label: 'رابط سازگاری قابل بررسی', type: 'select', options: ['M2_NVME', 'SATA'] },
      { key: 'storageLengthMm', label: 'طول M.2', type: 'number', unit: 'میلی‌متر', placeholder: '80' },
      { key: 'readSpeedMBs', label: 'سرعت خواندن', type: 'number', unit: 'MB/s', placeholder: '7000' },
      { key: 'writeSpeedMBs', label: 'سرعت نوشتن', type: 'number', unit: 'MB/s', placeholder: '6000' },
    ],
  },
  {
    id: 'headset', title: 'هدست و هدفون',
    fields: [
      { key: 'driverSizeMm', label: 'قطر درایور', type: 'number', unit: 'میلی‌متر', placeholder: '50' },
      { key: 'connection', label: 'نوع اتصال', placeholder: 'USB / 3.5mm / Wireless' },
      { key: 'microphone', label: 'میکروفون داخلی', type: 'boolean' },
      { key: 'surroundSound', label: 'صدای فراگیر', type: 'boolean' },
      { key: 'batteryHours', label: 'شارژدهی', type: 'number', unit: 'ساعت', placeholder: '30' },
    ],
  },
  {
    id: 'psu', title: 'منبع تغذیه',
    fields: [
      { key: 'psuWatts', label: 'توان نامی واقعی', type: 'number', unit: 'وات' },
      { key: 'psuFormFactor', label: 'فرم پاور', type: 'select', options: ['ATX', 'SFX', 'SFX-L'] },
      { key: 'psuLength', label: 'طول پاور', type: 'number', unit: 'میلی‌متر' },
      { key: 'powerConnectors', label: 'کانکتورهای بومی پاور', placeholder: 'PCIe8,PCIe8,12VHPWR' },
      { key: 'efficiency', label: 'رده بازدهی', placeholder: '80 PLUS Gold' },
      { key: 'formFactor', label: 'فرم پاور', placeholder: 'ATX' },
    ],
  },
  {
    id: 'cooler', title: 'خنک‌کننده پردازنده',
    fields: [
      { key: 'coolerHeightMm', label: 'ارتفاع خنک‌کننده', type: 'number', unit: 'میلی‌متر' },
      { key: 'supportedSockets', label: 'سوکت‌ها با پایه همراه', placeholder: 'AM5,LGA1700' },
      { key: 'coolerType', label: 'نوع خنک‌کننده', type: 'select', options: ['Air', 'AIO'] },
    ],
  },
  {
    id: 'motherboard', title: 'مادربرد',
    fields: [
      { key: 'socket', label: 'سوکت پردازنده', placeholder: 'AM5' },
      { key: 'chipset', label: 'چیپست', placeholder: 'B650' },
      { key: 'formFactor', label: 'فرم‌فکتور', placeholder: 'ATX' },
      { key: 'ramType', label: 'نسل رم', type: 'select', options: ['DDR4', 'DDR5'] },
      { key: 'ramSlots', label: 'تعداد اسلات رم', type: 'number', placeholder: '4' },
      { key: 'm2Slots', label: 'تعداد درگاه M.2', type: 'number', placeholder: '2' },
      { key: 'm2Lengths', label: 'طول‌های M.2 مورد پشتیبانی', placeholder: '42,60,80,110' },
      { key: 'storageInterfaces', label: 'رابط‌های حافظه', placeholder: 'M2_NVME,SATA' },
      { key: 'supportedCpuIds', label: 'شناسه پردازنده‌های تأییدشده (در صورت وجود)', placeholder: 'exact IDs from manufacturer CPU list' },
    ],
  },
]

/** Avoid confusing accessories with main products; unknown categories use the custom editor. */
export function getSpecificationTemplate(categorySlug: string, categoryName = ''): SpecificationTemplate | null {
  const slug = categorySlug.toLowerCase().trim()
  const name = categoryName.toLowerCase().trim()
  if (/(?:^|-)(accessories|accessory|mounts|cables)(?:$|-)/.test(slug) || /لوازم جانبی|کابل|پایه مانیتور/.test(name)) return null
  const match = (pattern: RegExp, persian: RegExp) => pattern.test(slug) || persian.test(name)
  let id: string | null = null
  if (match(/(?:^|-)(monitors?|displays?|gaming-monitors)(?:$|-)/, /مانیتور|نمایشگر/)) id = 'monitor'
  else if (match(/(?:^|-)(gpus?|graphics?-cards?|video-cards?)(?:$|-)/, /کارت گرافیک|پردازنده گرافیکی/)) id = 'gpu'
  else if (match(/(?:^|-)(cpus?|processors?)(?:$|-)/, /پردازنده|سی پی یو|سی‌پی‌یو/)) id = 'cpu'
  else if (match(/(?:^|-)(keyboards?)(?:$|-)/, /کیبورد|صفحه کلید/)) id = 'keyboard'
  else if (match(/(?:^|-)(mice|mouse|gaming-mouse)(?:$|-)/, /ماوس|موس گیمینگ/)) id = 'mouse'
  else if (match(/(?:^|-)(pc-cases?|computer-cases?|cases?|chassis)(?:$|-)/, /کیس کامپیوتر|کیس گیمینگ/)) id = 'case'
  else if (match(/(?:^|-)(ram|memory|memory-kits?)(?:$|-)/, /حافظه رم|رم کامپیوتر/)) id = 'ram'
  else if (match(/(?:^|-)(ssds?|hdds?|storage|hard-drives?)(?:$|-)/, /اس اس دی|هارد دیسک|حافظه ذخیره/)) id = 'storage'
  else if (match(/(?:^|-)(headsets?|headphones?)(?:$|-)/, /هدست|هدفون/)) id = 'headset'
  else if (match(/(?:^|-)(psus?|power-supplies|power-supply)(?:$|-)/, /منبع تغذیه|پاور کامپیوتر/)) id = 'psu'
  else if (match(/(?:^|-)(cpu-coolers?|coolers?|air-coolers?|liquid-coolers?)(?:$|-)/, /خنک‌کننده پردازنده|کولر پردازنده/)) id = 'cooler'
  else if (match(/(?:^|-)(motherboards?|mainboards?)(?:$|-)/, /مادربرد/)) id = 'motherboard'
  return templates.find((item) => item.id === id) || null
}
