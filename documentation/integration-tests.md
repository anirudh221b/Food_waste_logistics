# Integration test cases

**Source:** report Section 8.3, Table 21
**Status:** planned for Phase 3. All cases are marked **Not run** until the database and full stack are connected.

## Environment

| Item | Value |
|------|-------|
| Application | `http://localhost:3000` |
| Database | SQLite file created from `database/schema.sql` |
| Browser | Latest Chrome or Firefox, desktop and 360 px mobile width |
| API tool | Postman or `curl` |
| Seed accounts | Admin, canteen staff, centre staff and collection staff created by Phase 3 seed data |

## Test data

| Item | Value |
|------|-------|
| Canteen | BMSIT Main Canteen (`canteen_id = 1`) |
| Centre 1 | Annapurna Distribution Centre, capacity 200 |
| Centre 2 | Hope Foundation Kitchen, capacity 150 |
| Valid surplus | `Vegetable biryani`, weight `10` kg, portion size `0.25` kg → `40` meals |
| Invalid surplus | weight `0` or `-2` kg |

## Integration test cases (Table 21)

| ID | Test case | Preconditions | Steps | Expected result | Status |
|----|-----------|---------------|-------|-----------------|--------|
| IT-01 | Valid login | A registered, active user exists | Open `login.html`, enter valid email and password, submit | User is authenticated and redirected to `dashboard.html`; the dashboard shows the correct role view | Not run |
| IT-02 | Invalid login | A registered user exists | Enter a valid email with a wrong password, submit | Login is rejected, a clear "invalid email or password" message is shown, and no session is created | Not run |
| IT-03 | Valid food details are stored | Logged in as canteen staff | Submit food name, weight `10` kg and a canteen | `201` response; surplus row is stored; estimated meals and donation status are shown; record appears in the canteen's list | Not run |
| IT-04 | Invalid food weight is rejected | Logged in as canteen staff | Submit weight `0`, then `-2` | `400 VALIDATION_ERROR`; the field message says weight must be greater than 0; no surplus row is created | Not run |
| IT-05 | Meal calculation | Logged in as canteen staff; portion size `0.25` kg | Submit weight `10` kg | Estimated meals = `floor(10 / 0.25) = 40` and the value is stored and displayed | Not run |
| IT-06 | Centre matching | At least two centres with different distances and enough capacity exist | Submit a valid surplus record | The nearest centre with capacity ≥ estimated meals receives a `Pending` donation; `distance_km` is returned | Not run |
| IT-07 | Donation acceptance | A `Pending` donation exists for the logged-in centre | Open the centre dashboard and click Accept | Donation status becomes `Accepted`; `pickup_status` becomes `Pending`; capacity is reduced by the estimated meals | Not run |
| IT-08 | Donation rejection and re-match | A `Pending` donation exists; another suitable centre exists | Click Reject and enter a reason | Donation status becomes `Rejected` with a reason; a new `Pending` donation is created for the next suitable centre | Not run |
| IT-09 | Pickup confirmation | An `Accepted` donation exists | Log in as collection staff; set `Scheduled`, then `Collected`, then `Completed` | Each valid transition is stored; an invalid skip or backward transition returns `409 INVALID_STATE`; the canteen and admin see the latest status | Not run |
| IT-10 | Admin dashboard shows updated records | Donations exist at different statuses | Log in as admin; open the donation history; filter by centre and status | The table shows food, canteen, centre, donation status, pickup status and timestamps matching the database | Not run |
| IT-11 | Data persists across restart | A surplus record and donation exist | Stop the server, start it again, reload the admin history | The records are still present and unchanged | Not run |
| IT-12 | Unauthorised access is blocked | No session, or a session with the wrong role | Call `POST /api/surplus` without a session; call `PUT /api/donations/:id/respond` as canteen staff | `401 UNAUTHENTICATED` and `403 FORBIDDEN` respectively; no data is changed | Not run |
| IT-13 | Mobile layout | Application running | Open each page at 360 px width and at 1440 px width | No horizontal scrolling; forms, tables and buttons remain usable; status badges are readable | Not run |
| IT-14 | Duplicate registration is rejected | An account exists for `riya@example.edu` | Register again with the same email | `409 EMAIL_EXISTS`; no second user is created | Not run |
| IT-15 | Capacity conflict is handled | A centre has capacity `10`; a `Pending` donation needs `40` meals | Accept the donation | `409 INSUFFICIENT_CAPACITY`; status stays `Pending`; capacity is unchanged | Not run |

## Evidence to capture

For each executed case, capture:

1. The browser or Postman screenshot showing the action.
2. The response body or visible status after the action.
3. A database query result where the case changes persisted data.
4. The date, tester and build/commit label in the screenshot file name.

Suggested file naming:

```
documentation/evidence/IT-07-donation-accept-2026-12-10.png
documentation/evidence/IT-07-database-after-accept-2026-12-10.png
```

## Exit criteria for Phase 3

- IT-01 to IT-15 pass, or any failure is recorded with a defect and a retest result.
- Data persists across a server restart (IT-11).
- The full demonstration plan from report Section 8.5 has been walked through and captured.
- The final review checklist from report Section 8.4 is complete.
- README and documentation are updated to match the tested behaviour.
