# EcoValyze web

React app for admins and recyclers. Frontend only, with sample data. So far it has log in, password reset, company registration, verification status, and the whole recycler side: auctions, invoices and payment, purchases and the company profile. The admin pages are placeholders.

## Run

```
npm install
npm run dev
```

Then open http://localhost:5173.

Two pages exist only in development:

- `/dev/data`: reset the demo data, approve or reject a company, suspend an account and open reset links, because no email is sent. For live auctions: restart them, jump to the next price drop, let another company win, stop or close one. For payments: verify or refuse a transfer, hold or send the card provider's confirmation, make a payment overdue, extend the deadline, cancel a sale and release a lot. For a company: expire its environmental approval, and approve or refuse a replaced document
- `/dev/components`: every component in every state

## Sample accounts

Every password is `Lahore2026`.

- **Admin:** Hina Tariq, `hina.tariq@ecovalyze.example`
- **Approved recycler:** Kamran Sheikh, `kamran.sheikh@chenabmetal.example`
- **Second approved recycler:** Shazia Latif, `shazia.latif@indusrecovery.example`
- **Pending recycler:** Nadia Rehman, `nadia.rehman@sutlejalloys.example`
- **Rejected recycler:** Faisal Ghani, `faisal.ghani@ravitraders.example`
- **Suspended agent:** Naveed Akhtar, `naveed.akhtar@ecovalyze.example`
- **Agent, mobile app only:** Bilal Ahmed, `bilal.ahmed@ecovalyze.example`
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
- **Live auctions:** when none is left, the mock opens new ones with new lot numbers. A sold lot is never sold again.
- **Shared with mobile:** `utils/formatPkr`, `utils/pakistanTime`, `types/result`, `types/pickup`, `types/submission`, `utils/validation`, `utils/formatPhone` and `hooks/useRequest` must stay the same as in `mobile/`. A test compares them, so it needs the `mobile/` folder.
- **Lists:** pass `useListParams` options that are made once, outside the component. It keeps the search, tab, filters, sort, page and open record in the address. Functions in `src/api` do the searching and paging. `DataTable` only shows the result.
- **Status colours** are all in `utils/statusTones.ts`. `StatusLabel` always shows the text.
- **Side panel:** from 1360px it sits beside the table and Tab can leave it. Below that it covers the table and keeps the focus. It comes before the table in the HTML, so Tab goes from the panel to the table.
- **Install scripts:** npm may say that scripts of `@swc/core` and `@parcel/watcher` were blocked. Everything works without them.
