# EcoValyze web

React app for admins and recyclers. Frontend only, with sample data. Every page of both roles is built. Nothing is connected to a real server, bank or email service yet.

## Run

```
npm install
npm run dev
```

Then open http://localhost:5173.

Two pages exist only in development:

- `/dev/data`: for the admin pages, add a submission that needs review, let an agent start or verify a device or find a different model, let another admin act first, change a customer's bank account, set the material rates, make a transfer overdue and clear everything that needs attention. Also reset the demo data and open the links of reset emails and invitations, because no email is sent. For the warehouse: choose a lot without a seal, fill it to 49 or 50 devices, and move it to day 29 or 30. For auctions: start the three sample auctions, start a scheduled one now, jump to the next price drop, let another company win, or close one. For payments: hold or send the card provider's confirmation, and make a payment overdue. Stopping an auction, verifying a transfer, extending, cancelling and releasing are on the admin pages now. For a company: expire or renew its environmental approval. Suspending accounts and deciding about companies are on the admin pages now
- `/dev/components`: every component in every state

## Sample accounts

Every password is `Lahore2026`.

- **Admin:** Hina Tariq, `hina.tariq@ecovalyze.example`
- **Second admin:** Asad Mehdi, `asad.mehdi@ecovalyze.example`
- **Approved recycler:** Kamran Sheikh, `kamran.sheikh@chenabmetal.example`
- **Second approved recycler:** Shazia Latif, `shazia.latif@indusrecovery.example`
- **Pending recycler:** Nadia Rehman, `nadia.rehman@sutlejalloys.example`
- **Rejected recycler:** Faisal Ghani, `faisal.ghani@ravitraders.example`
- **Suspended agent:** Naveed Akhtar, `naveed.akhtar@ecovalyze.example`
- **Agent, mobile app only:** Bilal Ahmed, `bilal.ahmed@ecovalyze.example`
- **Agent, mobile app only:** Adeel Raza, `adeel.raza@ecovalyze.example`
- **Invited agent:** Sadia Akram, `sadia.akram@ecovalyze.example`
- **Consumer, mobile app only:** Ayesha Khan, `ayesha.khan@example.com`

To try errors: `offline@example.com` has no connection, and a file named `fail.pdf` does not upload.

## Check

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`, which also fails if a development page is in the production build

## Good to know

- **Demo data** is in IndexedDB, so all tabs share it and a refresh keeps it. Local storage was not safe enough: a change reaches another tab a moment late, so two companies could both win a lot. Passwords are saved only as salted hashes, and files only as name, type and size.
- **Session:** the token is in session storage, so each tab has its own log in. Only `auth/tokenStore.ts` knows this. The backend will use secure cookies instead.
- **Who may buy:** every mock function that accepts a price must check `getBuyerBlock` in `api/mock/access.ts`.
- **Accepting a price:** the mock uses a browser lock and one IndexedDB transaction, so only one company can win. The backend needs one atomic database update, such as `findOneAndUpdate` that only matches an auction without a sale.
- **Server clock:** `api/mock/clock.ts` reads the computer's clock once and then counts by itself. All open tabs share it. After a refresh of the only tab it reads the computer's clock again, which a real server would not do.
- **Minimum price:** it is in the mock database, but never in an answer of `api/auctions.ts`. A test checks that.
- **Payments:** the state of an invoice is never saved. It follows from its payments, its deadline and the server's time, in `api/mock/payments.ts`. Every attempt has its own ID, so sending it again after a lost answer changes nothing. The backend needs the same: one atomic update per invoice, and a unique index on the transfer reference.
- **Card payment:** `/sample-provider` stands in for the page of a real provider. It has no card fields. What the browser brings back proves nothing: only the confirmation from the provider to the server makes an invoice paid.
- **Printable pages:** downloads are pages to print or save as a PDF, marked "Sample" while the mock is in use. Their links use `rel="opener"`, because a new tab only gets the session that way.
- **Files:** only the name, type and size are kept, so a sent receipt or disposal document cannot be opened again.
- **Messages:** the notification settings are saved, but the mock sends no email or SMS.
- **Admin APIs:** every one goes through `readAsAdmin` or `changeAsAdmin` in `api/mock/admin.ts`, which check the session and save who did it and when.
- **Two admins at once:** every submission has a version. An action sends the version it saw, and is refused when that changed. The backend needs one atomic update that only matches that version, and a unique index on the payout reference.
- **Prices:** `api/mock/rates.ts` makes an offer from the saved rates, which start as those of the mobile app. The page never sends a price, only the one it showed, to compare.
- **AI accuracy:** each review keeps what the AI suggested beside what the admin confirmed.
- **IBAN:** only the answer of `showIban` has it, and every view or copy is saved first. Never put it in a list, an address or a log message. All sample IBANs start with `PK00 TEST` and cannot exist.
- **Admin actions and the mobile app:** both apps have their own sample data until there is a backend, so an offer sent here does not appear in the mobile app.
- **Accounts:** `api/users.ts` never answers with an IBAN or anything about a password. Suspending ends every session in the same change. An admin cannot suspend themselves, the last active admin, or an agent with an open pickup on any day. The backend needs unique indexes on the email and the phone, and a counter for the IDs.
- **Invitations:** a new agent is invited until they set a password. The link works once, for 7 days, and sending it again ends the one before. No email is sent, so the link is on `/dev/data`.
- **Companies:** the three documents of a new company are decided together. The admin copies the last day from the environmental approval. A newer document of an approved company is decided by itself, and until then the old one and its details count.
- **Document viewer:** it shows a sample paper made from what the company wrote, because no file is kept.
- **Heatmap:** counts submissions by pickup area, each reference once. The older sample devices have a sample area. An area with fewer than 5 devices is only named in the answer, without a number or a total. Someone could still work out a hidden number by comparing filters, which is accepted because admins can open every submission. The map is simplified and not to scale.
- **Rates:** saved in the database and changed on the Rates page. `utils/rates.ts` makes the price for the page and for the mock server. Material rates older than 7 days stop new offers, so after a week of not opening the demo, publish the rates again or reset the demo data. The pickup notice and the deductions for a bent frame, battery, charging port and speakers are saved, but only the mobile app will use them.
- **Warehouse rules:** they are all in `api/mock/warehouse.ts`, and the numbers in `api/mock/settings.ts`: 50 devices, 30 days, a 3% weight difference and the weight limits of each kind of device. The state of a lot is never saved. It follows from its devices, days, seal and auction.
- **Receiving a device:** the checks, the tag, the lot and the history are one change. The backend needs one transaction, a counter for the tags, and unique indexes on the tag, the reference and the request ID.
- **Days of a lot:** full days since it opened, counted from midnight in Pakistan. Day 30 is ready. A ready lot takes no more devices.
- **Custody history:** only `addCustody` writes it, and nothing edits or deletes an entry. A correction is a new entry.
- **Seals:** a seal number can be used once, also after that seal was opened. The backend needs a unique index on it.
- **Lots and recyclers:** auctions use the same lots and devices. `getAuctionedLot` is the only way from a lot to a recycler, and it leaves out customers, what they were paid, and the warehouse staff.
- **Sample auctions:** nothing starts by itself. When no auction is live, press "Start the three sample auctions" on `/dev/data`, or create one.
- **Auctions:** each has its own ID, such as `AUC-0012-2` for the second auction of LOT-0012. The price of the form, the monitor, the recycler and the mock server all come from `utils/auctionPlan.ts`. The backend needs one active auction per lot (a unique index), and stopping and accepting must be one atomic update of the same record.
- **Bank transfers:** an admin adds what the bank statement says. The transaction number is unique, one transfer pays one invoice, and the amount must be exact. Money that belongs to no invoice can be marked as "Needs a refund". The app only records it, and never says that money was returned.
- **Releasing a lot:** only after the payment is verified, once, and with an intact seal. The signature is saved as the line that was drawn, and printed on the handover record.
- **Shared with mobile:** `utils/formatPkr`, `utils/pakistanTime`, `types/result`, `types/pickup`, `types/submission`, `utils/validation`, `utils/formatPhone` and `hooks/useRequest` must stay the same as in `mobile/`. A test compares them, so it needs the `mobile/` folder.
- **Lists:** pass `useListParams` options that are made once, outside the component. It keeps the search, tab, filters, sort, page and open record in the address. Functions in `src/api` do the searching and paging. `DataTable` only shows the result.
- **Status colours** are all in `utils/statusTones.ts`. `StatusLabel` always shows the text.
- **Side panel:** from 1360px it sits beside the table and Tab can leave it. Below that it covers the table and keeps the focus. It comes before the table in the HTML, so Tab goes from the panel to the table.
- **Install scripts:** npm may say that scripts of `@swc/core` and `@parcel/watcher` were blocked. Everything works without them.
