package app.koyomi.feature.reader.manga

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.MangaSpread
import app.koyomi.shared.reader.nextMangaSpreadIndex
import app.koyomi.shared.reader.resolveMangaSpreads
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

private const val NormalPageCount = 24
private const val StressPageCount = 500

data class MangaReaderUiState(
    val title: String = "Glass Harbor",
    val contentRevision: String = "local-risk-fixture",
    val onlinePageCount: Int? = null,
    val readingMode: MangaReadingMode = MangaReadingMode.PageTurn,
    val pageLayout: MangaPageLayout = MangaPageLayout.Adaptive,
    val readingDirection: MangaReadingDirection = MangaReadingDirection.RightToLeft,
    val includeCoverInDoublePage: Boolean = false,
    val isLandscape: Boolean = false,
    val isStressPublication: Boolean = false,
    val spreads: List<MangaSpread> = buildMangaSpreads(
        pageCount = NormalPageCount,
        pageLayout = MangaPageLayout.Adaptive,
        readingDirection = MangaReadingDirection.RightToLeft,
        includeCoverInDoublePage = false,
        isLandscape = false,
    ),
    val spreadIndex: Int = 0,
    val isSettingsOpen: Boolean = false,
) {
    val pageCount: Int
        get() = onlinePageCount ?: if (isStressPublication) StressPageCount else NormalPageCount
}

class MangaReaderViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(MangaReaderUiState())
    val state = mutableState.asStateFlow()

    fun setPublication(publication: MangaPublication?) {
        if (publication == null) return
        mutableState.update { current ->
            current.copy(
                title = publication.title,
                contentRevision = publication.contentRevision,
                onlinePageCount = publication.pageCount,
                spreads = buildMangaSpreads(
                    pageCount = publication.pageCount,
                    pageLayout = current.pageLayout,
                    readingDirection = current.readingDirection,
                    includeCoverInDoublePage = current.includeCoverInDoublePage,
                    isLandscape = current.isLandscape,
                ),
                spreadIndex = 0,
            )
        }
    }

    fun setReadingMode(readingMode: MangaReadingMode) {
        mutableState.update { current -> current.copy(readingMode = readingMode) }
    }

    fun setPageLayout(pageLayout: MangaPageLayout) {
        updateLayout { current -> current.copy(pageLayout = pageLayout) }
    }

    fun setReadingDirection(readingDirection: MangaReadingDirection) {
        updateLayout { current -> current.copy(readingDirection = readingDirection) }
    }

    fun setIncludeCoverInDoublePage(include: Boolean) {
        updateLayout { current -> current.copy(includeCoverInDoublePage = include) }
    }

    fun setLandscape(isLandscape: Boolean) {
        if (mutableState.value.isLandscape == isLandscape) return
        updateLayout { current -> current.copy(isLandscape = isLandscape) }
    }

    fun toggleStressPublication() {
        updateLayout { current ->
            current.copy(isStressPublication = !current.isStressPublication)
        }
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun previousSpread() = moveBy(-1)

    fun nextSpread() = moveBy(1)

    fun goToSpread(index: Int) {
        mutableState.update { current ->
            current.copy(
                spreadIndex = nextMangaSpreadIndex(
                    current = index,
                    spreadCount = current.spreads.size,
                    delta = 0,
                ),
            )
        }
    }

    private fun moveBy(delta: Int) {
        mutableState.update { current ->
            current.copy(
                spreadIndex = nextMangaSpreadIndex(
                    current = current.spreadIndex,
                    spreadCount = current.spreads.size,
                    delta = delta,
                ),
            )
        }
    }

    private fun updateLayout(transform: (MangaReaderUiState) -> MangaReaderUiState) {
        mutableState.update { current ->
            val updated = transform(current)
            updated.copy(
                spreads = buildMangaSpreads(
                    pageCount = updated.pageCount,
                    pageLayout = updated.pageLayout,
                    readingDirection = updated.readingDirection,
                    includeCoverInDoublePage = updated.includeCoverInDoublePage,
                    isLandscape = updated.isLandscape,
                ),
                spreadIndex = 0,
            )
        }
    }
}

private fun buildMangaSpreads(
    pageCount: Int,
    pageLayout: MangaPageLayout,
    readingDirection: MangaReadingDirection,
    includeCoverInDoublePage: Boolean,
    isLandscape: Boolean,
): List<MangaSpread> = resolveMangaSpreads(
    pages = List(pageCount) { index ->
        MangaPage(
            index = index,
            label = if (index == 0) "Cover" else "Page ${index + 1}",
            aspectRatio = if (index % 11 == 0 && index > 0) 1.42f else 0.69f,
        )
    },
    layout = pageLayout,
    direction = readingDirection,
    includeCoverInDoublePage = includeCoverInDoublePage,
    isLandscape = isLandscape,
)
