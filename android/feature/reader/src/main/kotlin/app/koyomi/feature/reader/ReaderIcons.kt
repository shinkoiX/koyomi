package app.koyomi.feature.reader

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

/**
 * Reader-owned vectors that mirror the Lucide glyphs used by the web reader.
 *
 * Keeping the shared product actions here prevents the Android Material icon set
 * from silently changing their meaning or silhouette.
 */
internal object ReaderIcons {
    val AlertCircle = lucideIcon(
        name = "AlertCircle",
        circlePath(centerX = 12f, centerY = 12f, radius = 10f),
        "M12 8v4",
        "M12 16h.01",
    )

    val ArrowLeft = lucideIcon(
        name = "ArrowLeft",
        "m12 19-7-7 7-7",
        "M19 12H5",
    )

    val Bot = lucideIcon(
        name = "Bot",
        "M12 8V4H8",
        roundedRectPath(x = 4f, y = 8f, width = 16f, height = 12f, radius = 2f),
        "M2 14h2",
        "M20 14h2",
        "M15 13v2",
        "M9 13v2",
    )

    val Check = lucideIcon(
        name = "Check",
        "M20 6 9 17l-5-5",
    )

    val ChevronDown = lucideIcon(
        name = "ChevronDown",
        "m6 9 6 6 6-6",
    )

    val ChevronRight = lucideIcon(
        name = "ChevronRight",
        "m9 18 6-6-6-6",
    )

    val ChevronUp = lucideIcon(
        name = "ChevronUp",
        "m18 15-6-6-6 6",
    )

    val Close = lucideIcon(
        name = "Close",
        "M18 6 6 18",
        "m6 6 12 12",
    )

    val Copy = lucideIcon(
        name = "Copy",
        roundedRectPath(x = 8f, y = 8f, width = 14f, height = 14f, radius = 2f),
        "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
    )

    val ExternalLink = lucideIcon(
        name = "ExternalLink",
        "M15 3h6v6",
        "M10 14 21 3",
        "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
    )

    val Languages = lucideIcon(
        name = "Languages",
        "m5 8 6 6",
        "m4 14 6-6 2-3",
        "M2 5h12",
        "M7 2h1",
        "m22 22-5-10-5 10",
        "M14 18h6",
    )

    val List = lucideIcon(
        name = "List",
        "M3 5h.01",
        "M3 12h.01",
        "M3 19h.01",
        "M8 5h13",
        "M8 12h13",
        "M8 19h13",
    )

    val Lock = lucideIcon(
        name = "Lock",
        roundedRectPath(x = 3f, y = 11f, width = 18f, height = 11f, radius = 2f),
        "M7 11V7a5 5 0 0 1 10 0v4",
    )

    val LockOpen = lucideIcon(
        name = "LockOpen",
        roundedRectPath(x = 3f, y = 11f, width = 18f, height = 11f, radius = 2f),
        "M7 11V7a5 5 0 0 1 9.9-1",
    )

    val RotateCounterClockwise = lucideIcon(
        name = "RotateCounterClockwise",
        "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",
        "M3 3v5h5",
    )

    val Search = lucideIcon(
        name = "Search",
        "m21 21-4.34-4.34",
        circlePath(centerX = 11f, centerY = 11f, radius = 8f),
    )

    val Settings = lucideIcon(
        name = "Settings",
        "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 " +
            "2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 " +
            "4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 " +
            "0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 " +
            "0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915",
        circlePath(centerX = 12f, centerY = 12f, radius = 3f),
    )

    val Share = lucideIcon(
        name = "Share",
        circlePath(centerX = 18f, centerY = 5f, radius = 3f),
        circlePath(centerX = 6f, centerY = 12f, radius = 3f),
        circlePath(centerX = 18f, centerY = 19f, radius = 3f),
        "M8.59 13.51 15.42 17.49",
        "M15.41 6.51 8.59 10.49",
    )
}

private val ReaderIconStroke = SolidColor(Color.Black)

private fun lucideIcon(
    name: String,
    vararg pathData: String,
): ImageVector = ImageVector.Builder(
    name = name,
    defaultWidth = 24.dp,
    defaultHeight = 24.dp,
    viewportWidth = 24f,
    viewportHeight = 24f,
).apply {
    pathData.forEach { data ->
        addPath(
            pathData = PathParser().parsePathString(data).toNodes(),
            fill = null,
            stroke = ReaderIconStroke,
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        )
    }
}.build()

private fun circlePath(
    centerX: Float,
    centerY: Float,
    radius: Float,
): String = "M${centerX + radius} $centerY" +
    "a$radius $radius 0 1 1 ${-2f * radius} 0" +
    "a$radius $radius 0 1 1 ${2f * radius} 0"

private fun roundedRectPath(
    x: Float,
    y: Float,
    width: Float,
    height: Float,
    radius: Float,
): String = "M${x + radius} $y" +
    "h${width - 2f * radius}" +
    "a$radius $radius 0 0 1 $radius $radius" +
    "v${height - 2f * radius}" +
    "a$radius $radius 0 0 1 ${-radius} $radius" +
    "H${x + radius}" +
    "a$radius $radius 0 0 1 ${-radius} ${-radius}" +
    "V${y + radius}" +
    "a$radius $radius 0 0 1 $radius ${-radius}z"
