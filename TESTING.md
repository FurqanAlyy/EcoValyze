# Verification

Automated checks cover form validation, local service behavior and mocked camera/gallery permission and selection flows. Native UI rendering and navigation require the physical-device checks below; the native UI test packages could not be installed because network access was unavailable. Native Android and iOS production exports check Metro resolution and compilation. Mocks cannot establish hardware camera behavior or replace a visual/device accessibility review.

## Physical-device acceptance checklist

Run `npm run dev` and open in a compatible SDK 54 Expo Go client or development build.

1. Submit invalid login/registration fields; check inline feedback, password toggle and keyboard scrolling. Register, edit name/email/phone, sign out and sign back in with the changed email. Restart app and confirm clearly documented session reset.
2. Check Android back and iOS swipe-back. Signed-out users must only see login, registration and recovery. Switch through all five tabs.
3. Select each category, complete required details, and verify storage validation.
4. Deny camera permission; retry or choose gallery. Permanently deny and use Open settings. Test iOS limited photo access. Cancel either picker without losing previous images.
5. Capture a photo, select multiple images, remove photos, add up to five, and try an image larger than 15 MB. Check front/back previews. Submit cannot proceed without a photo.
6. Review and edit details/photos; submit once and check the demo success badge, matching device details, PKR breakdown and repairability choices.
7. Decline the offer, check Declined filter, then revisit and accept. Check address validation, select a future date/window and confirm. Verify tracking, Activity and notification updates.
8. Check a completed sample device's payment and transaction reference. Mark notifications read/unread, filter and mark all read.
9. Send assistant messages, use suggested questions, and check keyboard visibility with long text. Confirm predefined replies and demo labels.
10. Toggle impact periods, edit profile, change local tip preference and sign out. Register another account and ensure prior private submissions are absent.
11. Check small Android screens (360 dp), larger phones and an iPad; enable larger system text and TalkBack/VoiceOver. Confirm scrolling, safe insets, contrast and touch targets. Test offline after the bundle is loaded.

No real pickup, payment, recovery email or AI inference should occur.

## Results in this workspace

- `npm test` passed; direct execution of the test file reports **13 passing functional tests**.
- `npm run build` successfully exported Android and iOS Hermes bundles.
- `npx expo install --check` passed against Expo's local SDK dependency map (offline).
- `npm run dev -- --offline --port 8081` started Metro successfully.
- Physical camera capture, simulator rendering, native navigation gestures and responsive visual review remain unverified here because no device or emulator is available.
