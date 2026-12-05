# Phase 0 decisions

These decisions close the open items at the end of the implementation plan. They are binding for Phases 1–3 unless the team records a change here.

## D-01: Add a `canteen` table

**Problem:** `surplus_food.canteen_id` appears in the report, but the data dictionary has no Canteen table.

**Decision:** Add a small `canteen` table with `canteen_id`, `canteen_name`, `location`, `latitude`, `longitude`, `contact`, `created_at` and `updated_at`. Link `users.canteen_id` for canteen staff, and `surplus_food.canteen_id` to the canteen.

**Why:** A canteen is a real entity with a location, contact and potentially several staff members. Storing it only on the user would duplicate data and break location-based matching.

**Impact:** One extra table, canteen list and admin canteen endpoints. The extra endpoints are documented in the API contract.

## D-02: Match distance with latitude and longitude

**Problem:** FR05 requires distance ranking, but `location` is free text.

**Decision:** Add `latitude` and `longitude` to `canteen` and `distribution_centre`. Rank candidate centres by Haversine distance from the canteen. If either record lacks coordinates, fall back to a case-insensitive text-location match and return `distance_km: null`.

**Why:** Coordinates give a real distance ranking while still allowing the system to work with incomplete seed data.

**Impact:** The surplus form and admin centre form collect coordinates. Matching prefers distance and uses capacity as a tie-breaker.

## D-03: Use one pickup status set

**Problem:** The data dictionary lists `Pending / Collected / Completed`, while the state diagram adds `Pickup Scheduled`.

**Decision:** Use `Pending → Scheduled → Collected → Completed` for `donation.pickup_status`. Donation status remains `Pending / Accepted / Rejected`.

**Why:** "Scheduled" is needed to tell collection staff that a pickup has been arranged but not yet made. One consistent set avoids two competing vocabularies in the UI and database.

**Impact:** The state diagram, API contract and test cases use this set. Skipping or reversing a stage returns `409 INVALID_STATE`.

## D-04: Define the four role values

**Problem:** The report names four stakeholders but only stores a generic `role`.

**Decision:** Use `canteen_staff`, `centre`, `collection_staff` and `admin`.

**Why:** Stable machine-readable values are needed for route guards, dashboard rendering and tests. `centre` means a staff member acting for a distribution centre.

**Impact:** `users.role` has a CHECK constraint on these values. Public registration offers all four roles for the course demonstration; a production deployment would restrict `collection_staff` and `admin` creation to administrators.

## D-05: Dashboard notifications only

**Problem:** FR06 does not specify how a centre is notified.

**Decision:** New donation requests appear on the centre dashboard. The page polls `GET /api/donations?status=Pending` every 30 seconds and also offers a manual Refresh button. No email or SMS is sent.

**Why:** It needs no third-party account, works offline in the demonstration, and is simple enough for the course timeline.

**Impact:** The frontend must handle polling and network errors gracefully. This limitation is stated in the README.

## D-06: Report only tested behaviour

**Problem:** The report's submission checklist requires honest status reporting.

**Decision:** Do not claim the system is complete until Phase 3 integration tests pass. Keep the README phase table and Trello statuses aligned with actual progress. The CCA report PDF is team-supplied and is not fabricated.

**Impact:** The README marks Phases 1–3 as "Not started" until their exit criteria are met.

## D-07: Portion size is configurable

**Problem:** FR03 requires a configurable portion size, but the report does not say where it lives.

**Decision:** Store `portion_size_kg` in `app_settings` with a default of `0.25` kg. The surplus endpoint accepts an optional per-submission `portion_size` override; otherwise it uses the setting.

**Why:** The default is easy to change without a code change, and a per-submission override handles food that is denser or lighter than usual.

**Impact:** The settings table is seeded in Phase 3. Meal estimation uses `floor(weight / portion_size)`.

## D-08: Capacity means available meals

**Problem:** The report does not define whether `capacity` is total capacity or available capacity.

**Decision:** `distribution_centre.capacity` is the number of meals the centre can currently accept. Accepting a donation subtracts `estimated_meals` inside a transaction. Rejecting does not change capacity. Administrators and centre staff can update capacity directly.

**Why:** Matching can compare `capacity >= estimated_meals` directly, and the value stays meaningful on the dashboard.

**Impact:** The respond endpoint must re-check capacity at acceptance time and return `409 INSUFFICIENT_CAPACITY` if another request consumed it first.

## D-09: Soft-delete users

**Problem:** Deleting users would break donation history and audit records.

**Decision:** `DELETE /api/admin/users/:id` sets `is_active = 0`. Inactive users cannot log in. The last active administrator and the current administrator cannot be deactivated.

**Why:** Donation records remain attributable, and the administrator cannot lock the team out of the system.

**Impact:** `users.is_active` is added. Login returns `403 ACCOUNT_DISABLED` for inactive accounts.

## D-10: Keep the report's column names for weight and portion size

**Problem:** Explicit unit names (`weight_kg`) would be clearer, but the report's data dictionary uses `weight` and `portion_size`.

**Decision:** Keep `weight` and `portion_size` as the database and API field names, and document the unit as kilograms in the data dictionary, API contract and UI labels.

**Why:** It keeps the implementation aligned with the report and avoids a mapping layer between API and database names.

**Impact:** All displays must show "kg" next to the value; the meal formula uses kilograms consistently.

## Change control

If a decision changes, update this file, the data dictionary, the API contract and the affected diagrams together. Record the change in the meeting record with the date and reason.
