# HireFlow Viewer 0.1

An offline, read-only supervisory snapshot viewer for HireFlow Desktop 1.9.4. No cloud account, database connection, write-back, archive access, or live sync. The app displays active requisitions and selected applicant status, workflow stage colors, and task progress as of a clearly labeled timestamp.

## Test safely

Only use fictional data during evaluation. The distribution includes `demo.hfsnapshot`, a synthetic encrypted sample, with passphrase:

    Fictional snapshot passphrase 2468

On a computer with Node.js 24 installed, extract the complete ZIP, run `node serve.cjs` in its folder, and open **http://localhost:8766**. The viewer runs locally in your browser. Select the sample and enter the passphrase. Wait until the header reports **Offline app ready** before disconnecting. No runtime npm packages are required to run the viewer.

To try a desktop-generated snapshot, in HireFlow Desktop 1.9.4 choose **Pull Reports → Supervisor snapshot**, enter a unique passphrase twice, and save the encrypted `.hfsnapshot` file. Applicant names are omitted unless explicitly selected. Open that file in the viewer; use only fictional records until the department approves handling operational data on a mobile device.

## iPhone installation (requires approved HTTPS host once)

This is an installable web app, not a signed iOS executable. A local HTML file in Files or a GitHub source ZIP is not a reliable iPhone home-screen app. An approved HTTPS static host must serve these **app assets only**, all under the same dedicated path or origin:

- index.html, style.css, viewer.js, snapshot.js
- manifest.webmanifest, sw.js, icon.svg, icon-180.png, icon-192.png, icon-512.png

Do not publish the demo, tests, repository internals, snapshots or any records on the host. Serve the assets using their correct content types. The app's HTML restricts network connections and third-party code; if configuring server CSP, do not apply the document's `connect-src 'none'` to the service worker script (it must initially fetch its own same-origin app assets). Use a dedicated trusted origin; do not place untrusted third-party scripts on that origin.

On iPhone in Safari, open the approved address, then Share → Add to Home Screen (open as web app). Open the home-screen icon while connected and wait for **Offline app ready**. Use the file picker to open the approved encrypted file saved locally on the device. The viewer does not need a live connection to HireFlow, its H: drive or any future S: drive. Do not use public file-sharing or personal cloud backups for restricted data; department controls determine authorized transfer/storage. The current build is not hosted, provisioned or physically tested on an iPhone. Playwright WebKit is a browser-engine regression test, not an iOS device certification.

## Security and limits

- Snapshot format 1: AES-256-GCM authenticated encryption with unique random salts/nonces, passphrase-derived PBKDF2-SHA256 key (600,000 iterations), strict schema and size limits. Wrong passphrases and corrupted ciphertext are rejected. This is not a digital signature; anyone who knows the passphrase can create a new snapshot.
- File contains an allowlisted projection only: active cycles, requisition and position labels, approved name or numbered label, disposition, workflow stage titles/colors and task states. No archived cycles, contacts, scores, photos, freeform applicant notes, DQ reasons, account credentials, audit history, backups or unpublished drafts. Custom stage/task/requisition labels are included as entered; do not put sensitive content in those labels.
- Local decryption in memory only; the app does not store imported records or passwords in browser storage or send them over a network. The service worker caches program assets only. Lock clears the visible data and the application's plaintext references; it also locks on backgrounding or after five minutes without activity. Browser-managed memory, OS screenshots, backups, and original encrypted files remain subject to device policy. Full restart requires selecting the file again.
- The phase/status display is a snapshot rather than live data. Data older than 24 hours is flagged; a newly exported file is needed to update it. No write-back or permissions to amend records exist.
- Strong unique passphrases, separate approved passphrase transfer, device lock/MDM, and IT approval are required before real personnel data is used. Offline copies cannot be remotely revoked by this viewer.

## Development and tests

`npm test` exercises the allowlist, encryption, tamper rejection and schema. Generate a synthetic sample with `node tests/make-demo.cjs demo.hfsnapshot`. Browser tests: install Playwright, then run `npx playwright install chromium webkit` and `node tests/viewer-smoke.cjs demo.hfsnapshot`. The HireFlow Desktop build also tests this same Viewer source against a real synthetic export from the packaged executable.

The snapshot module must remain byte-identical to HireFlow Desktop's `src/snapshot.js` for format 1. Keep the two repositories' common module and integration test mirror synchronized deliberately. No operational data belongs in either repository.
