# Meeting records

This file is the meeting log for the project. It is also contribution evidence for report Section 6.3. Add a new entry after every team meeting; do not rewrite old entries.

## Meeting record template

| Field | Entry |
|-------|-------|
| Meeting number | |
| Date and time | |
| Location / platform | |
| Chair | |
| Attendees | |
| Absentees | |
| Agenda | |
| Discussion summary | |
| Decisions | |
| Actions | |
| Owner and due date | |
| Next meeting | |

## Meeting 01 — Phase 0 planning (draft)

> **Draft:** confirm the actual date, time and attendees before submitting. This entry records the Phase 0 decisions made while preparing the foundation files.

| Field | Entry |
|-------|-------|
| Meeting number | 01 |
| Date and time | To be confirmed |
| Location / platform | BMSIT&M / team discussion |
| Chair | Anirudh M S |
| Attendees | Anirudh M S, Aditya Raj, Bhanu Prakash, Aditya Narayan |
| Absentees | None recorded |
| Agenda | Confirm Phase 0 scope; resolve the report's open items; agree the API contract and data model; assign Phase 1–3 work; set up the Trello board |
| Discussion summary | The team reviewed the implementation plan. The report has no Canteen table, no coordinates for distance matching, and inconsistent pickup status values. The team agreed to add a canteen table, store latitude/longitude, standardise pickup status, and use dashboard notifications rather than email or SMS. |
| Decisions | D-01 to D-10 in [`decisions.md`](decisions.md) |
| Actions | Create the repository skeleton and diagrams; write requirements, data dictionary and API contract; create the Trello board; start Phase 1 after Phase 0 review |
| Owner and due date | Anirudh: repository and backend contract; Aditya Raj: frontend plan; Bhanu: database and test plan; Aditya Narayan: diagrams and documentation |
| Next meeting | Phase 0 review / Phase 1 kick-off |

## Contribution evidence checklist

For each member, keep evidence that can be included in the report:

- Trello cards assigned and moved by the member.
- Meeting attendance and action items.
- Screenshots of the member's work (diagrams, pages, API tests, database queries).
- Commit or file ownership evidence if the team uses version control.
- A short note describing what the member built and what they tested.

Store screenshots in [`evidence/`](evidence/) with descriptive names, for example:

```
documentation/evidence/phase-0-dfd-level-1-2026-12-05.png
documentation/evidence/phase-1-login-validation-2026-12-12.png
```
