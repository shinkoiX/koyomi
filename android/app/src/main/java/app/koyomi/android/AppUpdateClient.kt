package app.koyomi.android

import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request

internal data class AvailableAppUpdate(
    val versionName: String,
    val versionCode: Int,
    val tagName: String,
    val releaseNotes: String,
    val apkFileName: String,
    val apkDownloadUrl: String,
    val apkSizeBytes: Long,
    val sha256DownloadUrl: String?,
)

@Serializable
internal data class GitHubReleaseDto(
    @SerialName("tag_name")
    val tagName: String = "",
    val draft: Boolean = false,
    val prerelease: Boolean = false,
    val body: String? = null,
    val assets: List<GitHubReleaseAssetDto> = emptyList(),
)

@Serializable
internal data class GitHubReleaseAssetDto(
    val name: String = "",
    val size: Long = 0L,
    @SerialName("browser_download_url")
    val browserDownloadUrl: String = "",
)

internal class GitHubAppUpdateClient(
    private val repository: String = DefaultGitHubRepository,
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(ConnectTimeoutSeconds, TimeUnit.SECONDS)
        .readTimeout(ReadTimeoutSeconds, TimeUnit.SECONDS)
        .build(),
    private val dispatcher: CoroutineDispatcher = Dispatchers.IO,
) {
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun fetchLatestRelease(): AvailableAppUpdate? = withContext(dispatcher) {
        val request = Request.Builder()
            .url("https://api.github.com/repos/$repository/releases?per_page=20")
            .header("Accept", "application/vnd.github+json")
            .header("User-Agent", UserAgent)
            .get()
            .build()

        httpClient.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IOException("GitHub release check failed (HTTP ${response.code}).")
            }
            val body = response.body.string()
            val releases = json.decodeFromString<List<GitHubReleaseDto>>(body)
            selectLatestAndroidRelease(releases)
        }
    }

    suspend fun downloadAndVerifyApk(
        update: AvailableAppUpdate,
        targetDirectory: File,
        onProgress: (downloadedBytes: Long, totalBytes: Long?) -> Unit,
    ): File = withContext(dispatcher) {
        targetDirectory.mkdirs()
        val safeFileName = sanitizeApkFileName(update.apkFileName)
        val destination = targetDirectory.resolve(safeFileName)
        val expectedSha256 = update.sha256DownloadUrl?.let { url ->
            fetchExpectedSha256(url)
        }

        if (destination.isFile && matchesCachedApk(destination, update.apkSizeBytes, expectedSha256)) {
            val fileLength = destination.length()
            onProgress(fileLength, fileLength)
            return@withContext destination
        }

        cleanupStaleUpdates(targetDirectory, keepFileName = null)
        val temporaryFile = targetDirectory.resolve("$safeFileName.tmp")
        try {
            val digest = MessageDigest.getInstance("SHA-256")
            val request = Request.Builder()
                .url(update.apkDownloadUrl)
                .header("Accept", "application/octet-stream")
                .header("User-Agent", UserAgent)
                .get()
                .build()

            httpClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    throw IOException("APK download failed (HTTP ${response.code}).")
                }
                val body = response.body
                val totalBytes = body.contentLength()
                    .takeIf { it > 0L }
                    ?: update.apkSizeBytes.takeIf { it > 0L }
                var downloadedBytes = 0L
                var lastReportedBytes = 0L
                onProgress(0L, totalBytes)

                body.byteStream().use { input ->
                    temporaryFile.outputStream().use { output ->
                        val buffer = ByteArray(DownloadBufferBytes)
                        while (true) {
                            ensureActive()
                            val read = input.read(buffer)
                            if (read < 0) break
                            if (read == 0) continue
                            output.write(buffer, 0, read)
                            digest.update(buffer, 0, read)
                            downloadedBytes += read
                            if (
                                downloadedBytes - lastReportedBytes >= ProgressReportStepBytes ||
                                (totalBytes != null && downloadedBytes >= totalBytes)
                            ) {
                                lastReportedBytes = downloadedBytes
                                onProgress(downloadedBytes, totalBytes)
                            }
                        }
                    }
                }

                onProgress(downloadedBytes, totalBytes ?: downloadedBytes)
            }

            if (expectedSha256 != null) {
                val actualSha256 = digest.digest().toLowerHex()
                if (actualSha256 != expectedSha256) {
                    throw IOException("Downloaded APK failed SHA-256 verification.")
                }
            }

            if (destination.exists()) {
                destination.delete()
            }
            if (!temporaryFile.renameTo(destination)) {
                temporaryFile.copyTo(destination, overwrite = true)
                temporaryFile.delete()
            }
            destination
        } catch (error: Throwable) {
            temporaryFile.delete()
            throw error
        }
    }

    private fun fetchExpectedSha256(url: String): String {
        val request = Request.Builder()
            .url(url)
            .header("User-Agent", UserAgent)
            .get()
            .build()

        return httpClient.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IOException("Checksum download failed (HTTP ${response.code}).")
            }
            val text = response.body.string()
            parseSha256Checksum(text)
                ?: throw IOException("Release checksum file is invalid.")
        }
    }

    private fun matchesCachedApk(
        file: File,
        expectedSize: Long,
        expectedSha256: String?,
    ): Boolean {
        if (expectedSize > 0L && file.length() != expectedSize) return false
        if (expectedSha256 == null) return expectedSize > 0L
        return computeFileSha256(file) == expectedSha256
    }

    private fun computeFileSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(DownloadBufferBytes)
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                if (read > 0) digest.update(buffer, 0, read)
            }
        }
        return digest.digest().toLowerHex()
    }

    private fun cleanupStaleUpdates(directory: File, keepFileName: String?) {
        directory.listFiles().orEmpty().forEach { file ->
            if (file.name != keepFileName) {
                file.delete()
            }
        }
    }
}

internal fun selectLatestAndroidRelease(releases: List<GitHubReleaseDto>): AvailableAppUpdate? =
    releases
        .asSequence()
        .filterNot { it.draft }
        .mapNotNull { release ->
            if (!release.tagName.startsWith(AndroidReleaseTagPrefix)) return@mapNotNull null
            val versionName = release.tagName.removePrefix(AndroidReleaseTagPrefix)
            val versionCode = parseAndroidReleaseVersionCode(versionName) ?: return@mapNotNull null
            val preferredApkName = "koyomi-android-$versionName.apk"
            val apkAsset = release.assets.firstOrNull {
                it.name == preferredApkName && it.browserDownloadUrl.isNotBlank()
            } ?: release.assets.firstOrNull {
                it.name.endsWith(".apk", ignoreCase = true) && it.browserDownloadUrl.isNotBlank()
            } ?: return@mapNotNull null
            val sha256Asset = release.assets.firstOrNull {
                it.name == "${apkAsset.name}.sha256" && it.browserDownloadUrl.isNotBlank()
            } ?: release.assets.firstOrNull {
                it.name.endsWith(".sha256", ignoreCase = true) && it.browserDownloadUrl.isNotBlank()
            }

            AvailableAppUpdate(
                versionName = versionName,
                versionCode = versionCode,
                tagName = release.tagName,
                releaseNotes = release.body.orEmpty().trim(),
                apkFileName = apkAsset.name,
                apkDownloadUrl = apkAsset.browserDownloadUrl,
                apkSizeBytes = apkAsset.size,
                sha256DownloadUrl = sha256Asset?.browserDownloadUrl,
            )
        }
        .maxByOrNull { it.versionCode }

internal fun parseAndroidReleaseVersionCode(versionName: String): Int? {
    val match = SemanticVersionRegex.matchEntire(versionName.trim()) ?: return null
    val major = match.groupValues[1].toLongOrNull() ?: return null
    val minor = match.groupValues[2].toLongOrNull() ?: return null
    val patch = match.groupValues[3].toLongOrNull() ?: return null
    if (minor >= 1_000L || patch >= 1_000L) return null
    val code = major * 1_000_000L + minor * 1_000L + patch
    return code.takeIf { it in 1L..2_100_000_000L }?.toInt()
}

internal fun parseSha256Checksum(rawText: String): String? {
    val firstToken = rawText.trim().split(WhitespaceRegex).firstOrNull().orEmpty()
    return firstToken.lowercase().takeIf { Sha256HexRegex.matches(it) }
}

private fun sanitizeApkFileName(name: String): String {
    val cleaned = name.substringAfterLast('/').substringAfterLast('\\')
        .replace(UnsafeFileNameCharsRegex, "_")
        .ifBlank { "koyomi-update.apk" }
    return if (cleaned.endsWith(".apk", ignoreCase = true)) cleaned else "$cleaned.apk"
}

private fun ByteArray.toLowerHex(): String =
    joinToString(separator = "") { byte -> "%02x".format(byte) }

private const val DefaultGitHubRepository = "shinkoiX/koyomi"
private const val AndroidReleaseTagPrefix = "android-v"
private const val UserAgent = "Koyomi-Android"
private const val ConnectTimeoutSeconds = 15L
private const val ReadTimeoutSeconds = 120L
private const val DownloadBufferBytes = 16 * 1024
private const val ProgressReportStepBytes = 64 * 1024L
private val SemanticVersionRegex = Regex("""^(\d+)\.(\d+)\.(\d+)$""")
private val Sha256HexRegex = Regex("""^[0-9a-f]{64}$""")
private val WhitespaceRegex = Regex("""\s+""")
private val UnsafeFileNameCharsRegex = Regex("""[^A-Za-z0-9._-]""")
