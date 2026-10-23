# DropZone Product Media Gallery — Local and Hosted Setup

## Database migration
Apply once after `001_commerce_foundation.sql` and `002_commerce_admin.sql`. This adds the JSONB `image_urls` array (max 6), copies existing `image_url` into the array, and keeps `image_url` for storefront cards and existing API clients.

```bash
cd ~/Desktop/dev/DropZone
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/003_product_media_gallery.sql
```

The migration is repeatable and **does not delete existing products**.

## Upload storage
Authenticated administrators may upload up to 6 JPEG, PNG or WebP images per product, with a maximum of 3 MB per file. Images are saved with random names and served by `/api/v1/product-media/{uuid}.{ext}`, with sniffing disabled. No SVG, HTML or arbitrary files are accepted.

In Nuxt development, uploads are written under `.data/product-media`, which Git ignores. In production, **set an absolute `DROPZONE_UPLOAD_DIR` path backed by durable storage, and configure the reverse proxy to limit POST /api/v1/admin/media to 3.1 MB**. The server rejects uploads in production if no durable directory is configured; local container images alone are not persistent. Back up this directory alongside PostgreSQL. For horizontally scaled deployment, replace this local filesystem adapter with object storage before release.

Uploading a file creates a media asset; images only appear on the storefront after saving the product. Uploads never automatically activate drafts, change price/stock, or trigger checkout. Removing a gallery image removes its reference, not the disk file: orphan-image garbage collection remains a separate maintenance task.

The cover image is the **first gallery entry**. Reorder with arrows, or paste an HTTPS image URL. Existing products with only `image_url` remain compatible.

## Price and Hot Deals
The price/sale-price editor still operates on each SKU. Only active in-stock variants with a lower sale price appear in live Hot Deals. Editing a gallery does not affect the discount calculation, and changes require saving the product or variant in the admin panel.

## Percentage discount editor
In the SKU editor, enter a whole-number percentage between 1 and 99 to automatically calculate the discounted Toman amount from the regular price, or directly edit the discounted amount. This is a convenience preview; the existing backend constraint still rejects a sale price greater than the regular price. Setting or clearing a sale price takes effect in Hot Deals only after saving that SKU.
