# Logout locks data while server removal deletes it

Logging out clears credentials and locks access to that server's retained local data, while allowing offline copies and pending mutations to remain for reuse and submission after reauthentication unless the reader chooses deletion. The app discloses unsynchronized work before destructive removal. Removing the server configuration deletes its cache, pending mutations, and offline copies, giving logout and local data destruction distinct meanings.
