# Smart product specification fields — DropZone Admin

## Usage
On the admin product **new** and **edit** screens, choose a category. If the category name or slug matches a known product type, suggested fields appear automatically:

- Monitors: size, resolution, refresh rate (Hz), panel, response time, adaptive sync, ports
- GPUs: chipset, VRAM, memory type, boost clock, power, size, ports
- CPUs: socket, cores/threads, base/boost frequency, TDP
- Keyboards, mice, cases, RAM, SSD/HDD, headsets, motherboards: category-specific fields

Each field is **optional**. The editor does not insert guesses or fabricated specifications. Select or enter values yourself. The stored JSONB `specifications` object uses stable English keys (e.g., `refreshRateHz`), while the editor shows Persian labels. Old values (including numbers, booleans and nulls) are preserved on load/save; updating a field can convert its representation to a string, except boolean fields.

For any category without a matching preset, the **extra specifications** key/value editor stays available. Existing fields from another category stay as extras when a category changes, rather than being deleted. Empty optional preset fields are not saved.

## Compatible with the database
No migration, seed or schema change is necessary. The existing `commerce_products.specifications` JSONB object supports these scalar values. The existing strict server-side validation still limits values to 35 keys, 5000 JSON characters, safe English attribute keys, and scalar values. Field suggestions are a UI convenience, not a replacement for server validation.

## Verify
Run `npm test && npm run lint && npm run typecheck && npm run build` in the branch. On localhost, open `/admin/products/new`; select `gaming-monitors` or create a category named `مانیتور گیمینگ`, fill the refresh rate and resolution, add one custom field, save the product, reopen it and confirm all values remain. Change category to a GPU; monitor-specific values should remain editable under extras until explicitly removed.

No changes to customer-facing product detail, prices, discount calculations, image uploads, or Hot Deals are made by this feature.
