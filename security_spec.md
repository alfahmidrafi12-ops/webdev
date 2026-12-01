# Firestore Security Specification (Phase 0 TDD)

## Data Invariants
1. **Merchant PII Isolation**: `/merchants/{userId}` holds private business contact info (`businessEmail`, `whatsappPhone`, `country`). Only the authenticated owner (`request.auth.uid == userId`) or verified admin can read or write it.
2. **Store Ownership & Slug Integrity**: `/stores/{storeId}` can only be created by an authenticated, email-verified user setting `ownerId == request.auth.uid`. Updates and deletes require ownership or verified admin status. `ownerId` and `createdAt` are immutable.
3. **Public Storefront vs. Paused Store**: Only `published == true` stores are readable/listable by public shoppers; paused stores are only visible to their `ownerId` or verified admin.
4. **Master Gate on Products**: `/stores/{storeId}/products/{productId}` requires the caller to own the parent store (`/stores/{storeId}`) on every write, and `product.storeId == storeId` and `product.ownerId` matches the parent store owner. Public shoppers may only read/list `active == true` products.
5. **Order Confidentiality & Guest Checkout**: Anyone browsing a published storefront may create an order (`status == 'Pending'`) with valid bounded items (`<= 30`), valid parent store `ownerId`, and server `request.time` timestamps. Only the store owner or verified admin can read, list, or update order fulfillment status.
6. **Terminal Order States**: Orders reaching `'Delivered'` or `'Cancelled'` cannot be modified further by store workflows (verified admin override permitted).

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/merchants/user-123` -> `PERMISSION_DENIED`
2. Cross-user read/write of `/merchants/other-user` -> `PERMISSION_DENIED`
3. Creating `/stores/acme` with spoofed `ownerId: "victim"` -> `PERMISSION_DENIED`
4. Shadow field injection `{ ...validStore, isVerified: true }` -> `PERMISSION_DENIED`
5. Oversized `storeId` (> 128 chars) or invalid characters (`../bad`) -> `PERMISSION_DENIED`
6. Unverified email admin spoof (`email: "alfahmidrafi2@gmail.com", email_verified: false`) -> `PERMISSION_DENIED`
7. Updating immutable `ownerId` or `createdAt` on `/stores/acme` -> `PERMISSION_DENIED`
8. Non-owner creating a product under `/stores/acme/products/p1` -> `PERMISSION_DENIED`
9. Public shopper listing hidden products (`active == false`) -> `PERMISSION_DENIED`
10. Guest shopper reading `/stores/acme/orders/ord-1` (customer PII leak) -> `PERMISSION_DENIED`
11. Guest shopper creating an order directly in `'Delivered'` status -> `PERMISSION_DENIED`
12. Client forging `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`
