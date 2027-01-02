# EcoValyze

AI-driven e-waste valuation and recycling platform for Lahore, Pakistan. Final year project, group F26CS197.

Consumers photograph a device, get an AI assessment and a PKR offer, and book a pickup. An agent verifies the device, an admin pays by bank transfer, devices are grouped into lots, and verified recyclers buy lots by Dutch auction.

## Current stage
Frontend only, using mock data. Do not build the backend, database or AI model yet.

## Structure
- `mobile/` React Native (Expo, TypeScript, Expo Router). One app, two roles: consumer and collection agent.
- `web/` React (Vite, TypeScript, React Router). One app, two roles: admin and recycler.
- `design/mobile/EcoValyze mobile app-project/`, `design/web/EcoValyze web app-project/` Final designs. Read only, never edit.

Later: Node.js/Express and MongoDB backend, FastAPI with TensorFlow/Keras for AI.

## Using the designs
- Each `.dc.html` file is one screen or state. `canvas.json` lists them with titles.
- Before building a screen, read its design file, including the script at the bottom, which shows states and validation.
- Match text, spacing, sizes, colours and order exactly. Do not redesign or add elements.
- The files are a visual reference, not code to copy. Never use their `_runtime/` code, and never put HTML or a WebView in the mobile app.
- Designs are drawn at 390 x 844. Layouts must still work from 360px wide and with larger text.
- The space at the top of mobile designs is for the status bar. Use safe area insets, not fixed padding.
- If a design is missing or unclear, ask. Do not guess.

## Design tokens
Keep these in one theme file per app. Never hardcode them in screens.

| Token | Value |
|---|---|
| background | #FFFFFF |
| surface | #F4F5F6 |
| border | #E3E5E8 |
| text, primary button | #17191C |
| text secondary | #5C6269 |
| accent (copper) | #9A4F24 |
| success | #2F6B4F |
| warning | #8A6100 |
| error | #A8322A |

- Font: Hanken Grotesk 400, 500, 600
- Mobile type: price 40, title 26, section 17, body 16, caption 13
- Web type: price 40, title 26, section 17, body 15, caption 13
- Radius: 10 for buttons and inputs, 14 for photos and sheets
- Spacing: 8px grid, 20px mobile side margin, 32px web content margin
- Mobile primary button height 52, touch targets at least 44
- Web buttons and inputs 44 high, menu items and small buttons 36
- Web is designed for 1440px and must work from 1024px. From 1360px the side panel sits beside the table, below that it covers it.

If a design file differs from this table, follow the design file and tell me.

## Code rules
- TypeScript strict. No `any`.
- Reusable components in `src/components`. Check for an existing one before making another.
- Screens never import mock data directly. They call functions in `src/api`, which return promises. The mock versions will later be replaced by real HTTP calls without changing screens.
- Every screen that loads data handles loading, error and empty states.
- Money is a whole number of PKR. Format it in one shared function: `PKR 1,250`.
- Statuses are defined once as a type with their labels: Submitted, Under review, Offer accepted, Pickup scheduled, Device verified, Paid, Declined, Cancelled.
- Validate forms on the first submit and show errors below the field. After that, update the errors as the user corrects them. This overrides designs that validate while typing.
- Accessibility labels on icon-only buttons. Never use colour alone to show status.
- Ask before adding a dependency, and explain why it is needed.

## Product rules
- Consumers see only their own submissions.
- Pickup cannot be confirmed without a bank account.
- Agent handover is locked until all checks for that device type are answered and one photo is added. Nothing is pre-selected.
- A revised offer needs customer approval before the agent takes the device.
- For a different model the agent leaves the device with the customer and closes the visit. This replaces the wording "Waiting with the customer" in design/web ReviewDifferent.
- Recyclers never see an auction's minimum price, and only approved recyclers can accept a price.
- Never add card number fields. Card payment opens the provider's page.
- A lot cannot be released until its payment is verified.
- Mock AI results, prices and impact figures are sample data. Never present them as real.
- Role checks in the frontend are for navigation only. The server must enforce them later.

## Working process
- Build only what the prompt asks for, then stop.
- Before saying a task is done, run type check, lint and tests, and report the real results.
- Tests: Jest with React Native Testing Library (mobile) and React Testing Library (web).
- Work directly on `main`. Do not create branches.
- Make small commits that include the user story, such as `feat: US-05 add photo screen`.
- Commit only when type check, lint and tests pass, and only after I have approved the work. Do not push unless I ask.
- Never commit secrets or `.env` files.
