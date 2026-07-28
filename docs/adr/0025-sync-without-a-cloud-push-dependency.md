# Sync without a cloud push dependency

Koyomi mobile clients will not require Firebase or another cloud push service. Foreground clients use server events as invalidation hints, while startup, foreground return, network recovery, manual refresh, and platform background work drive durable synchronization; background server changes are eventually synchronized rather than promised as real-time notifications.
