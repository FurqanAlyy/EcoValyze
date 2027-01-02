# EcoValyze web

React app for admins and recyclers. Frontend only, with sample data. So far it has the foundation: theme, shared components and layout. The menu opens "Page not found" until the real pages are built.

## Run

```
npm install
npm run dev
```

Then open http://localhost:5173/dev/components. It shows every component in every state.

## Check

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`, which also fails if the development page is in the production build

## Good to know

- **Shared with mobile:** `utils/formatPkr`, `utils/pakistanTime`, `types/result`, `types/pickup` and `types/submission` must stay the same as in `mobile/`. A test compares them, so it needs the `mobile/` folder.
- **Lists:** `useListParams` keeps the search, tab, filters, sort, page and open record in the address. Functions in `src/api` do the searching and paging. `DataTable` only shows the result.
- **Status colours** are all in `utils/statusTones.ts`. `StatusLabel` always shows the text.
- **Side panel:** from 1360px it sits beside the table and Tab can leave it. Below that it covers the table and keeps the focus. It comes before the table in the HTML, so Tab goes from the panel to the table.
- **Install scripts:** npm may say that scripts of `@swc/core` and `@parcel/watcher` were blocked. Everything works without them.
