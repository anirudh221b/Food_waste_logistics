# Data dictionary

This data dictionary is the Phase 0 baseline for the SQLite schema built in Phase 3. It follows the report's User, Surplus Food, Distribution Centre and Donation tables and records the additions needed to close the report's open items.

## Entity relationship summary

```
users (0..1) ───< canteen            canteen staff may be linked to a canteen
users (1) ───< surplus_food          canteen staff creates surplus records
canteen (1) ───< surplus_food        surplus food belongs to a canteen
surplus_food (1) ───< donation       one surplus record can produce several donation attempts
distribution_centre (1) ───< donation
users (1) ───< donation              optional audit link to the user who created the surplus
```

A donation is one offer of one surplus food record to one distribution centre. If a centre rejects a request, that row remains `Rejected` and a new donation row is created for the next suitable centre, so the full rejection history is retained.

## Enumerations

| Enum | Values |
|------|--------|
| `users.role` | `canteen_staff`, `centre`, `collection_staff`, `admin` |
| `donation.status` | `Pending`, `Accepted`, `Rejected` |
| `donation.pickup_status` | `Pending`, `Scheduled`, `Collected`, `Completed` |

## Table: `users`

Stores every person who can log in.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `user_id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Surrogate key. |
| `name` | TEXT | NOT NULL, length 2–100 | Display name. |
| `email` | TEXT | NOT NULL, UNIQUE, stored lower case | Login identifier. |
| `password_hash` | TEXT | NOT NULL | bcrypt hash. The plain password is never stored. |
| `role` | TEXT | NOT NULL, CHECK in the role enum | Determines the dashboard and API access. |
| `canteen_id` | INTEGER | NULL, FK → `canteen(canteen_id)` | Required for `canteen_staff` accounts in normal use; nullable for other roles. |
| `centre_id` | INTEGER | NULL, FK → `distribution_centre(centre_id)` | Required for `centre` accounts in normal use; nullable for other roles. |
| `is_active` | INTEGER | NOT NULL, DEFAULT 1, CHECK IN (0,1) | Soft-delete flag. Inactive users cannot log in. |
| `created_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Account creation time (ISO 8601). |
| `updated_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Last profile change. |

## Table: `canteen`

Added in Phase 0 to resolve the missing canteen table (`surplus_food.canteen_id` had no target).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `canteen_id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Surrogate key. |
| `canteen_name` | TEXT | NOT NULL, length 2–100 | Canteen name. |
| `location` | TEXT | NOT NULL, length 2–200 | Human-readable address or area. |
| `latitude` | REAL | NULL, CHECK between -90 and 90 | Used for Haversine distance matching. |
| `longitude` | REAL | NULL, CHECK between -180 and 180 | Used for Haversine distance matching. |
| `contact` | TEXT | NULL, length 5–50 | Phone or email for the canteen. |
| `created_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Record creation time. |
| `updated_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Last update time. |

## Table: `surplus_food`

Stores each surplus food submission.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `food_id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Surrogate key. |
| `food_name` | TEXT | NOT NULL, length 1–120 | Name or short description of the food. |
| `weight` | REAL | NOT NULL, CHECK > 0 | Weight in kilograms. The unit is documented in the API field description. |
| `portion_size` | REAL | NOT NULL, CHECK > 0 | Portion size in kilograms used for this submission. |
| `estimated_meals` | INTEGER | NOT NULL, CHECK >= 0 | `floor(weight / portion_size)`. |
| `canteen_id` | INTEGER | NOT NULL, FK → `canteen(canteen_id)` | Canteen that provided the food. |
| `created_by` | INTEGER | NOT NULL, FK → `users(user_id)` | Canteen staff member who submitted the record. |
| `created_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Submission time. |

## Table: `distribution_centre`

Stores the centres that can receive food.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `centre_id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Surrogate key. |
| `centre_name` | TEXT | NOT NULL, length 2–120 | Centre name. |
| `location` | TEXT | NOT NULL, length 2–200 | Human-readable address or area. |
| `latitude` | REAL | NULL, CHECK between -90 and 90 | Used for Haversine distance matching (Phase 0 decision). |
| `longitude` | REAL | NULL, CHECK between -180 and 180 | Used for Haversine distance matching (Phase 0 decision). |
| `capacity` | INTEGER | NOT NULL, CHECK >= 0 | Available meal capacity. Reduced when a donation is accepted. |
| `contact` | TEXT | NULL, length 5–50 | Phone or email for the centre. |
| `created_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Record creation time. |
| `updated_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Last capacity or detail update. |

## Table: `donation`

Stores each offer of surplus food to a centre and its pickup lifecycle.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `donation_id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Surrogate key. |
| `food_id` | INTEGER | NOT NULL, FK → `surplus_food(food_id)` | Surplus food being offered. |
| `centre_id` | INTEGER | NOT NULL, FK → `distribution_centre(centre_id)` | Centre receiving the offer. |
| `status` | TEXT | NOT NULL, DEFAULT `Pending`, CHECK in the status enum | Centre response state. |
| `pickup_status` | TEXT | NOT NULL, DEFAULT `Pending`, CHECK in the pickup enum | Pickup lifecycle. Meaningful after acceptance. |
| `donation_time` | TEXT | NOT NULL, DEFAULT current UTC timestamp | When the request was created. |
| `responded_at` | TEXT | NULL | When the centre accepted or rejected. |
| `pickup_updated_at` | TEXT | NULL | When the pickup status last changed. |
| `rejection_reason` | TEXT | NULL, length ≤ 300 | Optional reason supplied by the centre. |

## Table: `app_settings`

Small key/value table for configurable values. Added in Phase 0 so the portion size is configurable without a code change.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `key` | TEXT | PRIMARY KEY | Setting name, e.g. `portion_size_kg`. |
| `value` | TEXT | NOT NULL | Setting value serialised as text. |
| `updated_at` | TEXT | NOT NULL, DEFAULT current UTC timestamp | Last change. |

Seed row: `portion_size_kg = 0.25`.

## Indexes

| Index | Table | Columns | Reason |
|-------|-------|---------|--------|
| `idx_users_email` | `users` | `email` (unique) | Login lookup and duplicate prevention. |
| `idx_users_role` | `users` | `role` | Admin filtering. |
| `idx_surplus_created_at` | `surplus_food` | `created_at` | Recent submissions and history (Table 15: large record volume). |
| `idx_surplus_canteen` | `surplus_food` | `canteen_id` | Canteen-scoped lists. |
| `idx_donation_status` | `donation` | `status` | Pending/acceptance queues. |
| `idx_donation_centre` | `donation` | `centre_id` | Centre dashboard and admin filters. |
| `idx_donation_food` | `donation` | `food_id` | Join from surplus food to its offers. |
| `idx_donation_pickup_status` | `donation` | `pickup_status` | Collection staff queue. |

## Referential actions

- Deleting a canteen is restricted while surplus records reference it.
- Deleting a distribution centre is restricted while donations reference it.
- Deleting a user is restricted; administrators deactivate users instead (`is_active = 0`).
- Deleting a surplus record is restricted while donations reference it.

## Seed data (Phase 3)

| Record | Values |
|--------|--------|
| Admin user | `admin@foodwaste.local` / `Admin@12345` (demo only; change after first login) |
| Canteen | `BMSIT Main Canteen`, Yelahanka, Bengaluru, `13.1357`, `77.5680` |
| Canteen | `BMSIT Hostel Canteen`, Yelahanka, Bengaluru, `13.1362`, `77.5674` |
| Centre | `Annapurna Distribution Centre`, Yelahanka, `13.1007`, `77.5963`, capacity 200 |
| Centre | `Hope Foundation Kitchen`, Hebbal, `13.0358`, `77.5970`, capacity 150 |
| Centre | `Sneha Food Bank`, Rajajinagar, `12.9916`, `77.5550`, capacity 120 |

Coordinates are approximate and are used only for the demonstration. Replace them with verified locations before any real deployment.

## Timestamp and unit conventions

- `weight` and `portion_size` are kilograms. The API uses the same field names and documents the unit.
- `capacity` and `estimated_meals` are whole meals.
- All timestamps are ISO 8601 UTC strings, for example `2026-12-05T10:15:30.000Z`.
- Email addresses are lower-cased before storage and comparison.
