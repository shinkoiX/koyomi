package app.koyomi.shared.network

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class CompatibilityDto(
    val authMode: String,
    val capabilities: List<String>,
    val minimumClientProtocolVersion: Int,
    val protocolVersion: Int,
    val serverTime: String,
)

@Serializable
data class AuthSessionDto(
    val displayName: String,
    val expiresAt: String,
    val issuedAt: String,
    val signedInAt: String,
    val username: String,
)

@Serializable
data class MobileAuthDto(
    val accessToken: String,
    val session: AuthSessionDto,
)

@Serializable
data class AuthSessionEnvelopeDto(
    val session: AuthSessionDto,
)

@Serializable
data class LogoutDto(
    val redirectTo: String,
)

@Serializable
data class NotificationDto(
    val id: String,
    val type: String,
    val severity: String,
    val title: String,
    val message: String,
    val readAt: String,
    val createdAt: String,
    val expiresAt: String,
)

@Serializable
data class NotificationsDto(
    val notifications: List<NotificationDto>,
    val unreadCount: Int,
)

@Serializable
data class ErrorDto(val error: String)

@Serializable
data class ShelfDto(
    val id: String,
    val name: String,
    val bookType: String,
)

@Serializable
data class VolumeInfoDto(
    val number: Double? = null,
    val title: String? = null,
    val subtitle: String? = null,
)

@Serializable
data class CatalogBookDto(
    val id: String,
    val shelfId: String,
    val bookType: String,
    val isCompleted: Boolean,
    val isFavorite: Boolean,
    val title: String,
    val author: String,
    val cover: String,
    val coverThumbnail: String? = null,
    val description: String? = null,
    val publisher: String? = null,
    val language: String? = null,
    val publishedAt: String? = null,
    val isbn: String? = null,
    val serialUrl: String? = null,
    val serialStartedAt: String? = null,
    val serialUpdatedAt: String? = null,
    val subjects: List<String> = emptyList(),
    val progress: Int? = null,
    val chapter: String? = null,
    val lastRead: String? = null,
    val volume: VolumeInfoDto? = null,
)

@Serializable
data class CurrentReadingBookDto(
    val id: String,
)

@Serializable
data class CollectionDto(
    val id: String,
    val name: String,
    val bookCount: Int,
    val cover: String,
    val covers: List<String>,
    val sourceType: String,
)

@Serializable
data class RecentCatalogBookDto(
    val id: String,
    val added: String,
)

@Serializable
data class ShelfCardDto(
    val id: String,
    val name: String,
    val bookType: String,
    val cover: String,
    val covers: List<String>,
    val count: Int,
)

@Serializable
data class LibraryCatalogDto(
    val shelves: List<ShelfDto>,
    val shelfCards: List<ShelfCardDto>,
    val shelfBooksByShelfId: Map<String, List<CatalogBookDto>>,
    val shelfCollectionBookIdsByShelfId: Map<String, Map<String, List<String>>>,
    val shelfCollectionsByShelfId: Map<String, List<CollectionDto>>,
    val shelfStandaloneBooksByShelfId: Map<String, List<CatalogBookDto>>,
    val currentlyReading: CatalogBookDto? = null,
    val recentlyReading: List<CatalogBookDto>,
    val recentlyAdded: List<RecentCatalogBookDto>,
)

@Serializable
data class NavigationEntryDto(
    val chapterId: String,
    val title: String,
    val index: Int,
    val side: String? = null,
)

@Serializable
data class NextSeriesBookDto(
    val id: String,
    val title: String,
    val volume: VolumeInfoDto? = null,
    val contentRevision: String,
    val sourceRevision: String,
    val isCompleted: Boolean,
    val progress: ReadingProgressDto? = null,
    val resumeChapterTitle: String? = null,
)

@Serializable
data class SeriesResumeTargetDto(
    val requestedBookId: String,
    val targetBookId: String,
    val changed: Boolean,
    val progress: ReadingProgressDto? = null,
)

@Serializable
data class SeriesBookDto(
    val id: String,
    val title: String,
    val coverThumbnail: String,
    val position: Double? = null,
    val volume: VolumeInfoDto? = null,
)

@Serializable
data class VolumeMetadataDto(
    val title: String? = null,
    val author: String? = null,
    val description: String? = null,
)

@Serializable
data class ReaderChapterDto(
    val coverThumbnail: String? = null,
    val id: String,
    val isCompleted: Boolean = false,
    val majorTitle: String? = null,
    val title: String,
    val order: Int,
    val pageCount: Int? = null,
    val navigation: List<NavigationEntryDto> = emptyList(),
    val metadata: VolumeMetadataDto? = null,
    val volume: VolumeInfoDto? = null,
)

@Serializable
data class BookChaptersDto(
    val bookId: String,
    val chapters: List<ReaderChapterDto>,
    val currentVolumeId: String? = null,
    val currentPageIndex: Int? = null,
    val navigation: List<NavigationEntryDto>? = null,
    val series: List<SeriesBookDto> = emptyList(),
)

@Serializable
data class EpubReaderDto(
    val bookId: String,
    val contentRevision: String,
    val title: String,
    val author: String,
    val chapters: List<ReaderChapterDto>,
    val selectedChapterId: String,
    val selectedChapterTitle: String,
    val chapterParagraphs: List<String>,
    /** The book's stylesheet scoped to the reader content; null from servers that predate it. */
    val bookStylesheet: String? = null,
    val navigation: List<NavigationEntryDto>? = null,
    val series: List<SeriesBookDto> = emptyList(),
)

@Serializable
data class EpubChapterContentDto(
    val chapterId: String,
    val chapterParagraphs: List<String>,
    val chapterTitle: String,
)

@Serializable
data class EpubReaderChaptersDto(
    val author: String,
    val bookId: String,
    val chapterContents: List<EpubChapterContentDto>,
    val chapters: List<ReaderChapterDto>,
    val contentRevision: String,
    val title: String,
    val bookStylesheet: String? = null,
    val navigation: List<NavigationEntryDto>? = null,
)

@Serializable
data class ReaderChapterBatchRequestDto(
    val chapterIds: List<String>,
)

@Serializable
data class MangaPageCropDto(
    val height: Int,
    val left: Int,
    val top: Int,
    val width: Int,
)

@Serializable
data class MangaPagePartDto(
    val crop: MangaPageCropDto? = null,
    val height: Int,
    val imageUrl: String,
    val width: Int,
)

@Serializable
data class MangaPageDto(
    val height: Int,
    val imageUrl: String,
    val index: Int,
    val parts: List<MangaPagePartDto> = emptyList(),
    val sourcePageIndexes: List<Int>,
    val width: Int,
)

@Serializable
data class MangaReaderDto(
    val author: String,
    val bookId: String,
    val contentRevision: String,
    val pages: List<MangaPageDto>,
    val selectedVolumeId: String,
    val selectedVolumeTitle: String,
    val series: List<SeriesBookDto> = emptyList(),
    val title: String,
    val volumes: List<ReaderChapterDto>,
)

@Serializable
data class ReadingProgressDto(
    val bookId: String,
    val chapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphIndex: Int,
    val paragraphOffsetPx: Float,
    val chapterProgress: Float,
    val bookProgress: Float,
    val updatedAt: String,
)

@Serializable
data class UpdateReadingProgressRequestDto(
    val chapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphIndex: Int,
    val paragraphOffsetPx: Float,
    val chapterProgress: Float,
    val bookProgress: Float,
    val expectedUpdatedAt: JsonElement,
)
