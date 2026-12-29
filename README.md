# RoadResQ — Vehicle Emergency Assistance App

Real-time roadside emergency dispatch platform connecting stranded **two-wheeler** and **four-wheeler** riders with nearby **petrol stations** and **vehicle mechanics**, powered by **React + Vite + Leaflet (OpenStreetMap) + Node/Express + SQLite (`sql.js`) + Socket.IO**.

## Key Features

- **Fuel Assistance:** Emergency petrol & diesel requests (diesel restricted to 4-wheelers), quantity selector, live per-litre fare estimate, and dispatch to matching nearby petrol stations.
- **Vehicle Repair Assistance:** Tyre puncture, battery/jump start, engine trouble, chain/clutch, flatbed/towing, and brakes/electrical assistance for bikes, scooters, and cars.
- **Rapido/Zepto-Style Request & Accept:** Atomic first-provider-wins acceptance over Socket.IO, live candidate status (`Ringing` / `Declined` / `Accepted`), 4-digit handshake OTP verification, live curved-route GPS tracking simulation, and post-rescue star ratings persisted to SQLite.
- **Separate Customer & Provider Portals + Dedicated Logins:**
  - **`/` (Landing Page):** Choose between the Customer Portal and Service Provider Portal (or open them in separate browser tabs — sessions are stored independently).
  - **`/customer/login` → `/customer` (Customer Portal):** Mobile OTP sign-in (demo rider `+91 98451 60234` comes with 2 saved vehicles), interactive Leaflet map (click map, drag pin, or **Use My GPS** with live OpenStreetMap Overpass lookup), vehicle/service picker with saved garage chips, radar broadcast tracker, live ETA & distance, promo codes, mock UPI/Card/Cash checkout & digital receipt, rating review, and history log.
  - **`/provider/login` → `/provider` (Provider Partner Portal):** Separate partner OTP sign-in (e.g., `+91 98450 11201` for IndianOil, `+91 98450 22301` for Apex Garage) **plus new partner registration** for petrol stations and mechanics. Locked to the signed-in partner's account with duty toggle, incoming requests queue, live GPS dispatch, OTP verification, `PAID · UPI` / `COLLECT CASH` badges, and earnings tracking.
- **Mock UPI / Card / Cash Checkout & Promos:** Apply `RESQ50` (₹50 off ₹200+), `FIRST100` (₹100 off ₹400+), or `SAFE10` (10% off), pay via simulated UPI/Card/Cash, and view or print the generated digital receipt.

## Quick Start

```bash
npm install
npm run dev
```

- Web UI (Vite): `http://localhost:5173`
- API + Socket.IO Server: `http://localhost:3001`

### Production Single-Port Run

```bash
npm run build
npm start
```

Serves the full-stack app (React UI + `/api/*` + `/socket.io`) at `http://localhost:3001`.

## Project Structure

- `server/index.js` — Express REST API, Socket.IO hub, and simulated GPS route engine
- `server/db.js` — SQLite schema & queries via `sql.js` (persisted to `server/data/roadresq.sqlite`)
- `server/dispatch.js` — Haversine distance, ETA calculation, provider matching & pricing logic
- `server/seed.js` — Seeded Bengaluru petrol stations, mechanics, presets & sample history
- `src/App.jsx` — Root state & Socket.IO real-time sync across Customer, Provider & Split Demo views
- `src/components/MapView.jsx` — Interactive Leaflet map with custom pins, pulses & animated route curves
- `src/components/CustomerView.jsx` — Emergency request builder, radar dispatch tracker & history
- `src/components/ProviderView.jsx` — Partner duty console, incoming dispatch queue & active job flow
