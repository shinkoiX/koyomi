# One reader per server instance

Koyomi will continue treating each server instance as one reader's library and reading state, even when multiple authenticated sessions and devices access it. Authentication controls access but does not create separate reader profiles, avoiding a multi-user ownership and authorization redesign as part of the Android client.
