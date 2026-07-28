# Compact tombstones by advancing the sync epoch

Deleted server entity IDs will not be reused, and their tombstones remain authoritative within the active synchronization epoch. The server may compact old changes by advancing the epoch, after which clients holding an older epoch must discard incremental assumptions and obtain a fresh snapshot instead of replaying stale mutations.
