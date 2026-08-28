package com.proxy.desktop.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.models.CheckoutResult
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.PaymentMethod
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.ui.ShopTab
import com.proxy.desktop.ui.ShopUiState
import com.proxy.desktop.ui.theme.VpnOrange
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedOnPrimary
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.PERIOD_LABELS
import com.proxy.desktop.util.formatCents
import com.proxy.desktop.util.formatOrderAmount
import com.proxy.desktop.util.orderStatusText
import com.proxy.desktop.util.parsePlanContent
import com.proxy.desktop.util.planDisplayPrice
import com.proxy.desktop.util.planPeriodsForPurchase
import com.proxy.desktop.util.planPurchasePeriods
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShopScreen(
    state: ShopUiState,
    onBack: () -> Unit,
    onTab: (ShopTab) -> Unit,
    onReload: () -> Unit,
    onBuyPlan: (Plan, String?) -> Unit,
    onRepayOrder: (Order) -> Unit,
    onCancelOrder: (Order) -> Unit,
    embedded: Boolean = false
) {
    if (!embedded) {
        BackHandler(onBack = onBack)
    }

    val primary = themedPrimary()

    Column(
        Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (!embedded) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "返回", tint = primary)
                }
            } else {
                Spacer(Modifier.width(12.dp))
            }
            Text(
                if (embedded) "选购套餐" else "商城",
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = themedTextPrimary()
            )
            Spacer(Modifier.weight(1f))
            state.balance?.let {
                Text(formatCents(it.toInt()), color = primary, fontSize = 14.sp, modifier = Modifier.padding(end = 16.dp))
            }
        }

        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            ShopTabButton("套餐", selected = state.tab == ShopTab.Plans) { onTab(ShopTab.Plans) }
            ShopTabButton("订单", selected = state.tab == ShopTab.Orders) { onTab(ShopTab.Orders) }
        }

        state.error?.let {
            Text(it, color = VpnRed, modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp), fontSize = 14.sp)
        }

        if (state.loading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = primary)
            }
            return
        }

        when (state.tab) {
            ShopTab.Plans -> PlansTab(
                plans = state.plans,
                onBuy = onBuyPlan,
                onReload = onReload
            )
            ShopTab.Orders -> OrdersTab(
                orders = state.orders,
                onRepay = onRepayOrder,
                onCancel = onCancelOrder,
                onReload = onReload
            )
        }
    }
}

@Composable
private fun ShopTabButton(label: String, selected: Boolean, onClick: () -> Unit) {
    val primary = themedPrimary()
    Box(
        Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) primary else themedSurface())
            .clickable(onClick = onClick)
            .padding(horizontal = 20.dp, vertical = 8.dp)
    ) {
        Text(label, color = if (selected) themedOnPrimary() else themedTextSecondary(), fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun PlansTab(
    plans: List<Plan>,
    onBuy: (Plan, String?) -> Unit,
    onReload: () -> Unit
) {
    if (plans.isEmpty()) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("暂无可用套餐", color = themedTextSecondary())
                OutlinedButton(onClick = onReload, modifier = Modifier.padding(top = 12.dp)) {
                    Text("刷新")
                }
            }
        }
        return
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        plans.forEach { plan ->
            PlanCard(plan = plan, onBuy = onBuy)
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun PlanCard(plan: Plan, onBuy: (Plan, String?) -> Unit) {
    val soldOut = plan.capacityLimit == 0
    val periods = planPurchasePeriods(plan).filter { it.key != "reset_price" }
    val displayPrice = planDisplayPrice(plan)
    val features = parsePlanContent(plan.content)
    val canBuyReset = plan.resetPrice != null && plan.resetPrice > 0

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(plan.name, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
            Row(verticalAlignment = Alignment.Bottom) {
                Text(
                    displayPrice?.let { formatCents(it.price) } ?: "—",
                    fontWeight = FontWeight.Bold,
                    fontSize = 22.sp,
                    color = themedPrimary()
                )
                displayPrice?.let {
                    Text(" / ${it.label}", color = themedTextSecondary(), fontSize = 13.sp, modifier = Modifier.padding(start = 4.dp, bottom = 2.dp))
                }
            }
            Text(
                "流量 ${if (plan.transferEnable > 0) "${plan.transferEnable} GB" else "不限"}",
                color = themedTextSecondary(),
                fontSize = 13.sp,
                modifier = Modifier.padding(top = 4.dp)
            )
            if (features.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                features.take(5).forEach { f ->
                    Text("• $f", color = themedTextSecondary(), fontSize = 13.sp)
                }
            }
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { onBuy(plan, null) },
                    enabled = !soldOut && periods.isNotEmpty(),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = themedPrimary())
                ) {
                    Text(if (soldOut) "已售罄" else "购买")
                }
                if (canBuyReset) {
                    OutlinedButton(
                        onClick = { onBuy(plan, "reset_price") },
                        enabled = !soldOut,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("购流量")
                    }
                }
            }
        }
    }
}

@Composable
private fun OrdersTab(
    orders: List<Order>,
    onRepay: (Order) -> Unit,
    onCancel: (Order) -> Unit,
    onReload: () -> Unit
) {
    if (orders.isEmpty()) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("暂无订单", color = themedTextSecondary())
                OutlinedButton(onClick = onReload, modifier = Modifier.padding(top = 12.dp)) {
                    Text("刷新")
                }
            }
        }
        return
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        orders.forEach { order ->
            OrderCard(order = order, onRepay = onRepay, onCancel = onCancel)
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun OrderCard(order: Order, onRepay: (Order) -> Unit, onCancel: (Order) -> Unit) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(Modifier.padding(16.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(order.tradeNo, fontSize = 13.sp, color = themedTextSecondary())
                Text(orderStatusText(order.status), color = if (order.status == 0) VpnOrange else themedTextSecondary(), fontSize = 13.sp)
            }
            Text(
                buildString {
                    append(order.plan?.name ?: "套餐 #${order.planId}")
                    order.period?.let { append(" · ${PERIOD_LABELS[it] ?: it}") }
                },
                color = themedTextPrimary(),
                fontSize = 15.sp,
                modifier = Modifier.padding(top = 6.dp)
            )
            Text(formatOrderAmount(order), fontWeight = FontWeight.Bold, color = themedPrimary(), fontSize = 18.sp, modifier = Modifier.padding(top = 4.dp))
            if (order.status == 0) {
                Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { onRepay(order) }, shape = RoundedCornerShape(8.dp)) {
                        Text("继续支付")
                    }
                    OutlinedButton(
                        onClick = { onCancel(order) },
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = VpnRed)
                    ) {
                        Text("取消")
                    }
                }
            }
        }
    }
}

private enum class PayStep { Period, Pay, Waiting, Done, Failed }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlanPaySheet(
    visible: Boolean,
    plan: Plan?,
    fixedPeriod: String?,
    repayOrder: Order?,
    onDismiss: () -> Unit,
    onVerifyCoupon: suspend (String, Int) -> Result<String>,
    onCreateOrder: suspend (String, Int, String?) -> Result<Order>,
    onGetPaymentMethods: suspend () -> Result<List<PaymentMethod>>,
    onCheckout: suspend (String, String) -> Result<CheckoutResult>,
    onCheckStatus: suspend (String) -> Int,
    onCompletePayment: suspend (String) -> Unit,
    onOpenPaymentUrl: (String) -> Unit,
    onSuccess: () -> Unit
) {
    if (!visible || (plan == null && repayOrder == null)) return

    val scope = rememberCoroutineScope()
    var step by remember(plan, repayOrder) { mutableStateOf(if (repayOrder != null) PayStep.Pay else PayStep.Period) }
    var selectedPeriod by remember(plan, fixedPeriod) {
        mutableStateOf(fixedPeriod.orEmpty())
    }
    var coupon by remember { mutableStateOf("") }
    var couponMsg by remember { mutableStateOf("") }
    var currentOrder by remember { mutableStateOf<Order?>(repayOrder) }
    var methods by remember { mutableStateOf<List<PaymentMethod>>(emptyList()) }
    var selectedMethodId by remember { mutableIntStateOf(-1) }
    var payError by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }

    val periods = remember(plan, fixedPeriod) {
        plan?.let { planPeriodsForPurchase(it, fixedPeriod) }.orEmpty()
    }

    LaunchedEffect(plan, fixedPeriod, repayOrder, visible) {
        if (!visible) return@LaunchedEffect
        step = if (repayOrder != null) PayStep.Pay else PayStep.Period
        currentOrder = repayOrder
        coupon = ""
        couponMsg = ""
        payError = ""
        methods = emptyList()
        selectedMethodId = -1
        if (plan != null) {
            selectedPeriod = fixedPeriod?.takeIf { p -> periods.any { it.key == p } }
                ?: periods.firstOrNull()?.key.orEmpty()
        }
        if (repayOrder != null || step == PayStep.Pay) {
            runCatching { onGetPaymentMethods() }.getOrNull()?.onSuccess { list ->
                methods = list
                selectedMethodId = list.firstOrNull()?.id ?: -1
            }
        }
    }

    LaunchedEffect(step, currentOrder?.tradeNo) {
        val tradeNo = currentOrder?.tradeNo ?: return@LaunchedEffect
        if (step != PayStep.Waiting) return@LaunchedEffect
        while (isActive) {
            delay(2500)
            val status = runCatching { onCheckStatus(tradeNo) }.getOrDefault(-1)
            when (status) {
                3, 4 -> {
                    runCatching { onCompletePayment(tradeNo) }
                    step = PayStep.Done
                    onSuccess()
                    break
                }
                2 -> {
                    payError = "订单已取消"
                    step = PayStep.Failed
                    break
                }
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = themedSurface()
    ) {
        Column(Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) {
            Text(
                when {
                    repayOrder != null -> "继续支付"
                    fixedPeriod == "reset_price" -> "购买流量"
                    else -> "购买 ${plan?.name.orEmpty()}"
                },
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = themedTextPrimary()
            )
            Spacer(Modifier.height(12.dp))

            when (step) {
                PayStep.Period -> {
                    Text("选择周期", color = themedTextSecondary(), fontSize = 14.sp)
                    periods.forEach { p ->
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { selectedPeriod = p.key }
                                .padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(selected = selectedPeriod == p.key, onClick = { selectedPeriod = p.key })
                            Text("${p.label}  ${formatCents(p.price)}", modifier = Modifier.padding(start = 4.dp))
                        }
                    }
                    OutlinedTextField(
                        value = coupon,
                        onValueChange = { coupon = it; couponMsg = "" },
                        label = { Text("优惠券（可选）") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    if (couponMsg.isNotBlank()) {
                        Text(couponMsg, color = if (couponMsg.contains("有效")) Color(0xFF52C41A) else VpnRed, fontSize = 13.sp)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (coupon.isNotBlank() && plan != null) {
                            OutlinedButton(
                                onClick = {
                                    scope.launch {
                                        onVerifyCoupon(coupon.trim(), plan.id)
                                            .onSuccess { couponMsg = if (it.isNotBlank()) "优惠券有效：$it" else "优惠券有效" }
                                            .onFailure { couponMsg = it.message ?: "优惠券无效" }
                                    }
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("验证") }
                        }
                        Button(
                            onClick = {
                                if (plan == null || selectedPeriod.isBlank()) return@Button
                                scope.launch {
                                    busy = true
                                    payError = ""
                                    onCreateOrder(selectedPeriod, plan.id, coupon.trim().takeIf { it.isNotEmpty() })
                                        .onSuccess { order ->
                                            currentOrder = order
                                            onGetPaymentMethods()
                                                .onSuccess { list ->
                                                    methods = list
                                                    selectedMethodId = list.firstOrNull()?.id ?: -1
                                                    step = PayStep.Pay
                                                }
                                                .onFailure { payError = it.message ?: "获取支付方式失败" }
                                        }
                                        .onFailure { payError = it.message ?: "创建订单失败" }
                                    busy = false
                                }
                            },
                            enabled = !busy && selectedPeriod.isNotBlank(),
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(containerColor = themedPrimary())
                        ) { Text(if (busy) "处理中…" else "下一步") }
                    }
                }
                PayStep.Pay -> {
                    Text("选择支付方式", color = themedTextSecondary(), fontSize = 14.sp)
                    methods.forEach { m ->
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { selectedMethodId = m.id }
                                .padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(selected = selectedMethodId == m.id, onClick = { selectedMethodId = m.id })
                            Text(m.name.ifBlank { m.payment }, modifier = Modifier.padding(start = 4.dp))
                        }
                    }
                    currentOrder?.let { Text("订单号 ${it.tradeNo}", fontSize = 13.sp, color = themedTextSecondary()) }
                    Button(
                        onClick = {
                            val order = currentOrder ?: return@Button
                            if (selectedMethodId < 0) return@Button
                            scope.launch {
                                busy = true
                                payError = ""
                                onCheckout(order.tradeNo, selectedMethodId.toString())
                                    .onSuccess { result ->
                                        when {
                                            result.isSuccess -> {
                                                runCatching { onCompletePayment(order.tradeNo) }
                                                step = PayStep.Done
                                                onSuccess()
                                            }
                                            !result.paymentUrl.isNullOrBlank() -> {
                                                onOpenPaymentUrl(result.paymentUrl)
                                                step = PayStep.Waiting
                                            }
                                            !result.qrCode.isNullOrBlank() -> {
                                                onOpenPaymentUrl(result.qrCode)
                                                step = PayStep.Waiting
                                            }
                                            else -> {
                                                payError = "无法获取支付信息"
                                                step = PayStep.Failed
                                            }
                                        }
                                    }
                                    .onFailure { payError = it.message ?: "支付请求失败"; step = PayStep.Failed }
                                busy = false
                            }
                        },
                        enabled = !busy && selectedMethodId >= 0,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = themedPrimary())
                    ) { Text(if (busy) "处理中…" else "去支付") }
                }
                PayStep.Waiting -> {
                    CircularProgressIndicator(color = themedPrimary(), modifier = Modifier.align(Alignment.CenterHorizontally))
                    Text("等待支付结果…", modifier = Modifier.align(Alignment.CenterHorizontally).padding(top = 12.dp))
                    Text("完成支付后请稍候", color = themedTextSecondary(), fontSize = 13.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
                }
                PayStep.Done -> {
                    Text("支付成功，订阅已刷新", color = Color(0xFF52C41A), modifier = Modifier.padding(vertical = 16.dp))
                    Button(onClick = onDismiss, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = themedPrimary())) {
                        Text("完成")
                    }
                }
                PayStep.Failed -> {
                    Text(payError.ifBlank { "支付失败" }, color = VpnRed)
                    Button(onClick = onDismiss, modifier = Modifier.fillMaxWidth()) { Text("关闭") }
                }
            }

            if (payError.isNotBlank() && step != PayStep.Failed) {
                Text(payError, color = VpnRed, fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}
