# Trello board

**Board name:** Food Waste Logistics Tracking System

The board is the team's single source of truth for progress. The card list below is derived from the implementation plan. The report's Tables 16 and 17 should be used to confirm or rename cards before the board is finalised.

## Lists

| List | Meaning | WIP limit |
|------|---------|-----------|
| **To Do** | Agreed work that has not started | No limit |
| **In Progress** | Someone is actively working on the card | 3 per member |
| **Under Review** | Work is complete but needs a second pair of eyes or a test | 5 total |
| **Completed** | Reviewed, tested and meets the card's definition of done | No limit |

## Labels

| Label | Colour | Use |
|-------|--------|-----|
| `phase-0` | Grey | Foundation, documentation, diagrams |
| `phase-1` | Blue | Frontend |
| `phase-2` | Purple | Backend |
| `phase-3` | Green | Database and integration testing |
| `frontend` | Sky | HTML/CSS/JS work |
| `backend` | Navy | Express, routes, controllers |
| `database` | Teal | Schema, data access, seed data |
| `docs` | Yellow | README, requirements, diagrams, report |
| `testing` | Orange | Test execution and evidence |
| `blocked` | Red | Waiting on a decision or another card |
| `bug` | Red | Defect found during review or testing |

## Workflow

1. A card starts in **To Do** with an owner and a clear definition of done.
2. Move it to **In Progress** when work actually starts, not when it is planned.
3. Move it to **Under Review** only when the work is complete and evidence exists.
4. A second team member reviews or tests it. If changes are needed, the card returns to **In Progress** with a comment.
5. Move it to **Completed** only when the exit criteria and evidence are present.
6. Any card that cannot progress gets the `blocked` label and a comment explaining the blocker and owner.

## Card list

### Phase 0 — Project foundation

| Card | Owner | Definition of done |
|------|-------|--------------------|
| Create repository skeleton | Anirudh | `frontend/`, `backend/`, `database/`, `diagrams/`, `documentation/` exist; README and package.json present |
| Create requirements document | Aditya Narayan | FR01–FR10, NFR01–NFR07, assumptions and constraints reviewed |
| Create data dictionary | Bhanu | All tables, columns, constraints, indexes and relationships documented |
| Create API contract | Anirudh | All endpoints, payloads, status codes and role rules documented |
| Create DFD Level 0, 1 and 2 | Aditya Narayan | Draw.io source, SVG, PNG and PDF exports present |
| Create UML sequence diagram | Aditya Narayan | Donation request flow diagram exported |
| Create donation state transition diagram | Aditya Narayan | Pending/Accepted/Rejected and pickup states documented |
| Create three-tier architecture diagram | Aditya Narayan | Presentation, application and data tiers shown |
| Create integrated workflow and WBS/Gantt | Aditya Narayan | Workflow, WBS and Gantt exports present |
| Create README and package.json | Anirudh | Setup instructions, scope, team, SDG alignment and dependencies present |
| Set up Trello board | Anirudh | Lists, labels, cards and owners set |
| Phase 0 review | All | `npm install` succeeds; documentation and diagrams reviewed; open items decided |

### Phase 1 — Frontend

| Card | Owner | Definition of done |
|------|-------|--------------------|
| Build landing page | Aditya Raj | Project description and login/register links; responsive |
| Build login and registration | Aditya Raj | Validation, role selection, error messages, redirect to dashboard |
| Build canteen dashboard | Aditya Raj | Surplus form, estimated meals, own donation status list |
| Build centre dashboard | Aditya Raj | Incoming requests, accept/reject, capacity update |
| Build collection dashboard | Aditya Raj | Accepted donations and pickup status controls |
| Build admin dashboard | Aditya Raj | User, canteen, centre and donation history views |
| Build responsive styling | Aditya Raj | Mobile-first; forms, tables, badges and errors consistent |
| Build API client and mock mode | Aditya Raj | `fetch()` wrappers, error/retry messages, mock switch |
| Frontend review | Bhanu | All pages tested at 360 px and 1440 px; forms validated |

### Phase 2 — Backend

| Card | Owner | Definition of done |
|------|-------|--------------------|
| Build Express server and middleware | Anirudh | JSON parsing, sessions, static frontend, error handler, configurable port |
| Build auth routes and controller | Anirudh | Register, login, logout, me; bcrypt; session; RBAC |
| Build surplus routes and controller | Anirudh | Validation, meal estimate, store, match, create donation |
| Build canteen and centre routes | Anirudh | List/add/update; capacity validation; distance ranking |
| Build donation routes and controller | Anirudh | List/filter, accept/reject, re-match, pickup transitions |
| Build admin routes and controller | Anirudh | User management, soft delete, records |
| Add validation and role guards | Anirudh | 400/401/403/409 responses match the API contract |
| API testing with Postman/curl | Bhanu | Every endpoint exercised; results saved as evidence |

### Phase 3 — Database and testing

| Card | Owner | Definition of done |
|------|-------|--------------------|
| Create SQLite schema and constraints | Bhanu | Tables, checks, foreign keys and indexes match the data dictionary |
| Seed demo data | Bhanu | Admin, canteens, centres and demo users load reliably |
| Implement data-access layer | Bhanu | Parameterised queries, transactions, exported functions |
| Wire database into controllers | Anirudh | In-memory stubs replaced; all endpoints still pass |
| Run integration tests IT-01 to IT-15 | Bhanu | Results and screenshots recorded |
| Test persistence across restart | Bhanu | Data survives a server restart |
| Walk through demonstration plan | All | Section 8.5 walkthrough captured |
| Final documentation and README update | Aditya Narayan | Phase table, setup steps, screenshots and limitations current |
| Final review checklist | All | Section 8.4 complete; no untested claims |

## Creating the board

1. Create a Trello board named **Food Waste Logistics Tracking System**.
2. Add the four lists: **To Do**, **In Progress**, **Under Review**, **Completed**.
3. Add the labels from the table above.
4. Create the cards from this file or import [`trello-cards.csv`](trello-cards.csv).
5. Assign an owner to every card and add the card's acceptance criteria to its description.
6. Add the Phase 0 review card as a blocker for Phase 1 cards.
7. Update the board at every meeting; the board must match the README phase status.

The CSV is a planning import: Trello's own CSV importer expects columns such as `Card`, `List`, `Description`, `Labels` and `Members`. Review the mapping after import and add checklists manually where needed.
