package app.koyomi.feature.home

import app.koyomi.core.designsystem.KoyomiCoverPalette

object HomeFixtures {
    val populated = HomeUiState(
        shelves = listOf(
            HomeShelf(
                id = "light-novels",
                name = "Light Novels",
                bookCount = 48,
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
                coverPalette = KoyomiCoverPalette.Indigo,
            ),
            HomeReadingBook(
                id = "quiet-alchemist",
                title = "A Quiet Alchemist",
                author = "Ren Ishikawa",
                chapter = "Volume 3 · Chapter 7",
                lastRead = "Yesterday",
                progress = 37,
                coverPalette = KoyomiCoverPalette.Forest,
            ),
            HomeReadingBook(
                id = "garden-after-rain",
                title = "The Garden After Rain",
                author = "Aya Mori",
                chapter = "Chapter 9 · Green Glass",
                lastRead = "3 days ago",
                progress = 82,
                coverPalette = KoyomiCoverPalette.Rose,
            ),
        ),
        recentlyAdded = listOf(
            HomeRecentBook(
                id = "paper-constellations",
                title = "Paper Constellations",
                author = "Haruto Seki",
                added = "Today",
                coverPalette = KoyomiCoverPalette.Ink,
            ),
            HomeRecentBook(
                id = "tea-house",
                title = "The Tea House at the Edge of Summer",
                author = "Noa Fujimoto",
                added = "Yesterday",
                coverPalette = KoyomiCoverPalette.Ochre,
            ),
            HomeRecentBook(
                id = "glass-harbor",
                title = "Glass Harbor",
                author = "Emi Watanabe",
                added = "2 days ago",
                coverPalette = KoyomiCoverPalette.Slate,
            ),
            HomeRecentBook(
                id = "small-mysteries",
                title = "A Catalogue of Small Mysteries",
                author = "Leo Takahashi",
                added = "4 days ago",
                coverPalette = KoyomiCoverPalette.Clay,
            ),
        ),
    )
}
