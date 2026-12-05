# Diagrams

This folder contains the editable diagram sources for the **Food Waste Logistics Tracking and Redistribution System**.

## Diagram index

| File | Description |
|------|-------------|
| `dfd-level-0.dot` | Context diagram (DFD Level 0) showing external stakeholders and the system |
| `dfd-level-1.dot` | DFD Level 1 showing authentication, surplus intake, matching, pickup, and admin processes |
| `state-transition.dot` | Donation status (`Pending → Accepted / Rejected`) and pickup lifecycle (`Pending → Scheduled → Collected → Completed`) |
| `architecture.dot` | Three-tier architecture (Frontend HTML/CSS/JS → Express API → SQLite) |
| `workflow.dot` | End-to-end integrated system workflow |

## Rendering to PNG/PDF

If Graphviz (`dot`) is installed, render any diagram with:

```bash
dot -Tpng diagrams/architecture.dot -o diagrams/architecture.png
dot -Tpdf diagrams/architecture.dot -o diagrams/architecture.pdf
```
