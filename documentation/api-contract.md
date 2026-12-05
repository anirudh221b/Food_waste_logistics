# API contract

**Base URL:** `http://localhost:3000/api`
**Content type:** `application/json` for requests and responses
**Authentication:** session cookie created by `POST /api/auth/login`
**Version:** Phase 0 baseline (used by Phases 1 and 2)

This contract is the agreement between the frontend and backend. Phase 1 can build against it with mock responses; Phase 2 implements it; Phase 3 replaces the in-memory data layer with SQLite without changing the contract.

## Conventions

### Response envelope

Successful response:

```json
{
  "success": true,
  "data": {}
}
```

Error response:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Weight must be greater than 0.",
    "fields": {
      "weight": "Must be greater than 0."
    }
  }
}
```

`fields` is optional and is used for field-level validation errors.

### Status codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Resource created |
| 400 | Invalid request or validation error |
| 401 | Not authenticated |
| 403 | Authenticated but not allowed for this role |
| 404 | Resource not found |
| 409 | Conflict (duplicate email, invalid state transition, insufficient capacity) |
| 500 | Unexpected server error |

### Authentication and authorisation

- Login creates an HTTP-only session cookie. The frontend sends it with `credentials: "include"` or same-origin `fetch`.
- Protected endpoints return `401 UNAUTHENTICATED` when there is no valid session.
- Role-restricted endpoints return `403 FORBIDDEN` when the session role is not allowed.
- `POST /api/auth/register` and `POST /api/auth/login` are public.
- `GET /api/auth/me` is used after a page reload to restore the current user.

### Enumerations

| Name | Values |
|------|--------|
| `role` | `canteen_staff`, `centre`, `collection_staff`, `admin` |
| `donation.status` | `Pending`, `Accepted`, `Rejected` |
| `pickup_status` | `Pending`, `Scheduled`, `Collected`, `Completed` |

### Units and formats

- `weight` and `portion_size` are kilograms and must be greater than 0.
- `estimated_meals` and `capacity` are whole meals.
- `latitude` and `longitude` are decimal degrees.
- Timestamps are ISO 8601 UTC strings.
- IDs are integers.

## Role access matrix

| Endpoint | canteen_staff | centre | collection_staff | admin |
|----------|---------------|--------|------------------|-------|
| `POST /auth/register` | public | public | public | public |
| `POST /auth/login` | public | public | public | public |
| `POST /auth/logout` | yes | yes | yes | yes |
| `GET /auth/me` | yes | yes | yes | yes |
| `POST /surplus` | yes | no | no | no |
| `GET /surplus` | own canteen | no | no | all |
| `GET /canteens` | yes | yes | yes | yes |
| `POST/PUT /canteens` | no | no | no | yes |
| `GET /centres` | yes | yes | yes | yes |
| `POST /centres` | no | no | no | yes |
| `PUT /centres/:id` | no | own centre capacity/details | no | yes |
| `GET /donations` | own canteen | own centre | accepted/assigned queue | all |
| `PUT /donations/:id/respond` | no | own centre | no | no |
| `PUT /donations/:id/pickup` | no | no | yes | yes |
| `GET /admin/users` | no | no | no | yes |
| `PUT/DELETE /admin/users/:id` | no | no | no | yes |

## Endpoints

### 1. Register

`POST /api/auth/register` — public

Request:

```json
{
  "name": "Riya Sharma",
  "email": "riya@example.edu",
  "password": "StrongPass123",
  "role": "canteen_staff",
  "canteen_id": 1
}
```

Validation:

- `name` 2–100 characters.
- `email` valid format and unique (case-insensitive).
- `password` at least 8 characters.
- `role` is one of the four enum values.
- `canteen_id` is required for `canteen_staff` in normal use and must exist.

Response `201`:

```json
{
  "success": true,
  "data": {
    "user_id": 5,
    "name": "Riya Sharma",
    "email": "riya@example.edu",
    "role": "canteen_staff",
    "canteen_id": 1,
    "is_active": 1,
    "created_at": "2026-12-05T10:15:30.000Z"
  }
}
```

Errors: `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`.

### 2. Login

`POST /api/auth/login` — public

Request:

```json
{
  "email": "riya@example.edu",
  "password": "StrongPass123"
}
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "user_id": 5,
    "name": "Riya Sharma",
    "email": "riya@example.edu",
    "role": "canteen_staff",
    "canteen_id": 1
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED`.

### 3. Logout

`POST /api/auth/logout` — authenticated

Response `200`:

```json
{ "success": true, "data": { "message": "Logged out." } }
```

### 4. Current user

`GET /api/auth/me` — authenticated

Response `200`: the same user shape as login. Returns `401` when there is no session.

### 5. Submit surplus food

`POST /api/surplus` — `canteen_staff`

Request:

```json
{
  "food_name": "Vegetable biryani",
  "weight": 10,
  "canteen_id": 1,
  "portion_size": 0.25
}
```

`portion_size` is optional. When omitted, the server reads `portion_size_kg` from `app_settings` (default `0.25`).

Server behaviour:

1. Validate required fields and positive values.
2. Calculate `estimated_meals = floor(weight / portion_size)`.
3. Store the surplus record.
4. Find centres whose `capacity >= estimated_meals`, rank by distance from the canteen, and create a `Pending` donation for the nearest suitable centre.
5. Return the estimate and the created donation, if any. If no centre is suitable, return the record with `donation: null` and a `message`.

Response `201`:

```json
{
  "success": true,
  "data": {
    "surplus": {
      "food_id": 12,
      "food_name": "Vegetable biryani",
      "weight": 10,
      "portion_size": 0.25,
      "estimated_meals": 40,
      "canteen_id": 1,
      "created_by": 5,
      "created_at": "2026-12-05T10:20:00.000Z"
    },
    "donation": {
      "donation_id": 31,
      "centre_id": 1,
      "centre_name": "Annapurna Distribution Centre",
      "distance_km": 4.8,
      "status": "Pending",
      "pickup_status": "Pending"
    },
    "message": "Surplus recorded and offered to the nearest suitable centre."
  }
}
```

If no centre is available:

```json
{
  "success": true,
  "data": {
    "surplus": { "food_id": 12, "estimated_meals": 40, "...": "..." },
    "donation": null,
    "message": "No distribution centre currently has enough capacity."
  }
}
```

Errors: `400 VALIDATION_ERROR` (missing name, weight ≤ 0, portion size ≤ 0, unknown canteen), `403 FORBIDDEN` (wrong role or another canteen).

### 6. List surplus food

`GET /api/surplus` — `canteen_staff`, `admin`

Query parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `canteen_id` | integer | Filter by canteen. Canteen staff are always scoped to their own canteen. |
| `from` | ISO date | Records created on or after this time. |
| `to` | ISO date | Records created on or before this time. |
| `limit` | integer | Optional page size (default 50, max 200). |
| `offset` | integer | Optional page offset (default 0). |

Response `200`:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "food_id": 12,
        "food_name": "Vegetable biryani",
        "weight": 10,
        "portion_size": 0.25,
        "estimated_meals": 40,
        "canteen_id": 1,
        "canteen_name": "BMSIT Main Canteen",
        "created_at": "2026-12-05T10:20:00.000Z",
        "donation_count": 1
      }
    ],
    "total": 1,
    "limit": 50,
    "offset": 0
  }
}
```

### 7. List canteens

`GET /api/canteens` — authenticated

Response `200`:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "canteen_id": 1,
        "canteen_name": "BMSIT Main Canteen",
        "location": "Yelahanka, Bengaluru",
        "latitude": 13.1357,
        "longitude": 77.568,
        "contact": "canteen@example.edu"
      }
    ]
  }
}
```

### 8. Add a canteen

`POST /api/canteens` — `admin`

Request:

```json
{
  "canteen_name": "BMSIT Hostel Canteen",
  "location": "Yelahanka, Bengaluru",
  "latitude": 13.1362,
  "longitude": 77.5674,
  "contact": "hostelcanteen@example.edu"
}
```

Response `201`: the created canteen. Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN`.

### 9. Update a canteen

`PUT /api/canteens/:id` — `admin`

Body may contain any of `canteen_name`, `location`, `latitude`, `longitude`, `contact`.

Response `200`: the updated canteen. Errors: `404 NOT_FOUND`, `400 VALIDATION_ERROR`.

### 10. List distribution centres

`GET /api/centres` — authenticated

Query parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `from_canteen_id` | integer | Adds `distance_km` to each centre using the canteen's coordinates. |
| `min_capacity` | integer | Only return centres with at least this capacity. |

Response `200`:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "centre_id": 1,
        "centre_name": "Annapurna Distribution Centre",
        "location": "Yelahanka, Bengaluru",
        "latitude": 13.1007,
        "longitude": 77.5963,
        "capacity": 200,
        "contact": "+91-80-0000-0001",
        "distance_km": 4.8
      }
    ]
  }
}
```

`distance_km` is `null` when coordinates are missing.

### 11. Add a distribution centre

`POST /api/centres` — `admin`

Request:

```json
{
  "centre_name": "Hope Foundation Kitchen",
  "location": "Hebbal, Bengaluru",
  "latitude": 13.0358,
  "longitude": 77.597,
  "capacity": 150,
  "contact": "+91-80-0000-0002"
}
```

Response `201`: the created centre.

### 12. Update a distribution centre

`PUT /api/centres/:id` — `admin`, or `centre` for its own record

Request (partial update):

```json
{
  "capacity": 120,
  "contact": "+91-80-0000-0003"
}
```

Response `200`: the updated centre. Errors: `404 NOT_FOUND`, `400 VALIDATION_ERROR` (negative capacity), `403 FORBIDDEN` (a centre updating another centre).

### 13. List donations

`GET /api/donations` — role-scoped

Query parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `centre_id` | integer | Filter by centre. A centre user is always scoped to its own centre. |
| `status` | string | `Pending`, `Accepted` or `Rejected`. |
| `pickup_status` | string | `Pending`, `Scheduled`, `Collected` or `Completed`. |
| `from` | ISO date | Donations created on or after this time. |
| `to` | ISO date | Donations created on or before this time. |
| `limit` | integer | Optional page size (default 50, max 200). |
| `offset` | integer | Optional page offset (default 0). |

Response `200`:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "donation_id": 31,
        "food_id": 12,
        "food_name": "Vegetable biryani",
        "weight": 10,
        "estimated_meals": 40,
        "canteen_id": 1,
        "canteen_name": "BMSIT Main Canteen",
        "centre_id": 1,
        "centre_name": "Annapurna Distribution Centre",
        "status": "Pending",
        "pickup_status": "Pending",
        "donation_time": "2026-12-05T10:20:01.000Z",
        "responded_at": null,
        "pickup_updated_at": null,
        "rejection_reason": null
      }
    ],
    "total": 1,
    "limit": 50,
    "offset": 0
  }
}
```

Role scoping:

- `canteen_staff` sees donations for surplus food from their canteen.
- `centre` sees donations addressed to their centre.
- `collection_staff` sees `Accepted` donations, ordered by pickup status and donation time.
- `admin` sees all donations.

### 14. Respond to a donation

`PUT /api/donations/:id/respond` — `centre` (own centre only)

Request:

```json
{
  "response": "accept",
  "reason": ""
}
```

`response` is `accept` or `reject`. `reason` is optional and only used for rejection.

Server behaviour:

- Accept: set `status = Accepted`, `responded_at = now`, `pickup_status = Pending`, and subtract `estimated_meals` from the centre's capacity inside a transaction. Reject if capacity is no longer sufficient (`409 INSUFFICIENT_CAPACITY`).
- Reject: set `status = Rejected`, store the reason and `responded_at`, then find the next suitable centre and create a new `Pending` donation, if one exists.
- A donation can only be answered while its status is `Pending`; otherwise return `409 INVALID_STATE`.

Response `200`:

```json
{
  "success": true,
  "data": {
    "donation": {
      "donation_id": 31,
      "status": "Accepted",
      "pickup_status": "Pending",
      "responded_at": "2026-12-05T10:25:00.000Z"
    },
    "next_donation": null,
    "message": "Donation accepted. Capacity reserved."
  }
}
```

Rejection with another centre:

```json
{
  "success": true,
  "data": {
    "donation": {
      "donation_id": 31,
      "status": "Rejected",
      "responded_at": "2026-12-05T10:25:00.000Z",
      "rejection_reason": "No refrigerated storage today."
    },
    "next_donation": {
      "donation_id": 32,
      "centre_id": 2,
      "centre_name": "Hope Foundation Kitchen",
      "status": "Pending"
    },
    "message": "Donation rejected and re-offered to the next suitable centre."
  }
}
```

### 15. Update pickup status

`PUT /api/donations/:id/pickup` — `collection_staff`, `admin`

Request:

```json
{
  "pickup_status": "Scheduled"
}
```

Allowed transitions:

```
Pending → Scheduled → Collected → Completed
```

A same-status update is accepted as a no-op. Skipping a stage or moving backwards returns `409 INVALID_STATE`. The donation must be `Accepted`.

Response `200`:

```json
{
  "success": true,
  "data": {
    "donation_id": 31,
    "status": "Accepted",
    "pickup_status": "Scheduled",
    "pickup_updated_at": "2026-12-05T10:30:00.000Z"
  }
}
```

### 16. List users (admin)

`GET /api/admin/users` — `admin`

Query parameters: `role`, `is_active`, `limit`, `offset`.

Response `200`:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "user_id": 5,
        "name": "Riya Sharma",
        "email": "riya@example.edu",
        "role": "canteen_staff",
        "canteen_id": 1,
        "is_active": 1,
        "created_at": "2026-12-05T10:15:30.000Z"
      }
    ],
    "total": 1
  }
}
```

### 17. Update a user (admin)

`PUT /api/admin/users/:id` — `admin`

Request (partial update):

```json
{
  "name": "Riya S. Sharma",
  "role": "canteen_staff",
  "canteen_id": 1,
  "is_active": 1
}
```

An administrator cannot demote or deactivate the last active administrator. Response `200`: the updated user (without `password_hash`). Errors: `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 LAST_ADMIN`.

### 18. Deactivate a user (admin)

`DELETE /api/admin/users/:id` — `admin`

Soft-deletes the user by setting `is_active = 0`. The row and its donation history are retained. An administrator cannot deactivate their own account or the last active administrator.

Response `200`:

```json
{ "success": true, "data": { "user_id": 5, "is_active": 0 } }
```

## Status transition rules

### Donation status

```
Pending ──accept──> Accepted
Pending ──reject──> Rejected
```

`Accepted` and `Rejected` are terminal for that donation row. Re-matching after a rejection creates a new donation row with status `Pending`.

### Pickup status

```
Pending → Scheduled → Collected → Completed
```

Pickup status only changes while the donation status is `Accepted`. The canteen and administrator see pickup changes through `GET /api/donations`.

## Security notes for Phase 2

- Hash passwords with bcrypt (cost 10 or higher). Never return `password_hash`.
- Use parameterised SQL only.
- Validate and normalise every input on the server; client validation is a convenience, not a security control.
- Enforce ownership checks in addition to role checks. A centre user must not be able to respond to another centre's donation; a canteen user must not be able to submit for another canteen.
- Use transactions for accept (status + capacity), reject (status + next donation), and surplus submission (record + donation).
- Return generic authentication errors; do not reveal whether an email exists during login.
