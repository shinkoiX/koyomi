package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTextStyles

@Composable
internal fun CatalogGrid(
    title: String,
    subtitle: String?,
    onBack: (() -> Unit)?,
    gridState: LazyGridState,
    content: LazyGridScope.() -> Unit,
) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val columnCount = catalogGridColumnCount(maxWidth)
        LazyVerticalGrid(
            columns = GridCells.Fixed(columnCount),
            state = gridState,
            modifier = Modifier
                .widthIn(max = KoyomiSizes.PageMaxWidth)
                .fillMaxSize(),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = KoyomiSpacing.PageVertical,
            ),
            horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
            verticalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
        ) {
            item(
                key = "title",
                span = { GridItemSpan(maxLineSpan) },
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (onBack != null) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = stringResource(R.string.catalog_back),
                            modifier = Modifier.clickable(onClick = onBack),
                            tint = KoyomiColors.FgTertiary,
                        )
                        Spacer(Modifier.width(16.dp))
                    }
                    Column {
                        Text(
                            text = title,
                            color = KoyomiColors.FgPrimary,
                            style = if (onBack == null) {
                                MaterialTheme.typography.headlineMedium
                            } else {
                                KoyomiTextStyles.Title2Xl
                            },
                        )
                        if (subtitle != null) {
                            Text(
                                text = subtitle,
                                color = KoyomiColors.FgSecondary,
                                style = MaterialTheme.typography.bodyMedium,
                            )
                        }
                    }
                }
            }
            content()
        }
    }
}
