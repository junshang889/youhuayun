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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.VpnLogo
import com.proxy.desktop.ui.theme.appTextFieldColors
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@Composable
fun LoginScreen(
    state: AppUiState,
    onLogin: (email: String, password: String, rememberLogin: Boolean) -> Unit,
    onRegister: () -> Unit,
    onForgotPassword: () -> Unit
) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var passwordVisible by rememberSaveable { mutableStateOf(false) }
    var rememberLogin by rememberSaveable { mutableStateOf(true) }

    LaunchedEffect(state.loginEmail, state.rememberLogin) {
        if (email.isBlank() && state.loginEmail.isNotBlank()) {
            email = state.loginEmail
        }
        rememberLogin = state.rememberLogin
    }

    val fieldColors = appTextFieldColors()
    val primary = themedPrimary()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
            .padding(horizontal = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        VpnLogo()
        Spacer(Modifier.height(20.dp))
        Text(
            text = state.session.brandName ?: "VPN",
            fontSize = 26.sp,
            fontWeight = FontWeight.Bold,
            color = themedTextPrimary()
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = "快到没朋友",
            fontSize = 15.sp,
            color = themedTextSecondary()
        )
        if (state.bootstrapLoading) {
            Spacer(Modifier.height(8.dp))
            Text("正在加载远程配置…", fontSize = 13.sp, color = themedTextSecondary())
        }
        Spacer(Modifier.height(36.dp))

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("邮箱") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = fieldColors,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
        )
        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("密码") },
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
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable { rememberLogin = !rememberLogin }
            ) {
                Checkbox(
                    checked = rememberLogin,
                    onCheckedChange = { rememberLogin = it },
                    colors = CheckboxDefaults.colors(checkedColor = primary)
                )
                Text("自动登录", color = themedTextSecondary(), fontSize = 14.sp)
            }
            Text(
                "忘记密码?",
                color = primary,
                fontSize = 14.sp,
                modifier = Modifier.clickable(onClick = onForgotPassword)
            )
        }

        Spacer(Modifier.height(28.dp))
        Button(
            onClick = { onLogin(email.trim(), password, rememberLogin) },
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(12.dp),
            enabled = !state.loading && !state.bootstrapLoading && email.isNotBlank() && password.isNotBlank(),
            colors = ButtonDefaults.buttonColors(containerColor = primary)
        ) {
            Text(
                when {
                    state.loading -> "登录中…"
                    state.bootstrapLoading -> "配置加载中…"
                    else -> "登录"
                },
                fontSize = 16.sp,
                fontWeight = FontWeight.Medium
            )
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(
            onClick = onRegister,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = primary)
        ) {
            Text("注册账号", fontSize = 16.sp)
        }
    }
}
