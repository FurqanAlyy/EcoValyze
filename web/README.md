# EcoValyze web

React app for admins and recyclers. Frontend only, with sample data. So far it has log in, password reset, company registration and verification status. The other menu pages are placeholders.

## Run

```
npm install
npm run dev
```

Then open http://localhost:5173.

Two pages exist only in development:

- `/dev/data`: reset the demo data, approve or reject a company, suspend an account and open reset links, because no email is sent
- `/dev/components`: every component in every state

## Sample accounts

Every password is `Lahore2026`.

- **Admin:** Hina Tariq, `hina.tariq@ecovalyze.example`
- **Approved recycler:** Kamran Sheikh, `kamran.sheikh@chenabmetal.example`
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

- **Demo data** is in local storage, so all tabs share it and a refresh keeps it. Passwords are saved only as salted hashes, and files only as name, type and size.
- **Session:** the token is in session storage, so each tab has its own log in. Only `auth/tokenStore.ts` knows this. The backend will use secure cookies instead.
- **Who may buy:** every mock function that accepts a price, pays or collects must check `canBuy` in `api/mock/access.ts`.
- **Shared with mobile:** `utils/formatPkr`, `utils/pakistanTime`, `types/result`, `types/pickup`, `types/submission`, `utils/validation`, `utils/formatPhone` and `hooks/useRequest` must stay the same as in `mobile/`. A test compares them, so it needs the `mobile/` folder.
- **Lists:** `useListParams` keeps the search, tab, filters, sort, page and open record in the address. Functions in `src/api` do the searching and paging. `DataTable` only shows the result.
- **Status colours** are all in `utils/statusTones.ts`. `StatusLabel` always shows the text.
- **Side panel:** from 1360px it sits beside the table and Tab can leave it. Below that it covers the table and keeps the focus. It comes before the table in the HTML, so Tab goes from the panel to the table.
- **Install scripts:** npm may say that scripts of `@swc/core` and `@parcel/watcher` were blocked. Everything works without them.
