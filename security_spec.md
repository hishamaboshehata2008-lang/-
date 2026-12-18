# Noor Security Specification (Payload-First TDD)

## 1. Data Invariants
1. A `/users/{userId}` document may only be read, created, updated, or deleted by its verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. Every `/users/{userId}/preferences/{prefId}` and `/users/{userId}/bookmarks/{bookmarkId}` document must have an existing parent `/users/{userId}` document owned by `request.auth.uid` (Master Gate).
3. All `uid` and `createdAt` fields are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. All document IDs (`userId`, `prefId`, `bookmarkId`) match `^[a-zA-Z0-9_\-]+$` and are at most 128 characters.
5. No shadow/ghost fields are permitted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/alice`.
2. Unverified email user writing to `/users/alice`.
3. Identity spoofing: Bob creating `/users/alice` with `uid: "alice"`.
4. Shadow field injection: Alice creating `/users/alice` with extra `isAdmin: true`.
5. Oversized string poisoning: `displayName` of 5000 chars.
6. Forged timestamp: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. Cross-user bookmark read/list: Bob reading `/users/alice/bookmarks`.
8. Invalid `bookmarkId` path variable with spaces or length > 128.
9. Orphaned preference write when parent `/users/{userId}` does not exist.
10. Value poisoning on update: setting `quranFontSize: "big"` or `quranFontSize: 999`.
11. Immutable field tampering: updating `uid` or `createdAt` on `/users/alice`.
12. Blanket query scraping: `list` on `/users` collection.
