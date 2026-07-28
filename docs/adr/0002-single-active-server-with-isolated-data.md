# Single active server with isolated data

The first Android release will expose one active Koyomi server and one signed-in user at a time, avoiding account-switching UI and synchronization complexity. Client data will nevertheless be isolated by server instance so adding multiple saved servers later does not require redesigning local identity or storage.
