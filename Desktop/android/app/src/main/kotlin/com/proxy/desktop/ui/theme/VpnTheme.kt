package com.proxy.desktop.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import com.proxy.desktop.data.preferences.ThemeMode
import com.proxy.desktop.data.preferences.UserPreferences
import com.proxy.desktop.ui.localization.LocalAppLanguage

val VpnBlue = Color(0xFF3D7EFF)
val VpnBlueDark = Color(0xFF2F6AE8)
val VpnBg = Color(0xFFF4F6FA)
val VpnBgDark = Color(0xFF121418)
val VpnCard = Color.White
val VpnCardDark = Color(0xFF1E2228)
val VpnTextPrimary = Color(0xFF1A2744)
val VpnTextPrimaryDark = Color(0xFFE8ECF2)
val VpnTextSecondary = Color(0xFF8A94A8)
val VpnTextSecondaryDark = Color(0xFF9CA3AF)
val VpnGreen = Color(0xFF52C41A)
val VpnOrange = Color(0xFFFA8C16)
val VpnRed = Color(0xFFFF4D4F)
val VpnBorder = Color(0xFFE8ECF2)
val VpnBorderDark = Color(0xFF2A2F38)

@Composable
fun VpnTheme(
    preferences: UserPreferences = UserPreferences(),
    content: @Composable () -> Unit
) {
    val darkTheme = when (preferences.themeMode) {
        ThemeMode.Light -> false
        ThemeMode.Dark -> true
        ThemeMode.System -> isSystemInDarkTheme()
    }
    val primary = preferences.primaryColor()
    val primaryDark = Color(
        red = primary.red * 0.85f,
        green = primary.green * 0.85f,
        blue = primary.blue * 0.85f,
        alpha = primary.alpha
    )

    val scheme = if (darkTheme) {
        darkColorScheme(
            primary = primary,
            onPrimary = Color.White,
            secondary = primaryDark,
            background = VpnBgDark,
            surface = VpnCardDark,
            surfaceVariant = Color(0xFF252A32),
            onBackground = VpnTextPrimaryDark,
            onSurface = VpnTextPrimaryDark,
            outline = VpnBorderDark
        )
    } else {
        lightColorScheme(
            primary = primary,
            onPrimary = Color.White,
            secondary = primaryDark,
            background = VpnBg,
            surface = VpnCard,
            surfaceVariant = Color(0xFFF5F7FA),
            onBackground = VpnTextPrimary,
            onSurface = VpnTextPrimary,
            outline = VpnBorder
        )
    }

    CompositionLocalProvider(LocalAppLanguage provides preferences.language) {
        SyncSystemBars(darkTheme = darkTheme)
        MaterialTheme(colorScheme = scheme, content = content)
    }
}

@Composable
private fun SyncSystemBars(darkTheme: Boolean) {
    val view = LocalView.current
    SideEffect {
        val window = (view.context as? android.app.Activity)?.window ?: return@SideEffect
        WindowCompat.getInsetsController(window, view).apply {
            isAppearanceLightStatusBars = !darkTheme
            isAppearanceLightNavigationBars = !darkTheme
        }
    }
}

@Composable
fun themedBg(): Color = MaterialTheme.colorScheme.background

@Composable
fun themedSurface(): Color = MaterialTheme.colorScheme.surface

@Composable
fun themedPrimary(): Color = MaterialTheme.colorScheme.primary

@Composable
fun themedTextPrimary(): Color = MaterialTheme.colorScheme.onBackground

@Composable
fun themedTextSecondary(): Color =
    if (MaterialTheme.colorScheme.background.luminance() < 0.5f) VpnTextSecondaryDark else VpnTextSecondary

@Composable
fun themedBorder(): Color = MaterialTheme.colorScheme.outline

@Composable
fun themedSurfaceVariant(): Color = MaterialTheme.colorScheme.surfaceVariant

@Composable
fun themedOnPrimary(): Color = MaterialTheme.colorScheme.onPrimary

@Composable
fun themedPrimaryContainer(): Color =
    MaterialTheme.colorScheme.primary.copy(
        alpha = if (MaterialTheme.colorScheme.background.luminance() < 0.5f) 0.22f else 0.12f
    )

@Composable
fun appTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = themedPrimary(),
    unfocusedBorderColor = themedBorder(),
    focusedContainerColor = themedSurface(),
    unfocusedContainerColor = themedSurface(),
    focusedTextColor = themedTextPrimary(),
    unfocusedTextColor = themedTextPrimary(),
    focusedLabelColor = themedTextSecondary(),
    unfocusedLabelColor = themedTextSecondary()
)

private fun Color.luminance(): Float =
    0.299f * red + 0.587f * green + 0.114f * blue
