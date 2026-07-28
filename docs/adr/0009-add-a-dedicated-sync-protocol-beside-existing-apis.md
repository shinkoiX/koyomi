# Add a dedicated sync protocol beside existing APIs

The existing business APIs will continue serving the Web client, while the backend gains a dedicated synchronization boundary for snapshots, durable change cursors, batched offline mutations, acknowledgements, and tombstones. The sync boundary will reuse existing domain services rather than duplicate business behavior, allowing mobile synchronization to evolve without forcing an immediate Web API rewrite.
