# Requirements

**Project:** Food Waste Logistics Tracking and Redistribution System
**Course:** Software Engineering and Project Management (BCS501), BMSIT&M
**Version:** Phase 0 baseline

This document records the agreed requirements, assumptions and constraints that Phases 1–3 implement. Requirement IDs are used in the API contract, test cases and Trello cards.

## Functional requirements

| ID | Requirement | Priority | Phase | Acceptance criteria |
|----|-------------|----------|-------|---------------------|
| FR01 | The system shall support user registration, login and logout, and shall restrict features by role. | High | 1, 2 | A user can register, log in, reach the dashboard for their role, and log out. Invalid credentials show a clear error. Protected endpoints reject unauthenticated requests. |
| FR02 | Canteen staff shall be able to submit surplus food with food name, weight and canteen. | High | 1, 2 | A valid submission is accepted and persisted. Missing required fields or a non-positive weight is rejected with a field-level error. |
| FR03 | The system shall estimate the number of meals from the submitted weight using a configurable portion size. | High | 2 | `estimated_meals = floor(weight_kg / portion_size_kg)` is returned with the submission and stored with the record. |
| FR04 | The system shall store surplus food records and make them available to authorised users. | High | 2, 3 | A submitted record survives a server restart and appears in the appropriate list view. |
| FR05 | The system shall match surplus food to distribution centres by distance and available capacity. | High | 2 | Candidate centres whose capacity covers the estimated meals are ranked by distance. The nearest suitable centre is selected first. |
| FR06 | The system shall create donation requests for suitable centres and make them visible to the centre. | High | 2 | A donation row is created with status `Pending` and appears on the selected centre's dashboard. No email or SMS is sent. |
| FR07 | Distribution centre staff shall be able to accept or reject a donation request. | High | 1, 2 | Accepting changes the donation status to `Accepted`. Rejecting changes it to `Rejected` and the system offers the request to the next suitable centre, if one exists. |
| FR08 | Collection staff shall be able to update the pickup status of an accepted donation. | High | 1, 2 | Pickup status can move through `Pending` → `Scheduled` → `Collected` → `Completed` and the change is visible to the canteen and administrator. |
| FR09 | Administrators shall be able to manage users, canteens and distribution centres. | Medium | 1, 2, 3 | An administrator can list, create, update and deactivate users; create and update canteens; and add or update centres and capacity. |
| FR10 | The system shall provide donation history and redistribution records to administrators and authorised stakeholders. | Medium | 1, 2, 3 | An administrator can filter donations by centre and status and see the food, centre, status, pickup status and timestamps. |

## Non-functional requirements

| ID | Requirement | Category | Acceptance criteria |
|----|-------------|----------|---------------------|
| NFR01 | The interface shall be simple and readable, with clear labels, status badges and error messages. | Usability | A first-time user can complete the main task for their role without written instructions. Validation errors identify the field and the problem. |
| NFR02 | Normal API requests shall complete within 2 seconds on the demonstration environment. | Performance | Login, surplus submission, donation listing and status updates respond within 2 seconds for the seeded data set. |
| NFR03 | The system shall protect credentials and enforce role-based access. | Security | Passwords are hashed with bcrypt. Session cookies are HTTP-only. Unauthenticated requests receive 401 and role violations receive 403. SQL uses parameter placeholders. |
| NFR04 | The system shall preserve data integrity and handle failures clearly. | Reliability | Foreign keys are enabled. Multi-write operations use transactions. Invalid input produces a validation error rather than a partial record. Database failures are logged and returned as a clear server error. |
| NFR05 | The interface shall be mobile-first and work on desktop and smartphone browsers. | Portability | All pages render without horizontal scrolling at 360 px width and remain usable at 1440 px width. |
| NFR06 | The code shall be modular, documented and easy to extend. | Maintainability | Frontend, routes, controllers and data-access functions are separated. Every endpoint is documented. Controllers do not contain SQL. |
| NFR07 | The system shall remain responsive as records grow. | Scalability | Indexes exist on donation status, donation centre, surplus creation time and other frequently filtered columns. List endpoints can be extended with pagination without changing the API shape. |

## Assumptions

| ID | Assumption |
|----|------------|
| A1 | Users have a modern browser and a working internet connection to reach the server. |
| A2 | Canteen staff enter accurate food names and weights. The system cannot verify the physical weight. |
| A3 | One meal is estimated at 0.25 kg by default. The value is configurable through `app_settings.portion_size_kg` and may be overridden per submission. |
| A4 | Distribution centres keep their available meal capacity reasonably up to date. Capacity is a number of meals, not a weight. |
| A5 | Canteens and centres have latitude and longitude. Where coordinates are missing, the system falls back to text-location matching and marks the distance as unavailable. |
| A6 | The initial deployment covers a single city or region. |
| A7 | The demonstration data set is small enough for SQLite and a single Node.js process. |
| A8 | Trello is the team's task-tracking tool and is updated as work progresses. |
| A9 | The CCA report PDF is supplied by the team and stored in `documentation/cca-report/`. |

## Constraints

| ID | Constraint |
|----|------------|
| C1 | The project must fit the BCS501 course timeline and team availability. |
| C2 | The stack must use free, open-source tools: HTML/CSS/JavaScript, Node.js, Express and SQLite. |
| C3 | SQLite is the only database. There is no separate database server. |
| C4 | The backend runs as a single Node.js process serving both the API and the static frontend. |
| C5 | The client is a browser; no native mobile application is built. |
| C6 | Notifications are limited to the dashboard. Email, SMS and push notifications are not implemented. |
| C7 | Only the data needed for the demonstration is collected. Passwords are hashed and never returned by the API. |
| C8 | Production concerns such as load balancing, managed session storage, backups and monitoring are out of scope. |

## Requirement-to-phase map

| Phase | Requirements |
|-------|--------------|
| Phase 0 | Foundation for FR01–FR10 and NFR01–NFR07: diagrams, data dictionary, API contract, test list, README, package metadata |
| Phase 1 | FR01, FR02, FR07, FR08, FR09, FR10 (UI), NFR01, NFR05 |
| Phase 2 | FR01–FR10 (logic), NFR02, NFR03, NFR04, NFR06 |
| Phase 3 | FR04, FR09, FR10 (persistence), NFR04, NFR07, integration testing |
