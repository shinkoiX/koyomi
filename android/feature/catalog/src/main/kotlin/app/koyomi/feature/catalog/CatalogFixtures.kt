package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.KoyomiCoverPalette

object CatalogFixtures {
    val populated = CatalogUiState(
        books = listOf(
            book(
                id = "moonlit-archive",
                title = "The Moonlit Archive",
                author = "Mina Aoki",
                subtitle = "Chapter 18 · The West Wing",
                palette = KoyomiCoverPalette.Indigo,
                favorite = true,
                progress = 64,
            ),
            book(
                id = "quiet-alchemist",
                title = "A Quiet Alchemist",
                author = "Ren Ishikawa",
                subtitle = "Volume 3 · Chapter 7",
                palette = KoyomiCoverPalette.Forest,
                favorite = true,
                progress = 37,
            ),
            book(
                id = "garden-after-rain",
                title = "The Garden After Rain",
                author = "Aya Mori",
                subtitle = "Chapter 9 · Green Glass",
                palette = KoyomiCoverPalette.Rose,
                favorite = false,
                progress = 82,
            ),
            book(
                id = "paper-constellations",
                title = "Paper Constellations",
                author = "Haruto Seki",
                subtitle = "24 chapters",
                palette = KoyomiCoverPalette.Ink,
                favorite = true,
            ),
            book(
                id = "tea-house",
                title = "The Tea House at the Edge of Summer",
                author = "Noa Fujimoto",
                subtitle = "18 chapters",
                palette = KoyomiCoverPalette.Ochre,
                favorite = false,
            ),
            book(
                id = "glass-harbor",
                title = "Glass Harbor",
                author = "Emi Watanabe",
                subtitle = "Volume 1 of 4",
                palette = KoyomiCoverPalette.Slate,
                favorite = true,
                type = CatalogBookType.Manga,
            ),
            book(
                id = "small-mysteries",
                title = "A Catalogue of Small Mysteries",
                author = "Leo Takahashi",
                subtitle = "31 chapters",
                palette = KoyomiCoverPalette.Clay,
                favorite = false,
            ),
            book(
                id = "winter-orchard",
                title = "The Winter Orchard",
                author = "Sora Endo",
                subtitle = "Volume 2 of 6",
                palette = KoyomiCoverPalette.Walnut,
                favorite = false,
                type = CatalogBookType.Manga,
            ),
        ),
        collections = listOf(
            CatalogCollection(
                id = "light-novels",
                shelfId = "library",
                title = "Light Novels",
                bookCount = 48,
                coverUrls = emptyList(),
                palettes = listOf(
                    KoyomiCoverPalette.Indigo,
                    KoyomiCoverPalette.Rose,
                    KoyomiCoverPalette.Ink,
                    KoyomiCoverPalette.Ochre,
                ),
                sourceType = "upload",
            ),
            CatalogCollection(
                id = "manga",
                shelfId = "library",
                title = "Manga",
                bookCount = 126,
                coverUrls = emptyList(),
                palettes = listOf(
                    KoyomiCoverPalette.Clay,
                    KoyomiCoverPalette.Slate,
                    KoyomiCoverPalette.Forest,
                    KoyomiCoverPalette.Walnut,
                ),
                sourceType = "upload",
            ),
        ),
    )

    private fun book(
        id: String,
        title: String,
        author: String,
        subtitle: String,
        palette: KoyomiCoverPalette,
        favorite: Boolean,
        progress: Int? = null,
        type: CatalogBookType = CatalogBookType.Epub,
    ) = CatalogBook(
        id = id,
        title = title,
        author = author,
        subtitle = subtitle,
        description = "A carefully collected story about memory, place, and the quiet choices that shape a life.",
        type = type,
        coverUrl = "",
        coverThumbnailUrl = "",
        coverPalette = palette,
        isCompleted = false,
        isFavorite = favorite,
        isStandalone = true,
        progress = progress,
    )
}
