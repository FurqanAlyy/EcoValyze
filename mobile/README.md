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
| `consumer@example.com` | `Consumer1` | Logs in as a consumer |
| `agent@example.com` | `Agent1234` | Logs in as a collection agent |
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
- No emails are sent. **Open email app** opens Set a new password directly. This shortcut lives in
  `src/utils/openEmailApp.ts` and must be removed when the backend is connected.
- A reset for an email with no account also shows an expired link, because no link would be sent.

## Component screen (development only)

Log in and tap **Component screen**, or open `/dev/components`.
