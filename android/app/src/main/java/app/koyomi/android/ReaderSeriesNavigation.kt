package app.koyomi.android

import app.koyomi.android.data.ConnectedServices
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.NextSeriesBookDto
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.resolve
import kotlinx.coroutines.CoroutineScope

internal class ReaderSeriesNavigation(
    private val services: () -> ConnectedServices?,
    private val state: () -> AppUiState,
    private val content: ReaderContentCoordinator,
    private val mangaSettings: (String) -> MangaReaderAppearanceSettings,
    private val select: (String) -> Unit,
) {
    private val history = ArrayDeque<String>()

    fun controller(
        scope: CoroutineScope,
        request: ReaderContentRequest,
        revision: String,
        allowPreload: Boolean,
        viewportWidth: Float,
    ): ReaderSeriesController {
        val connection = services()
        val api = connection?.apiClient
        val source = request.bookId
        fun active() = connection != null && services() === connection &&
            state().reader.request == request && state().selectedBookId == source

        return ReaderSeriesController(
            scope, revision, allowPreload,
            lookup = {
                if (active()) api?.getNextSeriesBook(source)?.takeIf { candidate ->
                    state().catalog.books.any { it.id == candidate.id }
                } else null
            },
            prepare = { target ->
                val id = target.resumePosition?.contentId
                when (request.bookType) {
                    CatalogBookType.Epub -> PreparedBook.Epub(checkNotNull(api).getEpubReader(target.id, id))
                    CatalogBookType.Manga -> {
                        val settings = mangaSettings(target.id)
                        val layout = settings.pageLayoutMode.resolve(viewportWidth)
                        val options = MangaReaderRequestOptions(
                            pageLayout = layout,
                            readingDirection = settings.pageTurnDirection,
                            includeCoverInDoublePage = settings.doublePageIncludesCover && layout == MangaResolvedPageLayout.Double,
                        )
                        PreparedBook.Manga(checkNotNull(api).getMangaReader(target.id, id, options), options)
                    }
                }
            },
            finishBook = { end -> active() && content.finishBook(end) && active() },
            open = { next, prepared, end ->
                check(state().catalog.books.any { it.id == next.id })
                open(next, prepared)
                history.addLast(end.bookId)
            },
        )
    }

    private fun open(next: NextSeriesBookDto, prepared: PreparedBook) {
        select(next.id)
        val book = checkNotNull(state().selectedBookSnapshot)
        content.open(
            bookId = next.id,
            bookType = book.type,
            contentId = next.resumePosition?.contentId,
            mangaOptions = (prepared as? PreparedBook.Manga)?.options ?: DefaultMangaReaderRequestOptions,
            restorePosition = next.resumePosition,
            prepared = prepared,
            progressVersion = next.progress?.updatedAt,
        )
    }

    fun back(): Boolean {
        while (history.isNotEmpty()) {
            val id = history.removeLast()
            val book = state().catalog.books.find { it.id == id } ?: continue
            select(book.id)
            content.open(book.id, book.type, null)
            return true
        }
        return false
    }

    fun clear() = history.clear()
}
