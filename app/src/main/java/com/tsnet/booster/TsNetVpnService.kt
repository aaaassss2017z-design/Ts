package com.tsnet.booster

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import androidx.core.app.NotificationCompat
import java.io.FileInputStream

class TsNetVpnService : VpnService() {

    companion object {
        const val ACTION_START = "com.tsnet.booster.START_VPN"
        const val ACTION_STOP = "com.tsnet.booster.STOP_VPN"
        const val ACTION_VPN_STATE = "com.tsnet.booster.VPN_STATE"
        const val EXTRA_ALLOWED_PACKAGE = "allowed_package"
        const val EXTRA_IS_RUNNING = "is_running"

        private const val CHANNEL_ID = "ts_net_vpn_channel"
        private const val NOTIFICATION_ID = 1001

        @Volatile
        var isRunning: Boolean = false
            private set

        @Volatile
        var activeAllowedPackage: String? = null
            private set
    }

    private var vpnInterface: ParcelFileDescriptor? = null
    private var drainThread: Thread? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return when (intent?.action) {
            ACTION_STOP -> {
                stopVpnInternal()
                START_NOT_STICKY
            }
            ACTION_START -> {
                val allowedPkg = intent.getStringExtra(EXTRA_ALLOWED_PACKAGE)
                startGameOnlyFirewall(allowedPkg)
                START_STICKY
            }
            else -> START_NOT_STICKY
        }
    }

    private fun startGameOnlyFirewall(allowedPackage: String?) {
        closeTunnel()
        createNotificationChannel()

        val notification = buildNotification(allowedPackage)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        val builder = Builder()
            .setSession("TS Game Firewall")
            .setMtu(1500)
            .addAddress("10.10.0.2", 32)
            .addRoute("0.0.0.0", 0)
            .addDnsServer("1.1.1.1")
            .addDnsServer("1.0.0.1")

        try {
            builder.addAddress("fd00:10::2", 128)
            builder.addRoute("::", 0)
        } catch (_: Exception) {
            // IPv6 tunnel route optional on older or restricted kernels
        }

        // Keep this app itself connected for ping/speed checks inside the dashboard
        try {
            builder.addDisallowedApplication(packageName)
        } catch (_: PackageManager.NameNotFoundException) {
        }

        // Bypass the chosen game so only it + system essentials stay directly online
        if (!allowedPackage.isNullOrBlank()) {
            try {
                builder.addDisallowedApplication(allowedPackage)
            } catch (_: PackageManager.NameNotFoundException) {
            }
        }

        // Keep Google Play Services online so game logins & anti-cheat keep working
        try {
            builder.addDisallowedApplication("com.google.android.gms")
        } catch (_: PackageManager.NameNotFoundException) {
        }

        vpnInterface = builder.establish()
        if (vpnInterface == null) {
            stopVpnInternal()
            return
        }

        isRunning = true
        activeAllowedPackage = allowedPackage
        notifyStateChanged(true, allowedPackage)

        // Drain sinkholed packets from background apps so they time out/drop cleanly
        val fd = vpnInterface!!.fileDescriptor
        drainThread = Thread {
            val input = FileInputStream(fd)
            val buffer = ByteArray(32767)
            try {
                while (!Thread.currentThread().isInterrupted && isRunning) {
                    val readBytes = input.read(buffer)
                    if (readBytes < 0) break
                    if (readBytes == 0) {
                        Thread.sleep(5)
                    }
                }
            } catch (_: Exception) {
            }
        }.apply {
            name = "TsNetSinkholeDrain"
            isDaemon = true
            start()
        }
    }

    private fun stopVpnInternal() {
        isRunning = false
        activeAllowedPackage = null
        closeTunnel()
        notifyStateChanged(false, null)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun closeTunnel() {
        drainThread?.interrupt()
        drainThread = null
        try {
            vpnInterface?.close()
        } catch (_: Exception) {
        }
        vpnInterface = null
    }

    private fun notifyStateChanged(running: Boolean, pkg: String?) {
        val stateIntent = Intent(ACTION_VPN_STATE).apply {
            setPackage(packageName)
            putExtra(EXTRA_IS_RUNNING, running)
            putExtra(EXTRA_ALLOWED_PACKAGE, pkg)
        }
        sendBroadcast(stateIntent)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "TS Game Network Firewall",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "إبقاء عزل الشبكة للألعاب نشطاً في الخلفية"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(allowedPkg: String?): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, TsNetVpnService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val targetText = if (!allowedPkg.isNullOrBlank()) {
            "العزل نشط للعبة: $allowedPkg"
        } else {
            "حجب تطبيقات الخلفية نشط"
        }

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ts)
            .setContentTitle("TS لتحسين النت — وضع اللعب")
            .setContentText(targetText)
            .setContentIntent(openPending)
            .setOngoing(true)
            .addAction(0, "إيقاف العزل", stopPending)
            .build()
    }

    override fun onRevoke() {
        stopVpnInternal()
        super.onRevoke()
    }

    override fun onDestroy() {
        closeTunnel()
        isRunning = false
        activeAllowedPackage = null
        super.onDestroy()
    }
}
