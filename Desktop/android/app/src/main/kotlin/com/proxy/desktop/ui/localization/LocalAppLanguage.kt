package com.proxy.desktop.ui.localization

import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import com.proxy.desktop.data.preferences.AppLanguage

val LocalAppLanguage = compositionLocalOf { AppLanguage.ChineseSimplified }

@Composable
fun appStr(key: String): String =
    AppStrings.get(LocalAppLanguage.current, key)
