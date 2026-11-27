package app.koyomi.android

import app.koyomi.feature.settings.AppUpdateStatus
import app.koyomi.feature.settings.AppUpdateUiState
import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

internal class AppUpdateCoordinator(
    private val scope: CoroutineScope,
    private val currentVersionCode: Long,
    private val fetchLatestRelease: suspend () -> AvailableAppUpdate?,
    private val downloadApk: suspend (
        update: AvailableAppUpdate,
        onProgress: (downloadedBytes: Long, totalBytes: Long?) -> Unit,
    ) -> File,
    private val installer: AppUpdateInstaller,
    private val checkFailureMessage: () -> String,
    private val downloadFailureMessage: () -> String,
    private val installFailureMessage: () -> String,
    private val onStateChange: (AppUpdateUiState) -> Unit,
) {
    private var state = AppUpdateUiState()
    private var latestRelease: AvailableAppUpdate? = null
    private var downloadedApkFile: File? = null
    private var activeJob: Job? = null

    fun checkForUpdates() {
        if (activeJob?.isActive == true) return
        publish(
            state.copy(
                status = AppUpdateStatus.Checking,
                errorMessage = null,
            ),
        )
        activeJob = scope.launch {
            runCatching { fetchLatestRelease() }
                .onSuccess { release ->
                    if (release != null && release.versionCode.toLong() > currentVersionCode) {
                        if (latestRelease?.tagName != release.tagName) {
                            downloadedApkFile = null
                        }
                        latestRelease = release
                        publish(
                            AppUpdateUiState(
                                status = if (downloadedApkFile?.isFile == true) {
                                    AppUpdateStatus.ReadyToInstall
                                } else {
                                    AppUpdateStatus.UpdateAvailable
                                },
                                latestVersionName = release.versionName,
                                releaseNotes = release.releaseNotes.ifBlank { null },
                                totalBytes = release.apkSizeBytes.takeIf { it > 0L },
                            ),
                        )
                    } else {
                        latestRelease = release
                        downloadedApkFile = null
                        publish(
                            AppUpdateUiState(
                                status = AppUpdateStatus.UpToDate,
                                latestVersionName = release?.versionName,
                            ),
                        )
                    }
                }
                .onFailure { error ->
                    if (error is CancellationException) return@onFailure
                    publish(
                        state.copy(
                            status = AppUpdateStatus.Error,
                            errorMessage = error.userMessage(checkFailureMessage()),
                        ),
                    )
                }
        }
    }

    fun downloadAndInstall() {
        if (activeJob?.isActive == true) return
        val update = latestRelease ?: return
        val cachedApk = downloadedApkFile
        if (cachedApk != null && cachedApk.isFile) {
            launchInstall(cachedApk)
            return
        }

        publish(
            state.copy(
                status = AppUpdateStatus.Downloading,
                downloadProgress = 0f,
                downloadedBytes = 0L,
                totalBytes = update.apkSizeBytes.takeIf { it > 0L },
                errorMessage = null,
            ),
        )
        activeJob = scope.launch {
            runCatching {
                downloadApk(update) { downloadedBytes, totalBytes ->
                    val resolvedTotal = totalBytes ?: update.apkSizeBytes.takeIf { it > 0L }
                    val progress = resolvedTotal?.takeIf { it > 0L }?.let { total ->
                        (downloadedBytes.toFloat() / total.toFloat()).coerceIn(0f, 1f)
                    }
                    publish(
                        state.copy(
                            status = AppUpdateStatus.Downloading,
                            downloadProgress = progress,
                            downloadedBytes = downloadedBytes,
                            totalBytes = resolvedTotal,
                            errorMessage = null,
                        ),
                    )
                }
            }
                .onSuccess { apkFile ->
                    downloadedApkFile = apkFile
                    launchInstall(apkFile)
                }
                .onFailure { error ->
                    if (error is CancellationException) return@onFailure
                    publish(
                        state.copy(
                            status = AppUpdateStatus.Error,
                            downloadProgress = null,
                            errorMessage = error.userMessage(downloadFailureMessage()),
                        ),
                    )
                }
        }
    }

    fun openInstallPermissionSettings() {
        val opened = installer.openInstallPermissionSettings()
        if (!opened) {
            publish(
                state.copy(
                    status = AppUpdateStatus.Error,
                    errorMessage = installFailureMessage(),
                ),
            )
        }
    }

    fun onForegroundResumed() {
        if (state.status != AppUpdateStatus.PermissionRequired) return
        val apkFile = downloadedApkFile ?: return
        if (!apkFile.isFile || !installer.canInstallPackages()) return
        launchInstall(apkFile)
    }

    private fun launchInstall(apkFile: File) {
        if (!installer.canInstallPackages()) {
            publish(
                state.copy(
                    status = AppUpdateStatus.PermissionRequired,
                    downloadProgress = null,
                    errorMessage = null,
                ),
            )
            installer.openInstallPermissionSettings()
            return
        }

        val launched = installer.installApk(apkFile)
        if (launched) {
            publish(
                state.copy(
                    status = AppUpdateStatus.ReadyToInstall,
                    downloadProgress = null,
                    errorMessage = null,
                ),
            )
        } else {
            publish(
                state.copy(
                    status = AppUpdateStatus.Error,
                    downloadProgress = null,
                    errorMessage = installFailureMessage(),
                ),
            )
        }
    }

    private fun publish(nextState: AppUpdateUiState) {
        state = nextState
        onStateChange(nextState)
    }
}
