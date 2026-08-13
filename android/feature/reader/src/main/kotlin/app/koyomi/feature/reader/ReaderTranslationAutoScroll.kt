package app.koyomi.feature.reader

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll

internal class ReaderTranslationAutoFollowModel {
    var isEnabled by mutableStateOf(true)
        private set

    private var previousTextLength = 0

    fun onTranslationChanged(textLength: Int, isStreaming: Boolean) {
        if (isStreaming && textLength < previousTextLength) isEnabled = true
        previousTextLength = textLength
    }

    fun onUserScroll() {
        isEnabled = false
    }
}

internal data class ReaderTranslationAutoScrollState(
    val scrollState: ScrollState,
    val nestedScrollConnection: NestedScrollConnection,
)

@Composable
internal fun rememberReaderTranslationAutoScrollState(
    text: String,
    isStreaming: Boolean,
): ReaderTranslationAutoScrollState {
    val scrollState = rememberScrollState()
    val autoFollowModel = remember { ReaderTranslationAutoFollowModel() }
    val nestedScrollConnection = remember {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                if (source == NestedScrollSource.UserInput && available.y != 0f) {
                    autoFollowModel.onUserScroll()
                }
                return Offset.Zero
            }
        }
    }

    LaunchedEffect(text.length, isStreaming) {
        autoFollowModel.onTranslationChanged(text.length, isStreaming)
    }
    LaunchedEffect(scrollState.maxValue, autoFollowModel.isEnabled) {
        if (
            autoFollowModel.isEnabled &&
            scrollState.value != scrollState.maxValue
        ) {
            scrollState.scrollTo(scrollState.maxValue)
        }
    }

    return remember(scrollState, nestedScrollConnection) {
        ReaderTranslationAutoScrollState(scrollState, nestedScrollConnection)
    }
}

internal fun Modifier.readerTranslationAutoScroll(
    state: ReaderTranslationAutoScrollState,
): Modifier =
    nestedScroll(state.nestedScrollConnection)
        .verticalScroll(state.scrollState)
