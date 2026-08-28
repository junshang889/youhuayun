package com.proxy.desktop.data.models

data class Plan(
    val id: Int,
    val groupId: Int = 0,
    val transferEnable: Int = 0,
    val name: String,
    val show: Int = 1,
    val sort: Int? = null,
    val renew: Int = 0,
    val content: String = "",
    val monthPrice: Int? = null,
    val quarterPrice: Int? = null,
    val halfYearPrice: Int? = null,
    val yearPrice: Int? = null,
    val twoYearPrice: Int? = null,
    val threeYearPrice: Int? = null,
    val onetimePrice: Int? = null,
    val resetPrice: Int? = null,
    val resetTrafficMethod: Int? = null,
    val capacityLimit: Int? = null,
    val speedLimit: Int? = null,
    val deviceLimit: Int? = null
)

data class Order(
    val tradeNo: String,
    val status: Int,
    val actualAmount: Int? = null,
    val totalAmount: Int? = null,
    val balanceAmount: Int? = null,
    val createdAt: Long = 0,
    val updatedAt: Long? = null,
    val planId: Int? = null,
    val type: Int? = null,
    val period: String? = null,
    val plan: Plan? = null
)

data class PaymentMethod(
    val id: Int,
    val name: String,
    val payment: String,
    val icon: String? = null,
    val handlingFeeFixed: Int? = null,
    val handlingFeePercent: Int? = null
)

data class PlanPeriodOption(
    val key: String,
    val label: String,
    val price: Int
)

data class CheckoutResult(
    val isSuccess: Boolean = false,
    val paymentUrl: String? = null,
    val qrCode: String? = null
)

data class CouponResult(
    val id: Int? = null,
    val name: String? = null,
    val type: Int? = null,
    val value: Int? = null
)

data class UserInfo(
    val email: String? = null,
    val balance: Long? = null,
    val commissionBalance: Long? = null
)
