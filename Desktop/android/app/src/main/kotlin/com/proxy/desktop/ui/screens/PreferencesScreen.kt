package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Computer
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.preferences.AccentColor
import com.proxy.desktop.data.preferences.AppLanguage
import com.proxy.desktop.data.preferences.ThemeMode
import com.proxy.desktop.data.preferences.UserPreferences
import com.proxy.desktop.ui.localization.AppStrings
import com.proxy.desktop.ui.localization.appStr
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
fun PreferencesScreen(
    preferences: UserPreferences,
    onBack: () -> Unit,
    onChange: (UserPreferences) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, tint = themedPrimary())
            }
            Text(
                appStr("prefTitle"),
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = themedTextPrimary(),
                modifier = Modifier.weight(1f)
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
        ) {
            SectionTitle(appStr("themeSettings"), appStr("themeSettingsHint"))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(themedSurface())
                    .padding(6.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                ThemeModeChip(
                    label = appStr("themeSystem"),
                    icon = Icons.Default.Computer,
                    selected = preferences.themeMode == ThemeMode.System,
                    modifier = Modifier.weight(1f),
                    onClick = { onChange(preferences.copy(themeMode = ThemeMode.System)) }
                )
                ThemeModeChip(
                    label = appStr("themeLight"),
                    icon = Icons.Default.LightMode,
                    selected = preferences.themeMode == ThemeMode.Light,
                    modifier = Modifier.weight(1f),
                    onClick = { onChange(preferences.copy(themeMode = ThemeMode.Light)) }
                )
                ThemeModeChip(
                    label = appStr("themeDark"),
                    icon = Icons.Default.DarkMode,
                    selected = preferences.themeMode == ThemeMode.Dark,
                    modifier = Modifier.weight(1f),
                    onClick = { onChange(preferences.copy(themeMode = ThemeMode.Dark)) }
                )
            }

            Spacer(Modifier.height(14.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                AccentColor.entries.forEach { accent ->
                    AccentChip(
                        label = AppStrings.accentLabel(preferences.language, accent),
                        color = Color(accent.color),
                        selected = preferences.accentColor == accent,
                        onClick = { onChange(preferences.copy(accentColor = accent)) }
                    )
                }
            }

            Spacer(Modifier.height(28.dp))
            SectionTitle(appStr("languageSettings"), appStr("languageSettingsHint"))

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                AppLanguage.entries.forEach { lang ->
                    LanguageCard(
                        flag = lang.flag,
                        label = AppStrings.languageLabel(preferences.language, lang),
                        selected = preferences.language == lang,
                        onClick = { onChange(preferences.copy(language = lang)) }
                    )
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}

@Composable
private fun SectionTitle(title: String, hint: String) {
    Text(title, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = themedTextPrimary())
    Text(hint, fontSize = 13.sp, color = themedTextSecondary(), modifier = Modifier.padding(top = 4.dp, bottom = 14.dp))
}

@Composable
private fun ThemeModeChip(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val bg = if (selected) themedPrimary().copy(alpha = 0.12f) else Color.Transparent
    val fg = if (selected) themedPrimary() else themedTextSecondary()
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(bg)
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(20.dp))
        Text(label, fontSize = 12.sp, color = fg, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
private fun AccentChip(
    label: String,
    color: Color,
    selected: Boolean,
    onClick: () -> Unit
) {
    val shape = RoundedCornerShape(999.dp)
    Row(
        modifier = Modifier
            .clip(shape)
            .background(if (selected) color.copy(alpha = 0.15f) else themedSurface())
            .border(
                width = if (selected) 1.5.dp else 1.dp,
                color = if (selected) color else MaterialTheme.colorScheme.outline,
                shape = shape
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            Modifier
                .size(12.dp)
                .clip(CircleShape)
                .background(color)
        )
        Text(label, fontSize = 13.sp, color = themedTextPrimary(), fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal)
        if (selected) {
            Icon(Icons.Default.Check, contentDescription = null, tint = color, modifier = Modifier.size(14.dp))
        }
    }
}

@Composable
private fun LanguageCard(
    flag: String,
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier.size(width = 148.dp, height = 88.dp),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        border = if (selected) androidx.compose.foundation.BorderStroke(2.dp, themedPrimary()) else null,
        elevation = CardDefaults.cardElevation(defaultElevation = if (selected) 4.dp else 1.dp)
    ) {
        Column(
            Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(flag, fontSize = 26.sp)
            Text(
                label,
                fontSize = 14.sp,
                fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                color = themedTextPrimary(),
                modifier = Modifier.padding(top = 6.dp)
            )
        }
    }
}
