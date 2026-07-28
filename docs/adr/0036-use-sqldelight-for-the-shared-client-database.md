# Use SQLDelight for the shared client database

The shared client core will use SQLDelight for catalog projections, offline search, reading state, download records, pending mutations, cursors, tombstones, and migrations. Explicit, compiled SQL and transaction control fit Koyomi's synchronization model and allow the same persistence implementation to serve Android now and a future native iOS UI.
