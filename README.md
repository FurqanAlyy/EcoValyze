# EcoValyze mobile

A consumer-facing, JavaScript React Native app built with Expo, React Navigation and native StyleSheet components. Android first, with iOS support. The workspace was empty; no previous project configuration was replaced.

## Run

```sh
npm install
npm run dev
```

Scan the QR code with a compatible Expo Go client (SDK 54), or use `npm run android` / `npm run ios` with a configured simulator or device. iOS simulators require macOS. Expo Go for the installed SDK or a development build is required. `npm run build` exports production JavaScript bundles for both platforms; it does not generate an APK or IPA.

Choose **Explore the demo**, or sign in with `ayesha@example.com` / `EcoValyze123`. Register to start with an empty personal history. Local accounts, profile edits, submissions and photos exist only in memory and reset on a full app restart. Logging out and back in during the same running session retains each account's submissions and notifications. This is intentionally not production authentication; use sample credentials only.

## Implemented screens

- Authentication: login, registration, password recovery preview.
- Five tabs: Home, Submit (category selection), Activity, Impact, Profile.
- Submission: device details, camera/gallery photos, review and local submission.
- Assessment: sample identification, condition, PKR breakdown, repairability and pathway selection.
- Collection: offer acceptance/decline, address/date/window selection, local confirmation.
- Tracking: history filters, device timeline, verification and payment status.
- Guidance: predefined chatbot, estimated/demo impact chart, read/unread notifications.
- Account: validated profile editing, local preferences, logout.

All 17 requested screens have actual content and interactions. Authenticated routes are unmounted when signed out. Smartphones are the initial supported flow; laptops and tablets are explicitly marked as previews.

## Structure

- `App.js`, `index.js`: Expo entry point, safe areas, context and navigation.
- `src/constants/theme.js`: colors, spacing and typography.
- `src/components/`: shared controls, fields, dialogs, cards, states and timeline.
- `src/navigation/`: auth stack, five tabs, secondary native stack.
- `src/screens/`: consumer screens grouped by feature.
- `src/context/AppContext.js`: session state and account-isolated local records.
- `src/data/mockData.js`: Pakistani sample users, devices, notifications and impact.
- `src/services/`: mock authentication and submission/assessment/chat boundaries.
- `src/utils/validation.js`: shared validation and formatting.
- `tests/`: automated functional checks.

## Real versus simulated

Actual frontend behavior includes form validation, session-only registration/login, password visibility, profile editing, protected navigation, camera/gallery permission requests, image preview/removal, local submission and state updates. Images are never uploaded.

AI confidence, damage, repairability, valuations, payments and environmental numbers are illustrative fixed data. Device identification repeats the user's entered device details. Pickup scheduling does not contact a courier. Password recovery sends no email. Chat responses are predefined rules. These limitations are labeled inside the relevant screens.

Replace the service layer with backend adapters later. Production authentication needs secure server-side credential handling and token storage. Production collection, assessment, payment and impact calculations must use validated service responses. No backend, database or remote AI is included here.

## Validation

```sh
npm test
npm run build
```

See `TESTING.md` for coverage and the physical-device checklist. No Android emulator or iOS simulator is installed in the implementation environment, so actual camera hardware and native layout checks must be completed on a device.
