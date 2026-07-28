package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

data class CatalogSearchUiState(
    val isOpen: Boolean = false,
    val query: String = "",
    val results: List<CatalogBook> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null,
)

internal class CatalogSearchCoordinator(
    private val scope: CoroutineScope,
    private val searchBooks: suspend (String) -> List<CatalogBook>,
    private val onStateChange: (CatalogSearchUiState) -> Unit,
) {
    private var state = CatalogSearchUiState()
    private var searchJob: Job? = null
    private var requestId = 0

    fun open() {
        searchJob?.cancel()
        requestId += 1
        publish(CatalogSearchUiState(isOpen = true))
    }

    fun close() {
        searchJob?.cancel()
        requestId += 1
        publish(CatalogSearchUiState())
    }

    fun updateQuery(query: String) {
        searchJob?.cancel()
        requestId += 1
        val currentRequestId = requestId
        val normalizedQuery = query.trim()
        val canSearch = normalizedQuery.length >= 2
        publish(
            state.copy(
                query = query,
                results = emptyList(),
                isLoading = canSearch,
                error = null,
            ),
        )
        if (!canSearch) return

        searchJob = scope.launch {
            try {
                delay(250)
                val results = searchBooks(normalizedQuery)
                if (requestId == currentRequestId) {
                    publish(state.copy(results = results, isLoading = false))
                }
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                if (requestId == currentRequestId) {
                    publish(
                        state.copy(
                            results = emptyList(),
                            isLoading = false,
                            error = "Search is unavailable. Please try again.",
                        ),
                    )
                }
            }
        }
    }

    private fun publish(nextState: CatalogSearchUiState) {
        state = nextState
        onStateChange(nextState)
    }
}
