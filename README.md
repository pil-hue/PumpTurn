# PumpTurn

## Start here

Open PumpTurn.html in a current desktop browser to use the standalone demo with no installation. All illustrations and fonts are included. The offline demo starts with sample data and uses local browser storage where available. Keep the same filename and browser to retain changes. The demo has no connection to the hosted database. Speech playback depends on the device and installed voices. SMS and voice calls are simulations.

The project also includes a local server, a Worker backend and automated tests. Running the build generates both downloadable versions under dist/downloads. The hosted project identity and private data are excluded.

A private, owner-operated hackathon demonstration of shared irrigation scheduling. The owner can play every farmer and the pump administrator. Use fictional data. PumpTurn does not authenticate villagers or transmit phone messages.

## Run and check

Use Node.js 24 or newer. Run `npm ci`, then `npm run build` and `npm test`. Run `npm run dev` for the local version on loopback port 4173. The local server uses SQLite and a development-only identity. The production build is an ES module Worker with a D1 binding called DB. The schema lives in `drizzle/`. The hosted site checks the authenticated Sites identity.

## Demonstration

- The first account is F001, who has received 10 h 30 min of 12 elapsed hours. Yesterday's 90-minute verified loss is still owed.
- Report a new interruption today from 08:30 to 10:00 with a witness. At the demo clock's 10:30 position both times have elapsed. Under Admin, open Outages, inspect the split of 30 and 60 minutes and record the verification reason. Two reports of the same event count once.
- Under Admin, generate the next week's schedule. Inspect the make-up time before publishing it. Open Water history to see the pending slot. Advance the demo clock past that slot to see repayment. Advancing is permanent for that village.
- For a clean schedule, choose Create group under Admin. This starts a separate village with the selected farmer as its first member. Register other farmers, set the pump policy and enter requests. The Admin view switches villages.
- The profile menu switches farmers, opens SMS and voice call simulations, and changes profile preferences. The globe changes the current display language. Device speech voices vary.
- The village board has an ID-only read endpoint. It shares the private site boundary. Print and PDF use the selected week.

## Rules

Village time is in whole IST minutes. Weeks begin Monday. A request can roll forward from the requested day. Empty pump intervals are filled in chronological order. First, verified unused entitlements from previous weeks compete for the weekly make-up cap in descending balance order. The cap and current reservations apply before new turns are added. Remaining time is distributed per day by area of distinct requested fields or equally per requesting farmer. Requests are capped at what was asked for, with remaining minutes redistributed. The planner leaves all existing reservations intact.

The ledger subtracts the union of verified outage overlaps from elapsed minutes. Returned time is counted as used make-up minutes only. A second outage during a make-up slot leaves the unserved minutes outstanding. Voluntary release and absence earn no new compensation. The fairness score is the percentage of elapsed regular allocations received after repayments. It has no effect on allocation.

## Boundaries

Each successful action appends an immutable revision through the API. Concurrent writes to the same revision cannot both succeed. Every village is isolated by owner and group. The demo retains full snapshots, suitable for small datasets. A field deployment still needs per-member authorization, phone verification, normalized storage for larger datasets, a real scheduler clock, telecom delivery integrations, and independent verification of pump status and attendance. Simulated usage assumes elapsed, non-interrupted turn time was used. An administrator enters weather warnings and power events manually.
