# Reliable multi-device sync is a first-release requirement

The first Android release will support readers moving reliably between Web, phone, and tablet, including devices reconnecting after extended offline use. The existing backend remains authoritative but will gain durable change tracking, idempotent client mutations, deletion records, and explicit conflict handling rather than relying on transient SSE invalidation alone.
