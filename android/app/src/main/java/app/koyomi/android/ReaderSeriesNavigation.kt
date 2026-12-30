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
        direction: ReaderSeriesDirection,
        request: ReaderContentRequest,
        revision: String,
        allowPreload: Boolean,
        viewportWidth: Float,
    ): ReaderSeriesController {
        val connection = services()
        val api = connection?.apiClient
        val source = request.bookId
        val isPrevious = direction == ReaderSeriesDirection.Previous
        fun active() = connection != null && services() === connection &&
            state().reader.request == request && state().selectedBookId == source

        return ReaderSeriesController(
            scope = scope,
            direction = direction,
            revision = revision,
            allowPreload = allowPreload,
            lookup = {
                if (!active()) return@ReaderSeriesController null
                val candidate = if (isPrevious) {
                    api?.getPreviousSeriesBook(source)
                } else {
                    api?.getNextSeriesBook(source)
                }
                candidate?.takeIf { target ->
                    state().catalog.books.any { it.id == target.id }
                }
            },
            prepare = { target ->
                val id = target.resumePosition?.contentId
                when (request.bookType) {
                    CatalogBookType.Epub -> PreparedBook.Epub(
                        checkNotNull(api).getEpubReader(target.id, id),
                    )
                    CatalogBookType.Manga -> {
                        val settings = mangaSettings(target.id)
                        val layout = settings.pageLayoutMode.resolve(viewportWidth)
                        val options = MangaReaderRequestOptions(
                            pageLayout = layout,
                            readingDirection = settings.pageTurnDirection,
                            includeCoverInDoublePage = settings.doublePageIncludesCover && layout == MangaResolvedPageLayout.Double,
                        )
                        PreparedBook.Manga(
                            checkNotNull(api).getMangaReader(target.id, id, options),
                            options,
                        )
                    }
                }
            },
            finishBook = { end ->
                if (isPrevious) {
                    if (!active()) return@ReaderSeriesController false
                    content.flushProgress()
                    active()
                } else {
                    active() && content.finishBook(end) && active()
                }
            },
            open = { target, prepared, currentPosition ->
                check(state().catalog.books.any { it.id == target.id })
                open(target, prepared)
                history.addLast(currentPosition.bookId)
            },
        )
    }

    private fun open(target: NextSeriesBookDto, prepared: PreparedBook) {
        select(target.id)
        val book = checkNotNull(state().selectedBookSnapshot)
        content.open(
            bookId = target.id,
            bookType = book.type,
            contentId = target.resumePosition?.contentId,
            mangaOptions = (prepared as? PreparedBook.Manga)?.options ?: DefaultMangaReaderRequestOptions,
            restorePosition = target.resumePosition,
            prepared = prepared,
            progressVersion = target.progress?.updatedAt,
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
