package com.proxy.desktop.vpn

import com.follow.clash.common.AccessControlMode
import com.follow.clash.service.models.AccessControlProps
import com.follow.clash.service.models.VpnOptions

/** 对齐 Clients globalState.getVpnOptions 默认值 */
object VpnDefaults {
    fun build(port: Int = 7890): VpnOptions = VpnOptions(
        enable = true,
        port = port,
        ipv6 = false,
        dnsHijacking = true,
        accessControlProps = AccessControlProps(
            enable = false,
            mode = AccessControlMode.ACCEPT_SELECTED,
            acceptList = emptyList(),
            rejectList = emptyList()
        ),
        allowBypass = false,
        systemProxy = false,
        bypassDomain = emptyList(),
        stack = "system",
        routeAddress = listOf("0.0.0.0/0", "::/0")
    )
}
