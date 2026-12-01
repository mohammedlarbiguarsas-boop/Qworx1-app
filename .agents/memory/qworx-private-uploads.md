---
name: Qworx private uploads
description: Ownership and metadata validation for private App Storage uploads.
---

Replit App Storage's signed upload endpoint does not expose signed custom metadata headers in this project. Bind an upload reservation to the authenticated user, then after the object exists, verify its stored content type and byte size before writing the ACL with `setObjectAclPolicy`.

Profile/avatar/cover images, posts, gallery items, and product images should use authenticated-read visibility: any signed-in user may view them, while `/storage/objects/*` still requires a session. Keep private visibility for chat voice and media.

**Why:** GCS object metadata cannot be set through `setObjectAclPolicy` before the uploaded object exists, and the App Storage signing endpoint does not document support for signing the required metadata headers. Qworx media shown across profiles and catalogs must be readable by signed-in visitors without making object URLs anonymous.

**How to apply:** Keep the upload URL flow direct-to-storage, scope generated object paths to the authenticated user, and require a server-side finalize call before the app saves or uses the object path. Do not trust client-declared MIME or size without checking stored metadata. Choose authenticated-read for public-facing Qworx media and private only for chat voice/media.
