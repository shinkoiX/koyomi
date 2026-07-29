package app.koyomi.feature.reader.manga

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerInputScope
import app.koyomi.feature.reader.shouldConsumeReaderTransform

internal suspend fun PointerInputScope.detectReaderPinchGestures(
    onGesture: (
        centroid: Offset,
        pan: Offset,
        zoom: Float,
    ) -> Unit,
) {
    awaitEachGesture {
        awaitFirstDown(requireUnconsumed = false)
        var transformActive = false

        do {
            val event = awaitPointerEvent()
            val pointerCount = event.changes.count { change -> change.pressed }
            transformActive = shouldConsumeReaderTransform(
                pointerCount = pointerCount,
                transformActive = transformActive,
            )

            if (pointerCount >= 2) {
                onGesture(
                    event.calculateCentroid(useCurrent = true),
                    event.calculatePan(),
                    event.calculateZoom(),
                )
            }
            if (transformActive) {
                event.changes.forEach { change -> change.consume() }
            }
        } while (event.changes.any { change -> change.pressed })
    }
}
