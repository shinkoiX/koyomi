package app.koyomi.android.data

import android.content.Context
import app.koyomi.shared.reader.EpubBookAppearanceOverride
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaBookAppearanceOverride
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderBookAppearanceOverrides
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

class ReaderBookAppearanceStore(context: Context) {
    private val preferences = context.getSharedPreferences(
        "reader_appearance_overrides",
        Context.MODE_PRIVATE,
    )
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    fun readEpub(bookKey: String): EpubBookAppearanceOverride? =
        read().epubByBookKey[bookKey]

    fun writeEpub(bookKey: String, override: EpubBookAppearanceOverride?) {
        val current = read()
        write(
            current.copy(
                epubByBookKey = if (override == null || override.keys.isEmpty()) {
                    current.epubByBookKey - bookKey
                } else {
                    current.epubByBookKey + (bookKey to override)
                },
            ),
        )
    }

    fun readManga(bookKey: String): MangaBookAppearanceOverride? =
        read().mangaByBookKey[bookKey]

    fun writeManga(bookKey: String, override: MangaBookAppearanceOverride?) {
        val current = read()
        write(
            current.copy(
                mangaByBookKey = if (override == null || override.keys.isEmpty()) {
                    current.mangaByBookKey - bookKey
                } else {
                    current.mangaByBookKey + (bookKey to override)
                },
            ),
        )
    }

    fun readEffectiveEpub(bookKey: String): EpubReaderAppearanceSettings? =
        preferences.getString(EffectiveEpubStateKey, null)
            ?.let { json.decodeFromString<CachedEffectiveEpubAppearance>(it) }
            ?.takeIf { it.bookKey == bookKey }
            ?.settings

    fun writeEffectiveEpub(bookKey: String, settings: EpubReaderAppearanceSettings) {
        preferences.edit()
            .putString(
                EffectiveEpubStateKey,
                json.encodeToString(CachedEffectiveEpubAppearance(bookKey, settings)),
            )
            .apply()
    }

    fun clearEffectiveEpub() {
        preferences.edit().remove(EffectiveEpubStateKey).apply()
    }

    fun readEffectiveManga(bookKey: String): MangaReaderAppearanceSettings? =
        preferences.getString(EffectiveMangaStateKey, null)
            ?.let { runCatching { json.decodeFromString<CachedEffectiveMangaAppearance>(it) }.getOrNull() }
            ?.takeIf { it.bookKey == bookKey }
            ?.settings

    fun writeEffectiveManga(bookKey: String, settings: MangaReaderAppearanceSettings) {
        preferences.edit()
            .putString(
                EffectiveMangaStateKey,
                json.encodeToString(CachedEffectiveMangaAppearance(bookKey, settings)),
            )
            .apply()
    }

    fun clearEffectiveManga() {
        preferences.edit().remove(EffectiveMangaStateKey).apply()
    }

    private fun read(): ReaderBookAppearanceOverrides =
        preferences.getString(StateKey, null)
            ?.let {
                json.decodeFromString<ReaderBookAppearanceOverrides>(it)
            }
            ?: ReaderBookAppearanceOverrides()

    private fun write(state: ReaderBookAppearanceOverrides) {
        preferences.edit()
            .putString(StateKey, json.encodeToString(state))
            .apply()
    }

    private companion object {
        const val StateKey = "state"
        const val EffectiveEpubStateKey = "effective_epub"
        const val EffectiveMangaStateKey = "effective_manga"
    }
}

@Serializable
private data class CachedEffectiveEpubAppearance(
    val bookKey: String,
    val settings: EpubReaderAppearanceSettings,
)

@Serializable
private data class CachedEffectiveMangaAppearance(
    val bookKey: String,
    val settings: MangaReaderAppearanceSettings,
)
