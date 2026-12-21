# Security Specification — Mishkat (مشكاة)

## 1. Data Invariants
1. **Owner-Only Private Data**: `users/{userId}` and all nested subcollections (`bookmarks`, `tasbeehCounters`, `lessonProgress`, `notes`, `habits`) are readable and writable exclusively by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate Sync**: Every write to a subcollection under `users/{userId}` requires that the parent `users/{userId}` document exists.
3. **PII Isolation**: User `email` is stored exclusively inside `users/{userId}` (owner-only read, no `list` access) and never included in `posts/{postId}`.
4. **Strict Timestamps & Immutability**: `createdAt` and `updatedAt` must equal `request.time`. On update, `uid`/`ownerId`/`authorId`, `email`, and `createdAt` are immutable.
5. **Bounded Sizes & Arrays**: Every string field has explicit `.size()` bounds matching `firebase-blueprint.json`. `khatmaCompletedJuz` is bounded to `<= 30` integer entries; `completedIds` is bounded to `<= 25` string entries.
6. **Public Community Posts**: `posts/{postId}` only allows reading documents where `visibility == 'public'`. Only signed-in, verified authors may create, update, or delete their own posts.

## 2. Adversarial Test Matrix (Dirty Dozen)
1. Cross-user profile read (`users/otherUid` as `userA`) -> `PERMISSION_DENIED`
2. Profile list scraping (`list /users`) -> `PERMISSION_DENIED`
3. Shadow field injection on profile create (`isAdmin: true`) -> `PERMISSION_DENIED`
4. Spoofed `ownerId` on bookmark create (`ownerId: 'otherUid'`) -> `PERMISSION_DENIED`
5. Orphan bookmark write without existing `users/{uid}` -> `PERMISSION_DENIED`
6. Forged client timestamp on note create (`createdAt: 2020-01-01`) -> `PERMISSION_DENIED`
7. Oversized `content` string (> 4000 chars) on study note -> `PERMISSION_DENIED`
8. Unbounded array (> 30 entries) in `khatmaCompletedJuz` -> `PERMISSION_DENIED`
9. Invalid document ID (`../../bad` or > 128 chars) -> `PERMISSION_DENIED`
10. Unverified email user writing to `posts/{postId}` -> `PERMISSION_DENIED`
11. Modifying another user's community post -> `PERMISSION_DENIED`
12. Value poisoning on `tasbeehCounters` (`count: -5` or string type) -> `PERMISSION_DENIED`

## 3. Red Team Audit Summary
- **Identity Spoofing**: Blocked via `request.auth.uid == userId` and `incoming().ownerId == userId` / `incoming().authorId == request.auth.uid`.
- **Shadow Updates**: Blocked via `hasAll` + `hasOnly` on `create` and `affectedKeys().hasOnly(...)` + validation helpers on every `update`.
- **PII Leak**: Blocked by prohibiting `list` on `/users` and omitting `email` from `/posts`.
- **Value Poisoning**: Blocked by running `isValid[Entity](incoming())` on every `update`.
