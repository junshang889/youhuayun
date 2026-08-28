package com.proxy.desktop.ui.components

import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.HeadsetMic
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.proxy.desktop.ui.theme.themedOnPrimary
import com.proxy.desktop.ui.theme.themedPrimary

@Composable
fun SupportFab(onClick: () -> Unit) {
    FloatingActionButton(
        onClick = onClick,
        shape = CircleShape,
        containerColor = themedPrimary(),
        contentColor = themedOnPrimary(),
        elevation = FloatingActionButtonDefaults.elevation(defaultElevation = 6.dp),
        modifier = Modifier.size(52.dp)
    ) {
        Icon(Icons.Default.HeadsetMic, contentDescription = "在线客服", modifier = Modifier.size(24.dp))
    }
}
