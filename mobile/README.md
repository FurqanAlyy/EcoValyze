# EcoValyze mobile app

Expo SDK 58, TypeScript and Expo Router. Runs in Expo Go.

```
npm install
npx expo start
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npx expo-doctor`.

## Mock accounts (mock only)

The app has no backend yet. These details exist only in `src/api/mock/accounts.ts` and are not real
accounts. Never use them, or passwords like them, on a real server.

| Email | Password | What it does |
|---|---|---|
| `consumer@example.com` | `Consumer1` | Consumer with a revised offer to approve and six past submissions |
| `empty@example.com` | `Consumer1` | Consumer with no submissions. Best for trying a new device |
| `past@example.com` | `Consumer1` | Consumer with a past submission only |
| `several@example.com` | `Consumer1` | Three active submissions. An older offer, made after a manual review, needs an answer, so it is shown first |
| `newest@example.com` | `Consumer1` | Two active submissions. The older offer has expired, so the newest is shown |
| `statuses@example.com` | `Consumer1` | Ten submissions, one for each version of Submission details: under review, pickup without and with an agent, agent has started, revised offer approved, device verified, paid, declined, revised offer declined and cancelled |
| `homeerror@example.com` | `Consumer1` | The first load of Home fails, then **Try again** works. Reload the app to repeat it |
| `agent@example.com` | `Agent1234` | Agent Bilal Ahmed with six pickups today, as in the design |
| `agent2@example.com` | `Agent1234` | Agent Kamran Ali with the visits that have already started, from the consumer and statuses accounts |
| `nadia@example.com` | `Consumer1` | The customer of Bilal's third pickup, which can be verified from start to finish. Use it to see that both roles share one submission |
| `unverified@example.com` | `Unverified1` | Goes to Verify email |

| Special email | Where | What it does |
|---|---|---|
| `offline@example.com` | Log in, Register, Reset password | Returns a connection error. Any valid password works |
| `expired@example.com` | Reset password | **Open email app** shows an expired link |

| Code on Verify email | Result |
|---|---|
| `123456` | Correct |
| `000000` | Expired |
| Any other 6 digits | Wrong |

- New accounts, verified emails and changed passwords are kept in memory, so they are lost when the
  app reloads.
- A newly registered user has no submissions.
- Submissions, prices, assessments and photos are sample data from the designs, not real results.
  They are in `src/api/mock/submissions.ts`.
- No emails are sent. **Open email app** opens Set a new password directly. This shortcut lives in
  `src/utils/openEmailApp.ts` and must be removed when the backend is connected.
- A reset for an email with no account also shows an expired link, because no link would be sent.

## Component screen (development only)

Log in, open **Profile** and tap **Component screen**, or open `/dev/components`.

## Test options (development only)

Open **Profile** and tap **Test options** to choose what the mock server does next. Each choice is
used once, then goes back to the first one. The screen is not part of a production build.

**Next upload** applies the next time you tap **Assess device**, for a new device or retaken photos.

| Option | What it does |
|---|---|
| Works | Saves the photos |
| Blurry sides | Returns a blur error for the sides photo. The app does not check for blur itself |
| Fails | Returns a connection error. Nothing is saved |
| Reply is lost | Saves the photos but returns a connection error. **Try again** must not create a second submission |

**Next assessment** applies to the next check that starts. No AI runs in this build: every model,
confidence and damage result is sample data, whatever the photos show.

| Option | What it does |
|---|---|
| Identified | Sample model with 91% confidence and sample damage, after 8 seconds |
| No damage | The same model with no visible damage |
| Not identified | No model. Choose one, retake the photos or ask for a manual review |
| Timeout | Takes 40 seconds, so the app shows the timeout at 30. **Try again** continues the same check |
| Failed | The check fails after 8 seconds. **Try again** starts a new one for the same submission |
| No connection | Three progress requests in a row fail, so the app shows the connection error. **Try again** then works |

**Next review** stands in for the admin. It applies to the newest device that is under review without
an offer or an open photo request, the next time Home, My submissions or the details load.
`statuses@example.com` has one, and so does a customer after a visit with a different model.

| Option | What it does |
|---|---|
| Keeps waiting | Nothing changes |
| Asks for new photos | The status stays Under review, with a sample reason and **Retake photos** |
| Cannot make an offer | The status becomes Declined, with a sample reason |
| Sends an offer | The offer is ready to accept. After a different model, it is for another sample model |

**Next offer** applies the next time an offer is opened, accepted, declined or renewed.

| Option | What it does |
|---|---|
| Open | An offer that is valid for 48 hours from the first time it is opened |
| Expired | The offer has already expired when it opens |
| Expires on accept | The offer looks open, but has expired when you tap **Accept offer** |
| Missing rates | No price can be made, so the device goes to manual review |
| Offer offline | Returns a connection error |

**Next pickup** applies on the Schedule pickup screen.

| Option | What it does |
|---|---|
| Free | Every listed time can be booked |
| Full time window | The chosen time fills up when you tap **Confirm pickup** |
| No bank account | Removes the saved account the next time the screen opens |
| Pickup offline | The next **Save account** or **Confirm pickup** returns a connection error |

**Next update** applies to the next change or cancellation of a pickup, answer to a revised offer, or
opened notification.

| Option | What it does |
|---|---|
| Normal | Everything works |
| Agent has started | The agent starts just before you change or cancel a pickup, so it is refused |
| Wrong revised price | The next revised offer does not add up, so it cannot be answered |
| Update offline | Returns a connection error |

**Next answer** applies to the next question to the assistant.

| Option | What it does |
|---|---|
| Quick answer | Answers after a short wait |
| Slow answer | Answers after about 5 seconds, to see the waiting state |
| Assistant offline | Returns a connection error. **Try again** then works |

**Next profile change** applies to the next change of details, an address, a notification setting or
the bank account.

| Option | What it does |
|---|---|
| Saves | Everything works |
| Profile offline | Returns a connection error |

**Next agent load** applies to the next time an agent opens Pickups or Route.

| Option | What it does |
|---|---|
| Agent online | Everything works |
| Map fails | Route gets locations that cannot be drawn, so it shows a list. Used by Route only |
| No pickups | An empty day, once |
| All collected | Every pickup looks collected, once |
| Agent offline | The next agent request, except the profile, returns a connection error |

**Customer reply** stands in for the customer. It applies the next time the agent's waiting screen
checks for a reply, which is every 5 seconds or with **Check for a reply**.

| Option | What it does |
|---|---|
| Does not answer | The agent keeps waiting |
| Approves | The agent can confirm the handover at the revised price |
| Declines | The agent returns the device and closes the pickup |

**Wait before leaving** applies to the agent who waits for a reply, at the next check.

| Option | What it does |
|---|---|
| 15 minutes | "Leave without a reply" appears 15 minutes after the revised offer was sent |
| Skip the wait | It appears within 5 seconds |

## Verifying a device

- The checks, the actual conditions and every price come from `src/api/verification.ts`. The app sends
  answers, never a price. The sample amounts in `src/api/mock/checks.ts` are those of the admin design
  "Condition deductions". Phones and tablets have 8 checks, laptops 9 with the keyboard.
- "Better than declared" and "Cannot be checked without power" are saved but do not change the price.
- The answers, photos and texts are kept in the app's own storage in `src/agent/visitDraft.ts`. They
  are deleted when the visit ends, when a revised offer is sent and when the agent logs out. What the
  mock server knows is still lost when the app reloads, so start the visit again to see them.
- The agent's notes are kept apart from the submission in `src/api/mock/visitRecords.ts`, because the
  customer must not receive them. The admin app will show them.
- Mock photos are copied to the cache in place of an upload, so the customer can still see them after
  the agent logs out.
- After a different model the offer and pickup are cancelled and the device is under review. A new
  offer needs a new pickup, which has no agent until the admin app exists.
- An agent who leaves without a reply closes the visit. The customer can answer the revised offer for
  48 hours and then books a new pickup at that price. Without an answer it closes as expired.
- "Customer not available" appears on Pickup details when the time window has begun, by the clock in
  Pakistan, and until verification starts. The accepted offer stays and the customer books again.

## Agent pickups and route

- The six pickups are always for today in Pakistan. They belong to sample customers in
  `src/api/mock/visits.ts`, whose emails are `farah`, `ali`, `nadia`, `omar`, `bushra` and `hassan`
  at `example.com`. Some photos show another model of the same kind of device.
- **All distances and times are estimates.** They are straight lines between approximate points,
  multiplied by 1.3, at 16 km/h. The start of the day is made up. See `src/api/mock/locations.ts`.
- The map is drawn by the app, without streets, so it needs no API key and works offline.
  `src/components/RouteMap.tsx` can be replaced by a map library later. Never put its key in the
  repository.
- An address without a number has no location. The agent enters it after calling the customer.
- No agent is assigned to a pickup that a customer books or moves, so it is on no agent's list.
- Kamran also has the Galaxy A12 of `consumer@example.com`, which waits for the customer's answer.

## Notes

- Every sample date is worked out from today in Pakistan, in `src/api/mock`. The demo works on any
  day, also on Sundays and just after midnight. If the app stays open past midnight, the samples
  move to the new day, but what you changed keeps its date.
- Customers cannot book a pickup on a Sunday, but the sample pickups for today are there on a Sunday
  too, so that the agent's screens are never empty.
- Only `src/hooks/useKeyboardSpace.ts` makes room for the keyboard, and only
  `src/components/FieldScroll.tsx` scrolls to the active field. A new screen with an input uses
  `FormScreen`, `TabScreen` or `BottomSheet`. Never add a `KeyboardAvoidingView`, because two of them
  make room twice.
- To answer the revised offer again, reload the app. Nothing is saved on the phone.
- No agent is assigned to a pickup that you schedule or move. That will happen in the admin app.
- **Call agent** and **Call support** open the dialler with made-up numbers. Do not make the calls.
  Put the real support number in `supportPhone` in `src/api/mock/settings.ts`.
- No AI runs in the assistant. Its known questions are in `src/api/mock/assistant.ts`. Prices and
  dates in the answers come from the saved submission.
- Impact is calculated from paid devices only. The factors and device weights in
  `src/api/mock/impact.ts` are sample values, chosen to give the figures in the design. They are not
  from a published source and must be replaced before real use.
- Replacing a saved bank account needs the password of the account you logged in with.
- Sample offers with the first model and two kinds of damage: phone PKR 1,250, tablet PKR 2,300 and
  laptop PKR 9,400. Other models and less damage give other prices. None are real prices.
- The mock rules are in `src/api/mock/settings.ts`: offers last 48 hours, material rates are out of
  date after 7 days, an agent waits 15 minutes for a reply, a revised offer then stays open for 48
  hours, and pickups need 3 hours of notice. There are no pickups on Sundays.
- Sample customers have two saved addresses, Home and Office, and a Meezan Bank account ending 3316. A newly registered
  user has only the phone number from registration.
- Test-only IBAN: `PK65 TEST 0000 0000 0000 0000`. It passes the check, but `TEST` is a made-up bank
  code. Do not type a real IBAN into this build.
- The lists of laptop and tablet models are short examples. The phones are from the design.
- A manual review stays **Under review**, because nobody answers it in the mock.
- New submissions are kept in memory. They survive when the app is in the background, but are lost
  when it is closed or reloaded.
