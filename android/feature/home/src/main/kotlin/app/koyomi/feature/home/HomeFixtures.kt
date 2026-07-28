package app.koyomi.feature.home

object HomeFixtures {
    val populated = HomeUiState(
        shelves = listOf(
            HomeShelf(
                id = "light-novels",
                name = "Light Novels",
                bookCount = 48,
                covers = listOf(
                    CoverPalette.Indigo,
                    CoverPalette.Rose,
                    CoverPalette.Ink,
                    CoverPalette.Ochre,
                ),
            ),
            HomeShelf(
                id = "manga",
                name = "Manga",
                bookCount = 126,
                covers = listOf(
                    CoverPalette.Clay,
                    CoverPalette.Slate,
                    CoverPalette.Forest,
                    CoverPalette.Walnut,
                ),
            ),
            HomeShelf(
                id = "literature",
                name = "Literature",
                bookCount = 32,
                covers = listOf(
                    CoverPalette.Walnut,
                    CoverPalette.Ink,
                    CoverPalette.Rose,
                    CoverPalette.Forest,
                ),
            ),
            HomeShelf(
                id = "reference",
                name = "Reference",
                bookCount = 19,
                covers = listOf(
                    CoverPalette.Forest,
                    CoverPalette.Ochre,
                    CoverPalette.Indigo,
                    CoverPalette.Slate,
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
                coverPalette = CoverPalette.Indigo,
            ),
            HomeReadingBook(
                id = "quiet-alchemist",
                title = "A Quiet Alchemist",
                author = "Ren Ishikawa",
                chapter = "Volume 3 · Chapter 7",
                lastRead = "Yesterday",
                progress = 37,
                coverPalette = CoverPalette.Forest,
            ),
            HomeReadingBook(
                id = "garden-after-rain",
                title = "The Garden After Rain",
                author = "Aya Mori",
                chapter = "Chapter 9 · Green Glass",
                lastRead = "3 days ago",
                progress = 82,
                coverPalette = CoverPalette.Rose,
            ),
        ),
        recentlyAdded = listOf(
            HomeRecentBook(
                id = "paper-constellations",
                title = "Paper Constellations",
                author = "Haruto Seki",
                added = "Today",
                coverPalette = CoverPalette.Ink,
            ),
            HomeRecentBook(
                id = "tea-house",
                title = "The Tea House at the Edge of Summer",
                author = "Noa Fujimoto",
                added = "Yesterday",
                coverPalette = CoverPalette.Ochre,
            ),
            HomeRecentBook(
                id = "glass-harbor",
                title = "Glass Harbor",
                author = "Emi Watanabe",
                added = "2 days ago",
                coverPalette = CoverPalette.Slate,
            ),
            HomeRecentBook(
                id = "small-mysteries",
                title = "A Catalogue of Small Mysteries",
                author = "Leo Takahashi",
                added = "4 days ago",
                coverPalette = CoverPalette.Clay,
            ),
        ),
    )
}
