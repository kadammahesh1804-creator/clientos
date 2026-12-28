# ClientOS — Simple Business Operating System

A clean, zero-build web app for freelancers, designers, video editors, SMM agencies, and small businesses to manage their entire client work in one place.

## Features
- **Overview Dashboard** — Revenue KPIs, 6-month Collected vs. Billed chart, Needs Approval strip, Today's Priority Tasks, upcoming deadlines & live activity log.
- **Clients CRM** — Grid/table directory, MRR tracking, rich Client Detail drawer with tabs (Overview, Projects, Invoices, Assets, Activity) and inline notes.
- **Sales Pipeline** — Drag-and-drop Kanban board with weighted forecast and 1-click **Convert Won Deal → Client**.
- **Projects & Deliverables** — List/Board views, auto-calculated approval progress, revision rounds, and timestamped review comments.
- **Tasks** — Quick-add bar, status tabs (`Open`, `Today`, `Overdue`, `Completed`, `All`), client & priority filters.
- **Content Calendar** — Monthly grid & Queue table built for SMM agencies and video editors.
- **Invoices** — Dynamic line-item builder, multi-currency (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`), CSV export, and print-ready PDF invoice preview.
- **Time Tracker** — Persistent live stopwatch timer, 7-day chart, and 1-click conversion of unbilled hours to a draft invoice.
- **Brand Assets** — Organized Figma, Drive, Frame.io links, and click-to-copy color palettes.
- **Client Portal Preview** — Branded client-facing review portal synced live with your workspace.
- **Settings & Local Backup** — Business profile, role presets, Light/Dark mode, `Ctrl+K` Command Palette, and JSON Export/Import.

## Local Development
```bash
python -m http.server 4174 --bind 127.0.0.1
```

All workspace data is stored privately in your browser's `localStorage` with built-in JSON backup & restore.
