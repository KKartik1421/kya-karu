# Bunty browser extension (not published)

Bunty's reminders anywhere in Chrome or Edge, even when no KYA KARU tab is open. Three only ([ADR 0052](../../docs/decisions/0052-bunty-extension-three-reminders.md)):

1. **Morning** (you pick the time in the popup): today's must-go classes with their times.
2. **Evening:** mark today's classes on KYA KARU.
3. **Two days before a trip:** book your tickets now.

Clicking a reminder opens the details on KYA KARU. Design: [ADR 0051](../../docs/decisions/0051-bunty-browser-extension.md).

**Light by design.** No page of its own runs in the background. The worker holds a list of up to 40 reminders (7 days ahead) and Chrome wakes it only at each reminder's time, then unloads it. It reads nothing but the KYA KARU page that hands it the list, makes no network calls, and keeps everything on this device.

## Try it (developer mode)

1. Open `chrome://extensions` (or `edge://extensions`), switch on **Developer mode**.
2. **Load unpacked**. In the folder window, paste `F:\KYA KARU\extensions\bunty` into the address bar at the top, press Enter, then **Select Folder**.
3. Open KYA KARU (`http://localhost:3000`) once. The app sees Bunty and hands him your reminders; it does this again every time your data changes.
4. Click the Bunty icon in the toolbar (pin it from the 🧩 puzzle menu): pick your morning time, see what's coming up, Quiet 1 hour / Quiet today, a test reminder.

Windows shows the reminders in the notification corner; turn on notifications for Chrome in Windows settings if nothing appears.

## Before publishing (Phase 1 launch)

- Add the real site address to `content_scripts.matches` in `manifest.json` (and remove the localhost ones from the store build).
- Store listing, privacy note (no data leaves the device), proper icon sizes (16, 32, 48, 128).
