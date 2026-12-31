# YOUR AI — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` (including `conversations`, `messages`, and `svgProjects`) is strictly readable and writable only by the authenticated owner whose `request.auth.uid == userId`.
2. **Email Verification**: Every write requires `request.auth.token.email_verified == true`.
3. **Immutable Identity & Timestamps**: `uid`, `ownerId`, `conversationId`, `id`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Master Gate Relational Integrity**: Creating or reading a message under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` requires the parent conversation to exist and belong to `request.auth.uid`.
5. **Bounded Payload & No Shadow Fields**: Every string field enforces exact `maxLength` bounds from `firebase-blueprint.json`, every enum field enforces exact allowed values, and `hasAll` + `hasOnly` (on create) and `affectedKeys().hasOnly(...)` (on update) block shadow fields.
6. **PII Isolation**: User email addresses reside exclusively inside `/users/{userId}` with owner-only `get` and `write` access; `list` on `/users` is denied.
7. **Server-Side API Key**: `GEMINI_API_KEY` is read exclusively in `server.ts` and never sent to the browser.
8. **SVG Sanitization**: All generated or imported SVG markup is sanitized with `DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true } })` before mounting in the DOM.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice/conversations`.
2. **Cross-user get** of `/users/alice` (PII email exposure) by `bob`.
3. **Cross-user list** of `/users/alice/conversations` by `bob`.
4. **Unverified email write** creating a conversation with `email_verified: false`.
5. **Identity spoofing** creating `/users/alice/conversations/c1` with `ownerId: "bob"`.
6. **Shadow field injection** adding `isAdmin: true` on `/users/alice` creation.
7. **Client timestamp forgery** setting `createdAt` to a fabricated past date instead of `request.time`.
8. **ID poisoning** creating `/users/alice/conversations/<150-char-invalid-id!@#>`.
9. **Value poisoning** updating `title` to a 500-character string (exceeds `maxLength: 120`).
10. **Immutable field tampering** changing `ownerId` or `createdAt` during a conversation update.
11. **Orphaned message creation** inserting a message under a non-existent `conversationId`.
12. **Blanket users enumeration** attempting `list` on `/users`.
