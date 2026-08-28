package com.proxy.desktop.vpn

import android.content.Context
import java.io.File

/** 对齐 Flutter CoreController.initGeo — 规则文件写入 Core home 目录 */
object GeoAssets {
    private val FILES = listOf("GEOIP.dat", "GEOSITE.dat")

    fun ensure(context: Context, homeDir: File) {
        homeDir.mkdirs()
        for (name in FILES) {
            val dest = File(homeDir, name)
            if (dest.exists() && dest.length() > 1024) continue
            runCatching {
                context.assets.open("data/$name").use { input ->
                    dest.outputStream().use { output -> input.copyTo(output) }
                }
            }.onFailure {
                throw IllegalStateException("缺少 Geo 规则文件 $name，请重新编译 APK")
            }
        }
    }
}
