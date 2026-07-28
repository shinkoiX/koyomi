# Resolve reading state by bounded client time

Conflicting personal reading state will use last-write-wins ordering based on the operation time recorded by the device, with a deterministic operation ID tie-breaker. The server will reject operations unreasonably far ahead of server time, will not compensate for devices set into the past, and will always let a content tombstone invalidate non-terminal operations; the permitted clock skew is intentionally deferred to implementation.
