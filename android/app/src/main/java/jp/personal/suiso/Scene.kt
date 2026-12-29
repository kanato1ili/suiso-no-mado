package jp.personal.suiso

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.util.Log
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * 隠れる直前の景色。次に見えたとき最初から読み込むことになっても、描けるまでこれを見せる。
 * アプリごと片付けられても残るよう、ファイルに置く（画面の大きさごとに、最後の1枚だけ）
 */
object Scene {
    private val io = Executors.newSingleThreadExecutor()

    private fun file(c: Context, w: Int, h: Int, tank: Tank) = File(c.cacheDir, "scene-${w}x$h-${Integer.toHexString(tank.page.hashCode())}.jpg")

    fun put(c: Context, w: Int, h: Int, tank: Tank, b: Bitmap) = io.execute {
        try {
            val to = file(c, w, h, tank)
            val part = File(c.cacheDir, "scene.part")
            part.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 92, it) }
            if (part.renameTo(to)) c.cacheDir.listFiles { f -> f.name.startsWith("scene-${w}x$h-") && f.name != to.name }?.forEach { it.delete() }
        } catch (e: Exception) {
            Log.w("Suiso", "scene: $e")   // 空きがないなど。次は幕を見せるだけ
        }
    }

    /** same=いまの水槽の景色か。違えば、見えない間か見えた瞬間に水槽が替わっている */
    class Kept(val picture: Bitmap, val same: Boolean)

    fun get(c: Context, w: Int, h: Int, tank: Tank): Kept? {
        val now = file(c, w, h, tank)
        val f = now.takeIf { it.exists() } ?: c.cacheDir.listFiles { f -> f.name.startsWith("scene-${w}x$h-") }?.maxByOrNull { it.lastModified() } ?: return null
        return BitmapFactory.decodeFile(f.path)?.let { Kept(it, f == now) }
    }
}

/** ページを最初から読み込んだときの控え。なぜ読み込み直したかを、計測の表示で見られるようにする */
object Loads {
    private const val KEEP = 20
    private var first = true

    /** why=この壁紙が覚えている理由。アプリが起動して最初の1回は、前に終わった理由を端末に聞く */
    fun note(c: Context, why: String) {
        val p = c.getSharedPreferences("loads", Context.MODE_PRIVATE)
        val reason = if (first) "アプリの起動" + ended(c) else why
        first = false
        Log.i("Suiso", "fresh load: $reason")
        val now = SimpleDateFormat("M/d H:mm", Locale.JAPAN).format(Date())
        p.edit().putString("log", (lines(p.getString("log", "")) + "$now|$reason").takeLast(KEEP).joinToString("\n")).apply()
    }

    fun text(c: Context) = sum(lines(c.getSharedPreferences("loads", Context.MODE_PRIVATE).getString("log", "")))

    private fun lines(s: String?) = s.orEmpty().split("\n").filter { "|" in it }

    /** 「日時|理由」の並びから、理由ごとの回数と、最後の3回 */
    fun sum(log: List<String>): String {
        if (log.isEmpty()) return ""
        val count = log.groupingBy { it.substringAfter("|") }.eachCount().entries.sortedByDescending { it.value }
        return "読み込み直し（最近の${log.size}回）\n" + count.joinToString("") { " ${it.value}回 ${it.key}\n" } +
            "最後 " + log.takeLast(3).reversed().joinToString("、") { it.substringBefore("|") }
    }

    private fun ended(c: Context): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return ""
        val last = try {
            c.getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(c.packageName, 0, 5).firstOrNull { it.processName == c.packageName }
        } catch (e: Exception) {
            null
        } ?: return ""
        return "（前の終わり: " + when (last.reason) {
            ApplicationExitInfo.REASON_LOW_MEMORY -> "メモリ不足"
            ApplicationExitInfo.REASON_SIGNALED -> "強制終了${last.status}"
            ApplicationExitInfo.REASON_CRASH, ApplicationExitInfo.REASON_CRASH_NATIVE -> "異常終了"
            ApplicationExitInfo.REASON_ANR -> "応答なし"
            ApplicationExitInfo.REASON_USER_REQUESTED -> "停止か更新"
            ApplicationExitInfo.REASON_DEPENDENCY_DIED -> "WebViewなどの終了"
            ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "使いすぎ"
            else -> "番号${last.reason}"
        } + "）"
    }
}
