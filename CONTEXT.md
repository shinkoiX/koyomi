# Koyomi

Koyomi is a personal reading system that manages a library and delivers books to reading clients.

## Language

**Android Reading Client**:
The native Android client focused on discovering, downloading, and reading books, including offline use. It complements the Web Management Client rather than replacing it.
_Avoid_: Android admin app, Web replacement

**Web Management Client**:
The existing Web client that owns library administration workflows such as shelf setup, scanning, uploads, metadata maintenance, and plugin configuration.
_Avoid_: Legacy client, temporary client

**Server Instance**:
A distinct Koyomi backend and the library namespace it owns. Content and reading state from different server instances never implicitly mix.
_Avoid_: Account, library URL

**Home Server**:
A self-hosted Koyomi server intended for use on a trusted household network, where public HTTPS infrastructure may not be available.
_Avoid_: Development server, cloud requirement

**Library Cache**:
A replaceable local projection of server-owned catalog information used to browse the library without a connection. It may be refreshed or reclaimed without deleting a user-owned book.
_Avoid_: Downloaded library, offline book

**Offline Copy**:
A complete book or manga volume that the reader explicitly keeps on a device for offline reading. It remains until the reader removes it, accepts replacement by a newer content revision, or receives the source content's terminal tombstone.
_Avoid_: Cache, temporary download

**Personal Reading State**:
Reader-owned state that follows reading activity across devices, including progress, favorites, completion, manga volume completion, and reading appearance preferences.
_Avoid_: Library metadata, device cache settings

**Manga Volume**:
A unit of a manga book that can be opened, downloaded, and marked complete independently. A volume can contain several chapters.
_Avoid_: Chapter, page

**Book Series**:
An ordered set of related works that readers can browse together. A series can span separately cataloged books or the volumes of one manga book.
_Avoid_: Shelf, folder, collection

**Chapter**:
A named section of a story that readers can navigate to directly. Its number can recur in different volumes of the same book.
_Avoid_: Volume, file

**Source Page**:
One page in the original reading order of a manga volume. A reading layout can split a source page into two views or show two source pages together.
_Avoid_: Screen, display page

**Metadata Sidecar**:
An optional companion file that supplies catalog details or a table of contents for a book or volume. It travels with the source and contains no personal reading state.
_Avoid_: Reading history, offline copy

**Reading Position**:
The reader's location within one specific content revision. Positions from different revisions coexist and are not assumed to identify equivalent content.
_Avoid_: Revision-independent progress

**Reader**:
The single person whose personal reading state belongs to a server instance, regardless of which authenticated session or device accesses it.
_Avoid_: Authenticated username, device profile

**Content Tombstone**:
A terminal record that a server-owned book or shelf entity no longer exists. Personal reading state cannot revive or modify that deleted entity.
_Avoid_: Unfavorite, incomplete, remove offline copy
