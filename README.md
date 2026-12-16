# Auto Repair

A bilingual fleet register for a vehicle repair and roadside assistance marketplace in Pakistan. This release covers vehicle management (F44) and English/Urdu layouts (F06) across three screens.

[Live demo](https://auto-repair-fleet-3175.onrender.com) · [Interactive prototype](https://www.figma.com/proto/cdwpoA0FWBfKqIFd1gdi9f/Auto-Repair?node-id=1-76) · [Product backlog](docs/backlog.csv)

![Fleet overview illustration](public/fleet.svg)

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm test
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). Rebuild after frontend changes. Express serves the Vite build and the JSON API from the same origin.

The default local database is PostgreSQL via PGlite in the ignored data directory. Set DATABASE_URL to use a dedicated PostgreSQL database instead. The server initializes the two tables in [schema.sql](schema.sql) automatically. Use a separate database for this demo.

## Try a full workflow

1. Select **Add vehicle**. Register a Honda Civic, year 2024, with the sample plate ABC-909.
2. Search for ABC909, open the record, change the model, save and refresh.
3. Try a second record with ABC 909. The API rejects the duplicate even when punctuation differs.
4. Open LEA421 and check why deletion is disabled. Delete ABC909 instead and confirm.
5. Switch to Urdu, filter the fleet and export the visible results.

The Figma walkthrough uses Add vehicle → Save vehicle → ABC909 → Delete → Confirm deletion. Its inputs illustrate the interaction. The running app accepts data.

## How the demo works

React and Tailwind render the list, registration form and management screen. Express normalizes vehicle plates and validates each change. PostgreSQL enforces uniqueness within a fleet and retains completed booking rows when a vehicle is deleted. An active booking blocks deletion in the SQL statement itself.

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/vehicles | 200, current vehicles with booking history |
| POST | /api/vehicles | 201, new ID |
| PUT | /api/vehicles/:id | 200, updated ID |
| DELETE | /api/vehicles/:id | 204, empty response |

A malformed vehicle returns 400. A duplicate plate or open booking returns 409. A different fleet's record returns 404. The tests use a fresh in-memory database.

## Demo boundaries

Each browser receives a seven-day HTTP-only cookie for a sample fleet. Use fictional data. Role authentication and real booking operations belong to the broader roadmap. The free Render service runs a temporary, loopback-only PostgreSQL instance. Its data resets after restart or redeployment. For a repeatable viva, keep a local copy ready.

## Team

Muhammad Ahmad and Minhas Ahmad · SE282 Software Requirement Engineering · Section W1
