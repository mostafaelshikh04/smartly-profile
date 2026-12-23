# Smartly Tech — Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Each authenticated user UID maps to exactly one `/users/{uid}` document and one `/profiles/{uid}` document.
2. Each public URL slug maps to exactly one immutable `/slugs/{username}` document whose `uid` equals the owning profile's `uid`.
3. Only a verified administrator (`moustfamahmoud04@gmail.com` with `email_verified == true` or presence in `/admins/{uid}`) may create customer accounts, list `/users` or `/profiles`, or activate/deactivate accounts.
4. Deactivated accounts (`accountStatus != 'active'`) cannot modify their profile or links.
5. `username` and `uid` on `/profiles/{uid}` are immutable after creation, guaranteeing permanent NFC/QR stand URLs.
6. Every link `url` must start with `https://`, `http://`, `tel:`, or `mailto:` (blocking `javascript:` and `data:` XSS schemes).
7. Private account emails live solely in `/users/{uid}` and are never readable by other customers or unauthenticated visitors.
8. Public visitors may `get` `/slugs/{username}`, `get` `/profiles/{uid}`, and `list` only `/links` where `isActive == true`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Self-assigned admin role**: Customer creates `/users/cust1` with `{ role: "admin", ... }`.
2. **Email spoof admin claim**: Token has `email: "moustfamahmoud04@gmail.com"` with `email_verified: false` listing `/users`.
3. **Cross-tenant profile edit**: Customer A updates `/profiles/customerB` with `{ businessName: "Hijacked" }`.
4. **Username mutation**: Customer A updates `/profiles/customerA` changing `username` from `"cafe"` to `"stolen"`.
5. **Shadow ghost field**: Customer A updates `/profiles/customerA` adding `{ isVerified: true }`.
6. **Deactivated customer write**: Inactive customer updates `/profiles/inactiveUid` or creates a link.
7. **Orphaned link**: Creating `/links/abc` for a non-existent `profiles/{uid}`.
8. **XSS link URL**: Creating `/links/xss` with `{ url: "javascript:alert(1)" }`.
9. **ID poisoning**: Creating `/links/<1500-char string>` or `/profiles/invalid!id`.
10. **PII scrape**: Unauthenticated user or Customer A reads `/users/customerB` or lists `/users`.
11. **Inactive link leak**: Unauthenticated user lists `/links` without filtering `isActive == true`.
12. **Client timestamp forgery**: Creating `/links/l1` with a backdated `updatedAt` instead of `request.time`.
