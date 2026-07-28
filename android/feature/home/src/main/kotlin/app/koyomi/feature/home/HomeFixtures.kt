package app.koyomi.feature.home

import app.koyomi.core.designsystem.KoyomiCoverPalette

object HomeFixtures {
    val populated = HomeUiState(
        shelves = listOf(
            HomeShelf(
                id = "light-novels",
                name = "Light Novels",
                bookCount = 48,
                coverUrls = emptyList(),
                covers = listOf(
                    KoyomiCoverPalette.Indigo,
                    KoyomiCoverPalette.Rose,
                    KoyomiCoverPalette.Ink,
                    KoyomiCoverPalette.Ochre,
                ),
            ),
            HomeShelf(
                id = "manga",
                name = "Manga",
                bookCount = 126,
                coverUrls = emptyList(),
                covers = listOf(
                    KoyomiCoverPalette.Clay,
                    KoyomiCoverPalette.Slate,
                    KoyomiCoverPalette.Forest,
                    KoyomiCoverPalette.Walnut,
                ),
            ),
            HomeShelf(
                id = "literature",
                name = "Literature",
                bookCount = 32,
                coverUrls = emptyList(),
                covers = listOf(
                    KoyomiCoverPalette.Walnut,
                    KoyomiCoverPalette.Ink,
                    KoyomiCoverPalette.Rose,
                    KoyomiCoverPalette.Forest,
                ),
            ),
            HomeShelf(
                id = "reference",
                name = "Reference",
                bookCount = 19,
                coverUrls = emptyList(),
                covers = listOf(
                    KoyomiCoverPalette.Forest,
                    KoyomiCoverPalette.Ochre,
                    KoyomiCoverPalette.Indigo,
                    KoyomiCoverPalette.Slate,
                ),
            ),
        ),
        readingBooks = listOf(
            HomeReadingBook(
                id = "moonlit-archive",
                title = "The Moonlit Archive",
                author = "Mina Aoki",
                chapter = "Chapter 18 · The West Wing",
                lastRead = "12 minutes ago",
                progress = 64,
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Indigo,
                isCompleted = false,
                isFavorite = true,
                isManga = false,
            ),
            HomeReadingBook(
                id = "quiet-alchemist",
                title = "A Quiet Alchemist",
                author = "Ren Ishikawa",
                chapter = "Volume 3 · Chapter 7",
                lastRead = "Yesterday",
                progress = 37,
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Forest,
                isCompleted = false,
                isFavorite = true,
                isManga = false,
            ),
            HomeReadingBook(
                id = "garden-after-rain",
                title = "The Garden After Rain",
                author = "Aya Mori",
                chapter = "Chapter 9 · Green Glass",
                lastRead = "3 days ago",
                progress = 82,
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Rose,
                isCompleted = false,
                isFavorite = false,
                isManga = false,
            ),
        ),
        recentlyAdded = listOf(
            HomeRecentBook(
                id = "paper-constellations",
                title = "Paper Constellations",
                author = "Haruto Seki",
                added = "Today",
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Ink,
            ),
            HomeRecentBook(
                id = "tea-house",
                title = "The Tea House at the Edge of Summer",
                author = "Noa Fujimoto",
                added = "Yesterday",
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Ochre,
            ),
            HomeRecentBook(
                id = "glass-harbor",
                title = "Glass Harbor",
                author = "Emi Watanabe",
                added = "2 days ago",
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Slate,
            ),
            HomeRecentBook(
                id = "small-mysteries",
                title = "A Catalogue of Small Mysteries",
                author = "Leo Takahashi",
                added = "4 days ago",
                coverUrl = "",
                coverPalette = KoyomiCoverPalette.Clay,
            ),
        ),
    )
}
