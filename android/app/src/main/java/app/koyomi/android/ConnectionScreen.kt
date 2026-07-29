package app.koyomi.android

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTextStyles

@Composable
fun ConnectionScreen(
    state: ConnectionUiState,
    username: String,
    password: String,
    onServerAddressChange: (String) -> Unit,
    onAllowSelfSignedChange: (Boolean) -> Unit,
    onUsernameChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onConnect: () -> Unit,
    onConfirmSecurityWarning: () -> Unit,
    onDismissSecurityWarning: () -> Unit,
    onLogin: () -> Unit,
    onOpenOidc: () -> Unit,
    onBrowseOffline: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(modifier = modifier.fillMaxSize(), color = KoyomiColors.Surface) {
        if (state.stage == ConnectionStage.Loading) {
            Column(
                modifier = Modifier.fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(
                    text = stringResource(R.string.koyomi_checking_session),
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            return@Surface
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(KoyomiSpacing.PageHorizontal),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            val isLogin = state.stage == ConnectionStage.Login
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = if (isLogin) 384.dp else 480.dp),
                horizontalAlignment = if (isLogin) Alignment.CenterHorizontally else Alignment.Start,
            ) {
                Text(
                    text = stringResource(R.string.app_name),
                    color = KoyomiColors.FgPrimary,
                    style = if (isLogin) {
                        KoyomiTextStyles.BrandDisplay
                    } else {
                        MaterialTheme.typography.displaySmall
                    },
                )
                if (!isLogin) {
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = when (state.stage) {
                        ConnectionStage.ServerSetup,
                        ConnectionStage.SecurityWarning,
                        -> stringResource(R.string.koyomi_connect_to_server)
                            else -> ""
                        },
                        color = KoyomiColors.FgSecondary,
                        style = MaterialTheme.typography.bodyLarge,
                    )
                }
                Spacer(Modifier.height(if (isLogin) 48.dp else 32.dp))

                when (state.stage) {
                    ConnectionStage.ServerSetup,
                    ConnectionStage.SecurityWarning,
                    -> ServerSetupForm(
                        state = state,
                        onServerAddressChange = onServerAddressChange,
                        onAllowSelfSignedChange = onAllowSelfSignedChange,
                        onConnect = onConnect,
                    )
                    ConnectionStage.Login -> LoginForm(
                        state = state,
                        username = username,
                        password = password,
                        onUsernameChange = onUsernameChange,
                        onPasswordChange = onPasswordChange,
                        onLogin = onLogin,
                        onOpenOidc = onOpenOidc,
                        onBrowseOffline = onBrowseOffline,
                    )
                    ConnectionStage.Loading,
                    ConnectionStage.Ready,
                    -> Unit
                }

                if (!isLogin) state.error?.let {
                    Spacer(Modifier.height(20.dp))
                    Text(it, color = KoyomiColors.Danger, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }

    if (state.stage == ConnectionStage.SecurityWarning) {
        AlertDialog(
            onDismissRequest = onDismissSecurityWarning,
            title = { Text(stringResource(R.string.koyomi_private_network_connection)) },
            text = {
                Text(stringResource(R.string.koyomi_private_network_warning))
            },
            confirmButton = {
                Button(
                    onClick = onConfirmSecurityWarning,
                    colors = connectionButtonColors(),
                ) {
                    Text(
                        stringResource(R.string.koyomi_trust_and_continue),
                        color = KoyomiColors.Surface,
                    )
                }
            },
            dismissButton = {
                OutlinedButton(onClick = onDismissSecurityWarning) {
                    Text(stringResource(R.string.koyomi_cancel))
                }
            },
        )
    }
}

@Composable
private fun ServerSetupForm(
    state: ConnectionUiState,
    onServerAddressChange: (String) -> Unit,
    onAllowSelfSignedChange: (Boolean) -> Unit,
    onConnect: () -> Unit,
) {
    OutlinedTextField(
        value = state.serverAddress,
        onValueChange = onServerAddressChange,
        modifier = Modifier.fillMaxWidth(),
        label = { Text(stringResource(R.string.koyomi_server_address)) },
        placeholder = { Text(stringResource(R.string.koyomi_server_address_example)) },
        singleLine = true,
    )
    Spacer(Modifier.height(12.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Checkbox(
            checked = state.allowSelfSigned,
            onCheckedChange = onAllowSelfSignedChange,
        )
        Text(stringResource(R.string.koyomi_allow_self_signed))
    }
    Spacer(Modifier.height(20.dp))
    Button(
        onClick = onConnect,
        modifier = Modifier.fillMaxWidth(),
        enabled = state.serverAddress.isNotBlank() && !state.isBusy,
        colors = connectionButtonColors(),
    ) {
        if (state.isBusy) {
            CircularProgressIndicator(Modifier.height(18.dp), color = KoyomiColors.Surface)
        }
        else {
            Text(
                stringResource(R.string.koyomi_connect),
                color = if (state.serverAddress.isNotBlank()) {
                    KoyomiColors.Surface
                } else {
                    KoyomiColors.FgTertiary
                },
            )
        }
    }
    Spacer(Modifier.height(12.dp))
    Text(
        stringResource(R.string.koyomi_server_entry_description),
        color = KoyomiColors.FgTertiary,
        style = MaterialTheme.typography.bodySmall,
    )
}

@Composable
internal fun connectionButtonColors(): ButtonColors = ButtonDefaults.buttonColors(
    containerColor = KoyomiColors.FgPrimary,
    contentColor = KoyomiColors.Surface,
    disabledContainerColor = KoyomiColors.SurfaceMuted,
    disabledContentColor = KoyomiColors.FgTertiary,
)
