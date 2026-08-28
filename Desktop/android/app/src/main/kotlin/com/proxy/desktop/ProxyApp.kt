package com.proxy.desktop

import android.app.Application
import com.follow.clash.common.GlobalState

class ProxyApp : Application() {
    override fun onCreate() {
        super.onCreate()
        GlobalState.init(this)
    }
}
