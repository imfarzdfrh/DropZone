import type { Product } from '~/types/product';
import type { ProductLanguage } from '~/utils/productRoutes';
import { faTranslations } from '~/i18n/fa';

interface Spec { en: string; fa: string; value: string }

const details: Record<number, Spec[]> = {
  101: [{ en: 'Drivers', fa: 'درایور', value: '50 mm' }, { en: 'Battery', fa: 'باتری', value: '30 hours' }],
  102: [{ en: 'Layout', fa: 'چیدمان', value: '75%' }, { en: 'Switches', fa: 'سوییچ', value: 'Hot-swappable' }],
  104: [{ en: 'Display', fa: 'نمایشگر', value: '27-inch QHD' }, { en: 'Refresh rate', fa: 'نرخ نوسازی', value: '180 Hz' }, { en: 'Panel', fa: 'پنل', value: 'IPS' }],
  105: [{ en: 'Weight', fa: 'وزن', value: '58 g' }, { en: 'Sensor', fa: 'سنسور', value: '26K optical' }],
  109: [{ en: 'CPU', fa: 'پردازنده', value: '8-core' }, { en: 'RAM', fa: 'رم', value: '32 GB' }, { en: 'SSD', fa: 'حافظه', value: '1 TB' }],
  120: [{ en: 'Screen', fa: 'نمایشگر', value: '16-inch 165 Hz' }, { en: 'RAM', fa: 'رم', value: '16 GB' }, { en: 'SSD', fa: 'حافظه', value: '1 TB' }],
  121: [{ en: 'Memory', fa: 'رم', value: '32 GB (2 × 16 GB)' }, { en: 'Speed', fa: 'سرعت', value: 'DDR5-6000' }],
  124: [{ en: 'Dimensions', fa: 'ابعاد', value: '140 × 70 cm' }],
};
export function productDisplayName(product: Product, language: ProductLanguage) {
  if (product.isReal) return language === 'fa' ? (product.nameFa || product.name) : product.name;
  return language === 'fa' ? (faTranslations[product.name] || product.name) : product.name;
}
export function productSpecifications(product: Product, language: ProductLanguage) {
  const rows = (product.isReal ? undefined : details[product.id]) || product.summary.split(' · ').map((value, i) => ({
    en: 'Feature ' + (i + 1), fa: 'ویژگی ' + (i + 1), value,
  }));
  return [...rows, { en: 'Platform', fa: 'پلتفرم', value: product.platform },
    { en: 'Type', fa: 'نوع', value: product.kind === 'physical' ? (language === 'fa' ? 'فیزیکی' : 'Physical') : (language === 'fa' ? 'دیجیتال' : 'Digital') }]
    .map((item) => ({ label: item[language], value: item.value }));
}
export function productDescription(product: Product, language: ProductLanguage): string {
  const name = productDisplayName(product, language);
  if (product.isReal) return language === 'fa' ? (product.descriptionFa || product.summaryFa || name) : (product.description || product.summary || name);
  if (language === 'fa') {
    const category = product.id === 109 ? 'کیس گیمینگ' : 'تجهیزات و محصولات گیمینگ';
    return 'مشخصات و ویژگی‌های ' + name + ' در دسته ' + category + ' دراپ‌زون. این محصول و قیمت آن فعلاً آزمایشی هستند و فروش فعال نیست.';
  }
  return 'Explore ' + name + ' features and specifications at Dropzone. Illustrative demo listing only; no live price or checkout.';
}
