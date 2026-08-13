package app.koyomi.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.autofill.contentType
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii

@Composable
internal fun LoginForm(
    state: ConnectionUiState,
    username: String,
    password: String,
    onUsernameChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
    onOpenOidc: () -> Unit,
    onBrowseOffline: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        if (state.authMode == "oidc") {
            state.error?.let {
                Text(
                    text = it,
                    modifier = Modifier.padding(bottom = 20.dp),
                    color = KoyomiColors.Danger,
                    fontSize = 14.sp,
                )
            }
            Button(
                onClick = onOpenOidc,
                modifier = Modifier.fillMaxWidth(),
                enabled = !state.isBusy,
                shape = RoundedCornerShape(KoyomiRadii.Control),
                colors = connectionButtonColors(),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Shield,
                    contentDescription = null,
                    modifier = Modifier.size(20.dp),
                )
                Spacer(Modifier.size(8.dp))
                Text(
                    stringResource(
                        if (state.isBusy) {
                            R.string.koyomi_signing_in
                        } else {
                            R.string.koyomi_continue_unified_sign_in
                        },
                    ),
                    color = KoyomiColors.Surface,
                )
            }
        } else {
            PasswordLoginForm(
                state = state,
                username = username,
                password = password,
                onUsernameChange = onUsernameChange,
                onPasswordChange = onPasswordChange,
                onLogin = onLogin,
            )
        }

        if (state.canBrowseOffline) {
            Spacer(Modifier.size(12.dp))
            OutlinedButton(
                onClick = onBrowseOffline,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(KoyomiRadii.Control),
            ) {
                Text(stringResource(R.string.koyomi_browse_cached_offline))
            }
        }
    }
}

@Composable
private fun PasswordLoginForm(
    state: ConnectionUiState,
    username: String,
    password: String,
    onUsernameChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
) {
    var isPasswordVisible by rememberSaveable { mutableStateOf(false) }
    val focusManager = LocalFocusManager.current
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        AuthTextField(
            label = stringResource(R.string.koyomi_username),
            placeholder = stringResource(R.string.koyomi_enter_username),
            value = username,
            onValueChange = onUsernameChange,
            icon = Icons.Outlined.Person,
            error = state.usernameError,
            contentType = ContentType.Username,
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Text,
                imeAction = ImeAction.Next,
            ),
            keyboardActions = KeyboardActions(
                onNext = { focusManager.moveFocus(FocusDirection.Next) },
            ),
        )
        AuthTextField(
            label = stringResource(R.string.koyomi_password),
            placeholder = stringResource(R.string.koyomi_enter_password),
            value = password,
            onValueChange = onPasswordChange,
            icon = Icons.Outlined.Lock,
            error = state.passwordError,
            contentType = ContentType.Password,
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Password,
                imeAction = ImeAction.Done,
            ),
            keyboardActions = KeyboardActions(
                onDone = {
                    focusManager.clearFocus()
                    onLogin()
                },
            ),
            visualTransformation = if (isPasswordVisible) {
                VisualTransformation.None
            } else {
                PasswordVisualTransformation()
            },
            action = {
                IconButton(
                    onClick = { isPasswordVisible = !isPasswordVisible },
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        imageVector = if (isPasswordVisible) {
                            Icons.Outlined.VisibilityOff
                        } else {
                            Icons.Outlined.Visibility
                        },
                        contentDescription = if (isPasswordVisible) {
                            stringResource(R.string.koyomi_hide_password)
                        } else {
                            stringResource(R.string.koyomi_show_password)
                        },
                        modifier = Modifier.size(20.dp),
                        tint = KoyomiColors.FgTertiary,
                    )
                }
            },
        )
    }
    state.error?.let {
        Text(
            text = it,
            modifier = Modifier.padding(top = 20.dp),
            color = KoyomiColors.Danger,
            fontSize = 14.sp,
        )
    }
    Button(
        onClick = {
            focusManager.clearFocus()
            onLogin()
        },
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 20.dp),
        enabled = !state.isBusy,
        shape = RoundedCornerShape(KoyomiRadii.Control),
        colors = connectionButtonColors(),
    ) {
        Text(
            text = stringResource(
                if (state.isBusy) R.string.koyomi_signing_in else R.string.koyomi_sign_in,
            ),
            color = KoyomiColors.Surface,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
private fun AuthTextField(
    label: String,
    placeholder: String,
    value: String,
    onValueChange: (String) -> Unit,
    icon: ImageVector,
    error: String?,
    contentType: ContentType,
    keyboardOptions: KeyboardOptions,
    keyboardActions: KeyboardActions,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    action: (@Composable () -> Unit)? = null,
) {
    val interactionSource = androidx.compose.runtime.remember { MutableInteractionSource() }
    val isFocused by interactionSource.collectIsFocusedAsState()
    val borderColor = when {
        error != null -> KoyomiColors.Danger
        isFocused -> KoyomiColors.Accent
        else -> KoyomiColors.BorderSubtle
    }
    Column {
        Text(
            text = label,
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier
                .padding(top = 8.dp)
                .fillMaxWidth()
                .contentType(contentType)
                .defaultMinSize(minHeight = 48.dp)
                .background(
                    color = if (isFocused) KoyomiColors.Surface else KoyomiColors.SurfaceMuted,
                    shape = RoundedCornerShape(KoyomiRadii.Control),
                )
                .border(
                    width = if (isFocused) 2.dp else 1.dp,
                    color = borderColor,
                    shape = RoundedCornerShape(KoyomiRadii.Control),
                ),
            singleLine = true,
            textStyle = TextStyle(
                color = KoyomiColors.FgPrimary,
                fontSize = 14.sp,
            ),
            cursorBrush = SolidColor(KoyomiColors.Accent),
            interactionSource = interactionSource,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            visualTransformation = visualTransformation,
            decorationBox = { innerTextField ->
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                        tint = KoyomiColors.FgTertiary,
                    )
                    Spacer(Modifier.size(12.dp))
                    Box(modifier = Modifier.weight(1f)) {
                        if (value.isEmpty()) {
                            Text(
                                text = placeholder,
                                color = KoyomiColors.FgTertiary,
                                fontSize = 14.sp,
                            )
                        }
                        innerTextField()
                    }
                    action?.invoke()
                }
            },
        )
        error?.let {
            Text(
                text = it,
                modifier = Modifier.padding(top = 8.dp),
                color = KoyomiColors.Danger,
                fontSize = 14.sp,
            )
        }
    }
}
