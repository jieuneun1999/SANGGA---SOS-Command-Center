# ResQCity operational views

[`001_m1_operational_views.sql`](001_m1_operational_views.sql) defines the four initial read models created by [`../migrations/001_m1_oracle_foundation.sql`](../migrations/001_m1_oracle_foundation.sql): active incidents, available responders, evacuation capacity, and resource stock.

The views are intentionally read-only SQL projections. Business procedures, state transitions, spatial indexes, vector search, and AI behavior remain outside Milestone 1.
