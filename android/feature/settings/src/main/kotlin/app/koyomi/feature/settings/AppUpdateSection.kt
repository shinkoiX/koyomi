package app.koyomi.feature.settings

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import kotlin.math.roundToInt

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun AppUpdateSection(
    appVersion: String,
    state: AppUpdateUiState,
    onAction: (SettingsAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = stringResource(R.string.settings_app_update),
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
        Text(
            text = stringResource(R.string.settings_version, appVersion),
            color = KoyomiColors.FgTertiary,
            fontSize = 14.sp,
        )

        AppUpdateStatusSummary(state = state)

        if (state.status == AppUpdateStatus.Downloading) {
            val progress = state.downloadProgress
            if (progress != null) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier.fillMaxWidth(),
                    color = KoyomiColors.Accent,
                    trackColor = KoyomiColors.SurfaceMuted,
                )
            } else {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = KoyomiColors.Accent,
                    trackColor = KoyomiColors.SurfaceMuted,
                )
            }
        }

        if (
            !state.releaseNotes.isNullOrBlank() &&
            state.status in setOf(
                AppUpdateStatus.UpdateAvailable,
                AppUpdateStatus.Downloading,
                AppUpdateStatus.ReadyToInstall,
                AppUpdateStatus.PermissionRequired,
            )
        ) {
            Text(
                text = state.releaseNotes,
                color = KoyomiColors.FgSecondary,
                fontSize = 13.sp,
                maxLines = 6,
                overflow = TextOverflow.Ellipsis,
            )
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            when (state.status) {
                AppUpdateStatus.Idle,
                AppUpdateStatus.UpToDate,
                AppUpdateStatus.Error,
                -> {
                    CheckUpdatesButton(
                        checking = false,
                        label = stringResource(R.string.settings_check_for_updates),
                        onClick = { onAction(SettingsAction.CheckForAppUpdate) },
                    )
                }

                AppUpdateStatus.Checking -> {
                    CheckUpdatesButton(
                        checking = true,
                        label = stringResource(R.string.settings_checking_for_updates),
                        onClick = {},
                    )
                }

                AppUpdateStatus.UpdateAvailable -> {
                    PrimaryUpdateButton(
                        label = stringResource(
                            R.string.settings_update_to_version,
                            state.latestVersionName.orEmpty(),
                        ),
                        onClick = { onAction(SettingsAction.DownloadAndInstallAppUpdate) },
                    )
                    CheckUpdatesButton(
                        checking = false,
                        label = stringResource(R.string.settings_check_again),
                        onClick = { onAction(SettingsAction.CheckForAppUpdate) },
                    )
                }

                AppUpdateStatus.Downloading -> {
                    PrimaryUpdateButton(
                        label = stringResource(R.string.settings_downloading_update),
                        enabled = false,
                        onClick = {},
                    )
                }

                AppUpdateStatus.ReadyToInstall -> {
                    PrimaryUpdateButton(
                        label = stringResource(
                            R.string.settings_install_version,
                            state.latestVersionName.orEmpty(),
                        ),
                        onClick = { onAction(SettingsAction.DownloadAndInstallAppUpdate) },
                    )
                    CheckUpdatesButton(
                        checking = false,
                        label = stringResource(R.string.settings_check_again),
                        onClick = { onAction(SettingsAction.CheckForAppUpdate) },
                    )
                }

                AppUpdateStatus.PermissionRequired -> {
                    PrimaryUpdateButton(
                        label = stringResource(R.string.settings_allow_install_permission),
                        onClick = { onAction(SettingsAction.OpenInstallPermissionSettings) },
                    )
                    CheckUpdatesButton(
                        checking = false,
                        label = stringResource(R.string.settings_check_again),
                        onClick = { onAction(SettingsAction.CheckForAppUpdate) },
                    )
                }
            }
        }
    }
}

@Composable
private fun AppUpdateStatusSummary(state: AppUpdateUiState) {
    val text = when (state.status) {
        AppUpdateStatus.Idle,
        AppUpdateStatus.Checking,
        -> null
        AppUpdateStatus.UpToDate -> stringResource(R.string.settings_up_to_date)
        AppUpdateStatus.UpdateAvailable -> stringResource(
            R.string.settings_update_available,
            state.latestVersionName.orEmpty(),
        )
        AppUpdateStatus.Downloading -> {
            val progress = state.downloadProgress
            if (progress != null) {
                stringResource(
                    R.string.settings_downloading_update_progress,
                    (progress * 100f).roundToInt(),
                )
            } else {
                stringResource(R.string.settings_downloading_update)
            }
        }
        AppUpdateStatus.ReadyToInstall -> stringResource(
            R.string.settings_ready_to_install,
            state.latestVersionName.orEmpty(),
        )
        AppUpdateStatus.PermissionRequired ->
            stringResource(R.string.settings_install_permission_required)
        AppUpdateStatus.Error -> state.errorMessage
    }

    if (text != null) {
        Text(
            text = text,
            color = when (state.status) {
                AppUpdateStatus.Error -> KoyomiColors.Danger
                AppUpdateStatus.UpdateAvailable,
                AppUpdateStatus.ReadyToInstall,
                -> KoyomiColors.Accent
                else -> KoyomiColors.FgSecondary
            },
            fontSize = 14.sp,
        )
    }
}

@Composable
private fun PrimaryUpdateButton(
    label: String,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        shape = CircleShape,
        colors = ButtonDefaults.buttonColors(
            containerColor = KoyomiColors.Accent,
            contentColor = KoyomiColors.Surface,
        ),
    ) {
        Icon(
            imageVector = Icons.Outlined.Download,
            contentDescription = null,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.size(8.dp))
        Text(text = label, fontSize = 14.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun CheckUpdatesButton(
    checking: Boolean,
    label: String,
    onClick: () -> Unit,
) {
    OutlinedButton(
        onClick = onClick,
        enabled = !checking,
        shape = CircleShape,
        border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
    ) {
        if (checking) {
            CircularProgressIndicator(
                modifier = Modifier.size(14.dp),
                strokeWidth = 2.dp,
                color = KoyomiColors.FgSecondary,
            )
        } else {
            Icon(
                imageVector = Icons.Outlined.Refresh,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
                tint = KoyomiColors.FgSecondary,
            )
        }
        Spacer(Modifier.size(8.dp))
        Text(
            text = label,
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}
