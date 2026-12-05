# Food Waste Logistics Tracking and Redistribution System

**Course:** Software Engineering and Project Management (BCS501), BMSIT&M
**Team:** Anirudh M S, Aditya Raj, Bhanu Prakash, Aditya Narayan
**Stack:** HTML/CSS/JavaScript, Node.js + Express, SQLite, Trello

## Problem statement

Large quantities of edible surplus food are discarded by institutional canteens every day, while nearby distribution centres and shelters often lack timely information about that food. The result is avoidable food waste, missed meals for people in need, and no auditable record of where surplus food went. This project builds a web-based logistics and redistribution system that lets canteen staff report surplus food, estimates the number of meals it represents, matches the food to suitable distribution centres, and tracks the donation from request through pickup and completion.

## Objectives

1. Provide secure, role-based access for canteen staff, distribution centre staff, collection staff and administrators.
2. Capture surplus food details and estimate the number of meals using a configurable portion size.
3. Match surplus food to the nearest distribution centres that have enough available capacity.
4. Create donation requests and let centres accept or reject them, offering the next suitable centre after a rejection.
5. Track pickup status from pending through scheduling, collection and completion.
6. Give administrators a single view of users, centres, donations and redistribution records.
7. Deliver a mobile-responsive interface that works on desktop and smartphone browsers.

## Scope

### In scope

- Registration and login for all four roles.
- Surplus food submission with validation, meal estimation and storage.
- Distance- and capacity-based centre matching.
- Donation request creation, acceptance, rejection and re-matching.
- Pickup status updates.
- Administrative management of users, canteens and distribution centres.
- Donation history and redistribution records.
- Project documentation, diagrams, Trello tracking and test evidence.

### Out of scope

- Real payments, monetary donations or accounting.
- Email, SMS or push notifications. Requests appear on the centre dashboard and refresh by polling or manual refresh.
- Native mobile applications.
- Live vehicle GPS tracking or route optimisation.
- Multi-city or multi-tenant deployment.
- Production-grade session storage, backups, monitoring and horizontal scaling.

## Tech stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | HTML5, CSS3, vanilla JavaScript | Landing page, login/registration, role-based dashboard |
| Backend | Node.js, Express | REST API, authentication, validation, business logic |
| Database | SQLite (`better-sqlite3`) | Persistent storage for users, canteens, surplus food, centres and donations |
| Security | `bcryptjs`, `express-session` | Password hashing and session-based authentication |
| Project tracking | Trello | Task board and progress tracking |
| Diagramming | Graphviz, Draw.io | Design artefacts and editable diagram source |

## Repository structure

```
Food_waste_logistics/
├── frontend/                # Phase 1: HTML, CSS and JavaScript
├── backend/                 # Phase 2: server.js, routes/, controllers/
├── database/                # Phase 3: database.js, schema.sql
├── diagrams/                # Phase 0: diagrams and editable sources
├── documentation/           # Phase 0: requirements, data dictionary, API contract, tests
├── README.md                # Phase 0: this file
├── package.json             # Phase 0: project metadata and scripts
└── implementaion_plan.md    # Phased implementation plan
```

`frontend/`, `backend/` and `database/` are created in their respective phases. Phase 0 creates the folders, metadata, diagrams and documentation that those phases depend on.

## Getting started

### Prerequisites

- Node.js 20 or newer (`node --version`)
- npm 10 or newer (`npm --version`)
- SQLite is embedded through `better-sqlite3`; no separate database server is required.

### Install

```bash
npm install
```

### Run

```bash
npm start
```

The server will listen on `http://localhost:3000` by default. Set `PORT` to change it:

```bash
PORT=4000 npm start
```

### Development

```bash
npm run dev
```

### Phase status

| Phase | Scope | Status |
|-------|-------|--------|
| Phase 0 | Project foundation, diagrams, documentation, metadata | Complete |
| Phase 1 | Frontend pages and role-based dashboards | Implemented (pending integration test run) |
| Phase 2 | Express API, routes, controllers and validation | Implemented (pending integration test run) |
| Phase 3 | SQLite schema, persistence, integration testing and demo | Code complete (pending `npm install` & integration tests) |

Run `npm install` before `npm start` so Express, `better-sqlite3`, `bcryptjs`, and `express-session` are installed. On first start, `backend/server.js` automatically creates `database/food_waste.db`, applies `database/schema.sql`, and seeds the default admin, canteens, and centres.

## API overview

The full contract is in [`documentation/api-contract.md`](documentation/api-contract.md).

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Log in and create a session |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Return the current session user |
| POST | `/api/surplus` | Submit surplus food, estimate meals and create donation requests |
| GET | `/api/surplus` | List surplus food records |
| GET | `/api/canteens` | List canteens |
| POST/PUT | `/api/canteens`, `/api/canteens/:id` | Manage canteens (admin) |
| GET | `/api/centres` | List distribution centres |
| POST/PUT | `/api/centres`, `/api/centres/:id` | Add or update centres and capacity |
| GET | `/api/donations` | List donations, filterable by centre or status |
| PUT | `/api/donations/:id/respond` | Centre accepts or rejects a request |
| PUT | `/api/donations/:id/pickup` | Update pickup status |
| GET | `/api/admin/users` | List users (admin) |
| PUT/DELETE | `/api/admin/users/:id` | Update or deactivate a user (admin) |

## Data model decisions

The report left several gaps open. Phase 0 resolves them as follows; the full rationale is in [`documentation/decisions.md`](documentation/decisions.md).

- **Canteens:** a small `canteen` table is added. `surplus_food.canteen_id` references it, and canteen staff can be linked to a canteen through `users.canteen_id`.
- **Distance matching:** `canteen` and `distribution_centre` store `latitude` and `longitude`. Matching ranks centres by Haversine distance. If coordinates are missing, the system falls back to matching the text location and reports that the distance is unavailable.
- **Donation status:** `Pending`, `Accepted`, `Rejected`.
- **Pickup status:** `Pending`, `Scheduled`, `Collected`, `Completed`.
- **Roles:** `canteen_staff`, `centre`, `collection_staff`, `admin`.
- **Notifications:** no email or SMS. New requests appear on the centre dashboard, which refreshes by polling or manual refresh.
- **Portion size:** stored in `app_settings` as `portion_size_kg`, default `0.25` kg (250 g per meal), and editable by an administrator.
- **Capacity:** `distribution_centre.capacity` is the number of meals the centre can currently accept. It is reduced when a donation is accepted. Matching only considers centres whose capacity covers the estimated meals.

## Meal estimation

The estimate is deliberately conservative:

```
estimated_meals = floor(weight_kg / portion_size_kg)
```

For example, 10 kg of food with a 0.25 kg portion size gives `floor(10 / 0.25) = 40` meals. Rounding down avoids promising more meals than the food can support. The portion size is configurable through `app_settings.portion_size_kg` and can be overridden per submission when the canteen knows the food is more or less dense.

## Roles

| Role | Main responsibilities |
|------|-----------------------|
| `canteen_staff` | Register/log in, submit surplus food, view estimated meals and the status of their donations |
| `centre` | View incoming donation requests, accept or reject, keep available capacity up to date |
| `collection_staff` | View accepted donations and update pickup status |
| `admin` | Manage users, canteens and centres; view all donations and redistribution records |

## Database conventions

- All timestamps are stored in UTC and returned as ISO 8601 strings.
- Primary keys are integer surrogate keys.
- Foreign keys are enforced with `PRAGMA foreign_keys = ON`.
- All queries use parameter placeholders; SQL is never built by string concatenation.
- Email addresses are stored in lower case and are unique.
- Deactivating a user sets `users.is_active = 0` instead of deleting the row, so donation history remains intact.

## Documentation index

| Document | Purpose |
|----------|---------|
| [`documentation/requirements.md`](documentation/requirements.md) | Functional and non-functional requirements, assumptions and constraints |
| [`documentation/data-dictionary.md`](documentation/data-dictionary.md) | Tables, columns, constraints and relationships |
| [`documentation/api-contract.md`](documentation/api-contract.md) | Endpoint contract, payloads, status codes and role access |
| [`documentation/integration-tests.md`](documentation/integration-tests.md) | Integration test cases from Table 21 |
| [`documentation/decisions.md`](documentation/decisions.md) | Phase 0 decisions on the report's open items |
| [`documentation/meeting-records.md`](documentation/meeting-records.md) | Meeting record template and contribution evidence guidance |
| [`documentation/trello-board.md`](documentation/trello-board.md) | Trello board structure, labels and workflow |
| [`documentation/trello-cards.csv`](documentation/trello-cards.csv) | Importable Trello card list |
| [`diagrams/README.md`](diagrams/README.md) | Diagram index and regeneration instructions |

The CCA report PDF is team-supplied. Place it in [`documentation/cca-report/`](documentation/cca-report/) using the filename described there.

## Team members and roles

| Member | Role |
|--------|------|
| Anirudh M S | Project lead, backend and integration |
| Aditya Raj | Frontend and UI/UX |
| Bhanu Prakash | Database, testing and quality assurance |
| Aditya Narayan | Documentation, diagrams and project tracking |

Roles are indicative; update this table if the team agrees a different allocation.

## SDG alignment

### SDG 2 — Zero Hunger

The system reduces the time between surplus food becoming available and a distribution centre learning about it. By matching food to nearby centres with capacity and tracking the donation through pickup, it helps turn edible surplus into meals for people who need them.

### SDG 12 — Responsible Consumption and Production

The system makes surplus food visible and measurable. Recording weights, estimated meals, matched centres and final status gives canteens and administrators evidence to reduce waste at source, plan portions better, and report redistribution accurately.

## Limitations and honest reporting

This is an academic project. It is not a production system and should not be described as complete until the Phase 3 integration tests and demonstration have been run. Known limitations:

- Session storage is in memory, so sessions are lost when the server restarts.
- Notifications are dashboard-based only.
- Distance matching depends on canteens and centres having valid coordinates.
- The public registration flow allows all four roles for demonstration. A production deployment would restrict privileged role creation to administrators.
- SQLite and a single Node.js process are appropriate for the course demonstration, not for high-concurrency production use.

## License

MIT. See the repository owner for the course submission terms.
