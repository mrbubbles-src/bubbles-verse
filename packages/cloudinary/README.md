# @bubbles/cloudinary

Server-only utilities for signed uploads to the existing Cloudinary account. Import these only from trusted server code. Each app owns authorization, its fixed folder, media visibility and database references.

- `@bubbles/cloudinary/upload` signs the existing multipart upload with `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY` and server-only `CLOUDINARY_API_SECRET`. The [EditorJS adapter](../markdown-editor/src/server/cloudinary-upload.ts) preserves its public API and response format.
- `@bubbles/cloudinary/images` exports `uploadCover(request, folder)`. Authorize the request before calling it. Choose the folder in server code. The function accepts exactly one multipart field named `image`, up to 4 MiB and 24 megapixels, in JPEG, PNG or WebP format. It decodes a still image with Sharp, auto-orients it, resizes within 2400 pixels, drops metadata and writes WebP with a fresh UUID and overwrites disabled. It returns the HTTPS delivery URL and dimensions.

Use `bubbles-verse/<environment>/<app>/<purpose>` for new media. The Website editor uses `bubbles-verse/development/website/projects` locally. Validate returned URLs against the expected cloud and path before storage. A normal Cloudinary upload is publicly deliverable. Use an authenticated delivery policy for private material. Clearing a reference does not delete the file.

Run `bun run test run`, `bun run typecheck` and `bun run lint`. Upload tests mock the network.
