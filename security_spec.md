# Firestore Security Specification (Phase 0 TDD)

## Data Invariants
1. **Merchant PII Isolation**: `/merchants/{userId}` holds private business contact info (`businessEmail`, `whatsappPhone`, `country`). Only the authenticated owner (`request.auth.uid == userId`) or verified admin can read or write it.
2. **Store Ownership & Slug Integrity**: `/stores/{storeId}` can only be created by an authenticated, email-verified user setting `ownerId == request.auth.uid`. Updates and deletes require ownership or verified admin status. `ownerId` and `createdAt` are immutable.
3. **Public Storefront vs. Paused Store**: Only `published == true` stores are readable/listable by public shoppers; paused stores are only visible to their `ownerId` or verified admin.
4. **Master Gate on Products**: `/stores/{storeId}/products/{productId}` requires the caller to own the parent store (`/stores/{storeId}`) on every write, and `product.storeId == storeId` and `product.ownerId` matches the parent store owner. Public shoppers may only read/list `active == true` products.
5. **Order Confidentiality & Guest Checkout**: Anyone browsing a published storefront may create an order (`status == 'Pending'`) with valid bounded items (`<= 30`), valid parent store `ownerId`, and server `request.time` timestamps. Only the store owner or verified admin can read, list, or update order fulfillment status.
6. **Terminal Order States**: Orders reaching `'Delivered'` or `'Cancelled'` cannot be modified further by store workflows (verified admin override permitted).
7. **Account & Google Email Suspension Enforcement**: Only verified platform admins (`isAdmin()`) may create, update, list, or delete `/suspendedUsers/{userId}` and `/suspendedEmails/{emailKey}` records, and may never self-suspend. Suspended UIDs and suspended Google emails are blocked from creating, updating, or deleting merchants, stores, products, coupons, or store operational records.
8. **Suspension PII Isolation**: Individual signed-in users may only `get` their own `/suspendedUsers/{uid}` or `/suspendedEmails/{emailKey}` document to render their lockout notice, and are denied `list` access or reading anyone else's suspension status.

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
13. Non-admin attempting to read/list/write `/suspendedUsers` or `/suspendedEmails` -> `PERMISSION_DENIED`
14. Suspended UID or suspended Google email attempting to create or edit a store or product -> `PERMISSION_DENIED`
15. Suspended user attempting to `get` another user's `/suspendedEmails/{otherKey}` record -> `PERMISSION_DENIED`
