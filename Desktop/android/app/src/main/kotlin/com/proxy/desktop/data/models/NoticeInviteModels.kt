package com.proxy.desktop.data.models

data class UserNotice(
    val id: Int,
    val title: String,
    val content: String,
    val show: Int = 1,
    val imgUrl: String? = null,
    val tags: List<String> = emptyList(),
    val createdAt: Long = 0,
    val updatedAt: Long = 0
)

data class InviteCode(
    val id: Int,
    val code: String,
    val status: Int = 0,
    val pv: Int = 0,
    val createdAt: Long = 0
)

data class InviteData(
    val codes: List<InviteCode> = emptyList(),
    val totalInvites: Int = 0,
    val totalEarned: Double = 0.0,
    val confirmingCommission: Double = 0.0,
    val commissionRate: Int = 0,
    val availableCommission: Double = 0.0
)

data class UserCommConfig(
    val withdrawMethods: List<String> = emptyList(),
    val currency: String = "CNY",
    val currencySymbol: String = "¥",
    val withdrawClose: Boolean = false
)
