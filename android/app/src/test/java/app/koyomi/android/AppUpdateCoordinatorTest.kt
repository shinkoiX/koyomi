package app.koyomi.android

import app.koyomi.feature.settings.AppUpdateStatus
import app.koyomi.feature.settings.AppUpdateUiState
import java.io.File
import java.nio.file.Files
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AppUpdateCoordinatorTest {
    @Test
    fun parsesAndroidReleaseSemanticVersionCode() {
        assertEquals(1_002_003, parseAndroidReleaseVersionCode("1.2.3"))
        assertEquals(3_000, parseAndroidReleaseVersionCode("0.3.0"))
        assertNull(parseAndroidReleaseVersionCode("1.2"))
        assertNull(parseAndroidReleaseVersionCode("v1.2.3"))
        assertNull(parseAndroidReleaseVersionCode("1.1000.0"))
    }

    @Test
    fun selectsHighestNonDraftAndroidReleaseWithApkAndChecksum() {
        val selected = selectLatestAndroidRelease(
            listOf(
                GitHubReleaseDto(
                    tagName = "v1.5.0",
                    assets = listOf(
                        GitHubReleaseAssetDto("server.tar.gz", 100, "https://example.test/s"),
                    ),
                ),
                GitHubReleaseDto(
                    tagName = "android-v1.3.0",
                    draft = true,
                    assets = listOf(
                        GitHubReleaseAssetDto(
                            name = "koyomi-android-1.3.0.apk",
                            size = 500,
                            browserDownloadUrl = "https://example.test/1.3.0.apk",
                        ),
                    ),
                ),
                GitHubReleaseDto(
                    tagName = "android-v1.1.0",
                    body = "Older notes",
                    assets = listOf(
                        GitHubReleaseAssetDto(
                            name = "koyomi-android-1.1.0.apk",
                            size = 400,
                            browserDownloadUrl = "https://example.test/1.1.0.apk",
                        ),
                    ),
                ),
                GitHubReleaseDto(
                    tagName = "android-v1.2.0",
                    body = "  Added in-app updates  ",
                    assets = listOf(
                        GitHubReleaseAssetDto(
                            name = "koyomi-android-1.2.0.apk",
                            size = 450,
                            browserDownloadUrl = "https://example.test/1.2.0.apk",
                        ),
                        GitHubReleaseAssetDto(
                            name = "koyomi-android-1.2.0.apk.sha256",
                            size = 90,
                            browserDownloadUrl = "https://example.test/1.2.0.apk.sha256",
                        ),
                    ),
                ),
            ),
        )

        assertEquals("1.2.0", selected?.versionName)
        assertEquals(1_002_000, selected?.versionCode)
        assertEquals("Added in-app updates", selected?.releaseNotes)
        assertEquals("https://example.test/1.2.0.apk", selected?.apkDownloadUrl)
        assertEquals("https://example.test/1.2.0.apk.sha256", selected?.sha256DownloadUrl)
    }

    @Test
    fun parsesSha256SumOutput() {
        val hash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
        assertEquals(hash, parseSha256Checksum("$hash  koyomi-android-1.2.0.apk\n"))
        assertEquals(hash, parseSha256Checksum(hash.uppercase()))
        assertNull(parseSha256Checksum("not-a-checksum"))
    }

    @Test
    fun marksUpToDateWhenLatestVersionIsNotNewer() = runTest {
        var state = AppUpdateUiState()
        val coordinator = AppUpdateCoordinator(
            scope = this,
            currentVersionCode = 1_002_000,
            fetchLatestRelease = { release(versionName = "1.2.0", versionCode = 1_002_000) },
            downloadApk = { _, _ -> error("Should not download") },
            installer = FakeAppUpdateInstaller(),
            checkFailureMessage = { "Check failed" },
            downloadFailureMessage = { "Download failed" },
            installFailureMessage = { "Install failed" },
            onStateChange = { state = it },
        )

        coordinator.checkForUpdates()
        runCurrent()

        assertEquals(AppUpdateStatus.UpToDate, state.status)
        assertEquals("1.2.0", state.latestVersionName)
    }

    @Test
    fun downloadsAndResumesInstallAfterPermissionIsGranted() = runTest {
        val tempFile = Files.createTempFile("koyomi-update-test", ".apk").toFile()
        tempFile.deleteOnExit()
        val installer = FakeAppUpdateInstaller(canInstall = false)
        var state = AppUpdateUiState()
        val observedProgress = mutableListOf<Float?>()
        val coordinator = AppUpdateCoordinator(
            scope = this,
            currentVersionCode = 1_001_000,
            fetchLatestRelease = { release(versionName = "1.2.0", versionCode = 1_002_000) },
            downloadApk = { _, onProgress ->
                onProgress(50L, 100L)
                onProgress(100L, 100L)
                tempFile
            },
            installer = installer,
            checkFailureMessage = { "Check failed" },
            downloadFailureMessage = { "Download failed" },
            installFailureMessage = { "Install failed" },
            onStateChange = {
                state = it
                if (it.status == AppUpdateStatus.Downloading) {
                    observedProgress += it.downloadProgress
                }
            },
        )

        coordinator.checkForUpdates()
        runCurrent()
        assertEquals(AppUpdateStatus.UpdateAvailable, state.status)

        coordinator.downloadAndInstall()
        runCurrent()
        assertEquals(listOf(0f, 0.5f, 1f), observedProgress)
        assertEquals(AppUpdateStatus.PermissionRequired, state.status)
        assertEquals(1, installer.permissionSettingsOpenedCount)
        assertNull(installer.lastInstalledFile)

        installer.canInstall = true
        coordinator.onForegroundResumed()

        assertEquals(AppUpdateStatus.ReadyToInstall, state.status)
        assertEquals(tempFile, installer.lastInstalledFile)
    }

    @Test
    fun exposesErrorWhenCheckFails() = runTest {
        var state = AppUpdateUiState()
        val coordinator = AppUpdateCoordinator(
            scope = this,
            currentVersionCode = 1_001_000,
            fetchLatestRelease = { error("GitHub unreachable") },
            downloadApk = { _, _ -> error("Should not download") },
            installer = FakeAppUpdateInstaller(),
            checkFailureMessage = { "Check failed" },
            downloadFailureMessage = { "Download failed" },
            installFailureMessage = { "Install failed" },
            onStateChange = { state = it },
        )

        coordinator.checkForUpdates()
        runCurrent()

        assertEquals(AppUpdateStatus.Error, state.status)
        assertEquals("Check failed", state.errorMessage)
    }

    private fun release(versionName: String, versionCode: Int) = AvailableAppUpdate(
        versionName = versionName,
        versionCode = versionCode,
        tagName = "android-v$versionName",
        releaseNotes = "Release notes",
        apkFileName = "koyomi-android-$versionName.apk",
        apkDownloadUrl = "https://example.test/koyomi-android-$versionName.apk",
        apkSizeBytes = 100L,
        sha256DownloadUrl = "https://example.test/koyomi-android-$versionName.apk.sha256",
    )
}

private class FakeAppUpdateInstaller(
    var canInstall: Boolean = true,
) : AppUpdateInstaller {
    var permissionSettingsOpenedCount = 0
    var lastInstalledFile: File? = null

    override fun canInstallPackages(): Boolean = canInstall

    override fun openInstallPermissionSettings(): Boolean {
        permissionSettingsOpenedCount += 1
        return true
    }

    override fun installApk(apkFile: File): Boolean {
        lastInstalledFile = apkFile
        return true
    }
}
