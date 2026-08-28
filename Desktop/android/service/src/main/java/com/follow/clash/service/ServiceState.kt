package com.follow.clash.service

object ServiceState {
    @Volatile
    var options: com.follow.clash.service.models.VpnOptions? = null

    @Volatile
    var runTime: Long = 0L

    @Volatile
    var notificationParams: com.follow.clash.service.models.NotificationParams? = null
}
