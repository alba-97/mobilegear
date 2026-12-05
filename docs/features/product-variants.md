## Problem

Every product is a single SKU (`products.price`, `products.stock`, one `img`). A phone/accessory store needs colour/storage variants with their own price, stock and image; otherwise stock and pricing are wrong as soon as a product has options.

## Scope

- `product_variants` table: id, product_id, name/label, sku, price, stock, image, active, timestamps; unique `(product_id, sku)`.
- Migration: every existing product gets one default variant mirroring its current price/stock/image.
- API: product detail/list include variants; cart/order payloads carry `variantId`; the server validates that the variant belongs to the product and uses the variant price/stock.
- `cart_items` / order items store the variant id and label; order history shows the variant.
- Redux cart keyed by `productId + variantId`.
- Product detail: variant selector, per-variant stock/price/image, disabled combinations.
- Admin: manage variants (add/edit/stock/active), while single-variant products stay simple.
- Tests: API validation, cart keying, stock decrement per variant, admin CRUD.

## Out of scope

- Arbitrary option matrices (size × colour with generated combinations); start with a flat variant list.
- Per-warehouse inventory.

## Acceptance criteria

- [ ] Products without variants behave exactly as today (default variant).
- [ ] Selecting a variant updates price, stock and image on the product page.
- [ ] Cart lines with different variants do not merge.
- [ ] The server rejects a variant that does not belong to the product, a wrong price, or insufficient stock.
- [ ] Order creation decrements only the selected variant's stock.
- [ ] Admin can create/edit/deactivate variants and see stock.
- [ ] Existing 384 tests pass; new tests cover the above.

## Test plan

- Unit: variant mapping, cart keying, server validation, stock decrement, admin CRUD.
- Manual: buy two variants of one product, check stock and order detail.

## Size / area

L · catalog / db / cart / admin
