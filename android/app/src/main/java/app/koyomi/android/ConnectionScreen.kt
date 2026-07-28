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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSpacing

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
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(KoyomiSpacing.PageHorizontal),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Column(modifier = Modifier.fillMaxWidth().widthIn(max = 480.dp)) {
                Text(
                    text = "Koyomi",
                    color = KoyomiColors.FgPrimary,
                    style = MaterialTheme.typography.displaySmall,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = when (state.stage) {
                        ConnectionStage.Loading -> "Opening your library"
                        ConnectionStage.ServerSetup,
                        ConnectionStage.SecurityWarning,
                        -> "Connect to your Koyomi server"
                        ConnectionStage.Login -> "Sign in to ${state.serverAddress}"
                        ConnectionStage.Ready -> ""
                    },
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.bodyLarge,
                )
                Spacer(Modifier.height(32.dp))

                when (state.stage) {
                    ConnectionStage.Loading -> CircularProgressIndicator()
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
                    ConnectionStage.Ready -> Unit
                }

                state.error?.let {
                    Spacer(Modifier.height(20.dp))
                    Text(it, color = KoyomiColors.Danger, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }

    if (state.stage == ConnectionStage.SecurityWarning) {
        AlertDialog(
            onDismissRequest = onDismissSecurityWarning,
            title = { Text("Private network connection") },
            text = {
                Text(
                    "HTTP and self-signed HTTPS do not provide normal public certificate " +
                        "verification. Continue only if this is your own trusted home server.",
                )
            },
            confirmButton = {
                Button(
                    onClick = onConfirmSecurityWarning,
                    colors = connectionButtonColors(),
                ) {
                    Text("Trust and continue", color = KoyomiColors.Surface)
                }
            },
            dismissButton = {
                OutlinedButton(onClick = onDismissSecurityWarning) { Text("Cancel") }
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
        label = { Text("Server address") },
        placeholder = { Text("192.168.1.20:3000") },
        singleLine = true,
    )
    Spacer(Modifier.height(12.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Checkbox(
            checked = state.allowSelfSigned,
            onCheckedChange = onAllowSelfSignedChange,
        )
        Text("Allow a self-signed HTTPS certificate")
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
                "Connect",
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
        "Enter the address directly. Koyomi never scans your local network.",
        color = KoyomiColors.FgTertiary,
        style = MaterialTheme.typography.bodySmall,
    )
}

@Composable
private fun LoginForm(
    state: ConnectionUiState,
    username: String,
    password: String,
    onUsernameChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
    onOpenOidc: () -> Unit,
    onBrowseOffline: () -> Unit,
) {
    if (state.authMode == "oidc") {
        Button(
            onClick = onOpenOidc,
            modifier = Modifier.fillMaxWidth(),
            enabled = !state.isBusy,
            colors = connectionButtonColors(),
        ) {
            Text(
                "Continue in browser",
                color = if (state.isBusy) KoyomiColors.FgTertiary else KoyomiColors.Surface,
            )
        }
    } else {
        OutlinedTextField(
            value = username,
            onValueChange = onUsernameChange,
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Username") },
            singleLine = true,
        )
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = password,
            onValueChange = onPasswordChange,
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
        )
        Spacer(Modifier.height(20.dp))
        Button(
            onClick = onLogin,
            modifier = Modifier.fillMaxWidth(),
            enabled = username.isNotBlank() && password.isNotEmpty() && !state.isBusy,
            colors = connectionButtonColors(),
        ) {
            Text(
                if (state.isBusy) "Signing in…" else "Sign in",
                color = if (
                    username.isNotBlank() && password.isNotEmpty() && !state.isBusy
                ) {
                    KoyomiColors.Surface
                } else {
                    KoyomiColors.FgTertiary
                },
            )
        }
    }

    if (state.canBrowseOffline) {
        Spacer(Modifier.height(12.dp))
        OutlinedButton(onClick = onBrowseOffline, modifier = Modifier.fillMaxWidth()) {
            Text("Browse cached library offline")
        }
    }
}

@Composable
private fun connectionButtonColors(): ButtonColors = ButtonDefaults.buttonColors(
    containerColor = KoyomiColors.FgPrimary,
    contentColor = KoyomiColors.Surface,
    disabledContainerColor = KoyomiColors.SurfaceMuted,
    disabledContentColor = KoyomiColors.FgTertiary,
)
