import { createError } from 'h3';
import type { Product } from '~/types/product';
import type { QueryResultRow } from 'pg';

export interface ProductRecord extends QueryResultRow {
 id: string; slug: string; sku: string | null;
 name_en: string; name_fa: string;
 summary_en: string; summary_fa: string;
 description_en: string; description_fa: string;
 category: string; subcategory: string;
 kind: 'physical' | 'digital'; image_url: string;
 currency: 'IRR' | 'USD' | 'EUR'; price_minor: string;
 stock: number; status: 'draft' | 'published';
}
export interface ProductInput {
 slug: string; sku: string | null; nameEn: string; nameFa: string;
 summaryEn: string; summaryFa: string;
 descriptionEn: string; descriptionFa: string;
 category: string; subcategory: string; kind: 'physical' | 'digital';
 imageUrl: string; currency: 'IRR' | 'USD' | 'EUR';
 priceMinor: number; stock: number; status: 'draft' | 'published';
}
const bad = (message: string): never => { throw createError({ statusCode: 400, statusMessage: message }); };
export function parseProductInput(value: unknown): ProductInput {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return bad('Invalid product data');
 const d = value as Record<string, unknown>;
 const field = (key: string, max: number) => {
   const v = d[key];
   if (v === undefined || v === null) return '';
   if (typeof v !== 'string' || v.trim().length > max) return bad('Invalid ' + key);
   return v.trim();
 };
 const slug=field('slug',120).toLowerCase(), sku=field('sku',80) || null;
 const nameEn=field('nameEn',200), nameFa=field('nameFa',200);
 const summaryEn=field('summaryEn',2000), summaryFa=field('summaryFa',2000);
 const descriptionEn=field('descriptionEn',12000), descriptionFa=field('descriptionFa',12000);
 const category=field('category',70), subcategory=field('subcategory',70);
 const imageUrl=field('imageUrl',2048);
 const kind=d.kind, currency=d.currency, status=d.status;
 const priceMinor=d.priceMinor, stock=d.stock;
 if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3) return bad('Invalid slug');
 if (!nameEn || !/^[a-z0-9-]+$/.test(category) || (subcategory && !/^[a-z0-9-]+$/.test(subcategory))) return bad('Invalid name or category');
 if (sku && !/^[A-Za-z0-9_.-]+$/.test(sku)) return bad('Invalid SKU');
 if (kind !== 'physical' && kind !== 'digital') return bad('Invalid kind');
 if (currency !== 'IRR' && currency !== 'USD' && currency !== 'EUR') return bad('Unsupported currency');
 if (status !== 'draft' && status !== 'published') return bad('Invalid status');
 if (typeof priceMinor !== 'number' || !Number.isSafeInteger(priceMinor) || priceMinor < 0 || priceMinor > 9e12 ||
     typeof stock !== 'number' || !Number.isSafeInteger(stock) || stock < 0 || stock > 100000000) return bad('Invalid price or stock');
 if (imageUrl && !(imageUrl.startsWith('/images/') && !imageUrl.includes('..') && !imageUrl.includes('\\') && !imageUrl.includes('?')) &&
     !/^https:\/\/[A-Za-z0-9.-]+(?:\/[^\s]*)?$/.test(imageUrl)) return bad('Image must be /images/ or HTTPS');
 if (status === 'published' && (!nameFa || !summaryFa || !imageUrl || priceMinor <= 0)) return bad('Published items require Persian details, an image and positive price');
 return { slug,sku,nameEn,nameFa,summaryEn,summaryFa,descriptionEn,descriptionFa,category,subcategory,kind,imageUrl,currency,priceMinor,stock,status };
}
export function recordToProduct(row: ProductRecord): Product {
 return {
   id: Number(row.id), slug: row.slug, name: row.name_en, nameFa: row.name_fa,
   summary: row.summary_en, summaryFa: row.summary_fa,
   description: row.description_en, descriptionFa: row.description_fa,
   category: row.category, subcategory: row.subcategory, kind: row.kind,
   image: row.image_url, price: Number(row.price_minor) / (row.currency === 'IRR' ? 1 : 100),
   currency: row.currency, stock: row.stock, isReal: true,
   platform: row.kind === 'digital' ? 'Digital' : 'Gaming',
 };
}
export function postgresError(error: unknown): never {
 if (typeof error === 'object' && error && 'code' in error && error.code === '23505')
   throw createError({ statusCode: 409, statusMessage: 'Slug or SKU already exists' });
 throw error;
}
