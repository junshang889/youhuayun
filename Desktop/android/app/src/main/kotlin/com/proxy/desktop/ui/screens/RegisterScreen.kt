package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.models.GuestConfig
import com.proxy.desktop.ui.RegisterUiState
import com.proxy.desktop.ui.components.VpnLogo
import com.proxy.desktop.ui.theme.appTextFieldColors
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

private const val MIN_PASSWORD_LENGTH = 8

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RegisterScreen(
    brandName: String?,
    bootstrapLoading: Boolean,
    state: RegisterUiState,
    onBack: () -> Unit,
    onRegister: (
        email: String,
        password: String,
        inviteCode: String?,
        emailCode: String?
    ) -> Unit,
    onSendEmailCode: (email: String) -> Unit
) {
    val guest = state.guestConfig
    val requireEmailVerify = guest.isEmailVerify
    val requireInviteCode = guest.isInviteForce
    val hasWhitelist = guest.emailWhitelistSuffix.isNotEmpty()

    var emailPrefix by rememberSaveable { mutableStateOf("") }
    var emailFull by rememberSaveable { mutableStateOf("") }
    var selectedSuffix by rememberSaveable {
        mutableStateOf(guest.emailWhitelistSuffix.firstOrNull().orEmpty())
    }
    var emailCode by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var inviteCode by rememberSaveable { mutableStateOf("") }
    var passwordVisible by rememberSaveable { mutableStateOf(false) }
    var suffixExpanded by rememberSaveable { mutableStateOf(false) }

    if (selectedSuffix.isBlank() && guest.emailWhitelistSuffix.isNotEmpty()) {
        selectedSuffix = guest.emailWhitelistSuffix.first()
    }

    val resolvedEmail = if (hasWhitelist) {
        val prefix = emailPrefix.trim()
        if (prefix.contains("@")) prefix else "$prefix@$selectedSuffix".trimEnd('@')
    } else {
        emailFull.trim()
    }

    val fieldColors = appTextFieldColors()
    val primary = themedPrimary()

    val canSubmit = !state.loading &&
        !state.guestConfigLoading &&
        !bootstrapLoading &&
        resolvedEmail.isNotBlank() &&
        password.length >= MIN_PASSWORD_LENGTH &&
        (!requireEmailVerify || emailCode.isNotBlank()) &&
        (!requireInviteCode || inviteCode.isNotBlank())

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 28.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "返回", tint = primary)
            }
            Text(
                "返回登录",
                color = primary,
                fontSize = 15.sp,
                modifier = Modifier.clickable(onClick = onBack)
            )
        }

        Spacer(Modifier.height(8.dp))
        VpnLogo(Modifier.height(72.dp))
        Spacer(Modifier.height(16.dp))
        Text(
            text = brandName ?: "VPN",
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = themedTextPrimary()
        )
        Spacer(Modifier.height(6.dp))
        Text("创建账号", fontSize = 15.sp, color = themedTextSecondary())
        if (state.guestConfigLoading) {
            Spacer(Modifier.height(8.dp))
            Text("正在加载注册配置…", fontSize = 13.sp, color = themedTextSecondary())
        }
        Spacer(Modifier.height(28.dp))

        if (hasWhitelist) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = emailPrefix,
                    onValueChange = { emailPrefix = it },
                    label = { Text("邮箱前缀") },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = fieldColors,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
                )
                ExposedDropdownMenuBox(
                    expanded = suffixExpanded,
                    onExpandedChange = { suffixExpanded = it },
                    modifier = Modifier.width(140.dp)
                ) {
                    OutlinedTextField(
                        value = "@$selectedSuffix",
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("后缀") },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = suffixExpanded) },
                        modifier = Modifier
                            .menuAnchor()
                            .fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors
                    )
                    ExposedDropdownMenu(
                        expanded = suffixExpanded,
                        onDismissRequest = { suffixExpanded = false }
                    ) {
                        guest.emailWhitelistSuffix.forEach { suffix ->
                            DropdownMenuItem(
                                text = { Text("@$suffix") },
                                onClick = {
                                    selectedSuffix = suffix
                                    suffixExpanded = false
                                }
                            )
                        }
                    }
                }
            }
        } else {
            OutlinedTextField(
                value = emailFull,
                onValueChange = { emailFull = it },
                label = { Text("邮箱") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                colors = fieldColors,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
            )
        }

        if (requireEmailVerify) {
            Spacer(Modifier.height(14.dp))
            OutlinedTextField(
                value = emailCode,
                onValueChange = { emailCode = it },
                label = { Text("邮箱验证码") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                colors = fieldColors,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                trailingIcon = {
                    TextButton(
                        onClick = { onSendEmailCode(resolvedEmail) },
                        enabled = resolvedEmail.isNotBlank() &&
                            !state.sendCodeLoading &&
                            state.codeCountdown <= 0 &&
                            !state.loading
                    ) {
                        Text(
                            when {
                                state.sendCodeLoading -> "发送中…"
                                state.codeCountdown > 0 -> "${state.codeCountdown}s"
                                else -> "获取验证码"
                            },
                            fontSize = 13.sp
                        )
                    }
                }
            )
        }

        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("密码（至少 $MIN_PASSWORD_LENGTH 位）") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = fieldColors,
            visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { passwordVisible = !passwordVisible }) {
                    Icon(
                        if (passwordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                        contentDescription = null,
                        tint = primary
                    )
                }
            }
        )

        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = inviteCode,
            onValueChange = { inviteCode = it },
            label = {
                Text(if (requireInviteCode) "邀请码（必填）" else "邀请码（选填）")
            },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = fieldColors
        )

        Spacer(Modifier.height(28.dp))
        Button(
            onClick = {
                onRegister(
                    resolvedEmail,
                    password,
                    inviteCode.trim().takeIf { it.isNotEmpty() },
                    emailCode.trim().takeIf { requireEmailVerify }
                )
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(12.dp),
            enabled = canSubmit,
            colors = ButtonDefaults.buttonColors(containerColor = primary)
        ) {
            Text(
                when {
                    state.loading -> "注册中…"
                    bootstrapLoading -> "配置加载中…"
                    else -> "注册"
                },
                fontSize = 16.sp,
                fontWeight = FontWeight.Medium
            )
        }
    }
}
