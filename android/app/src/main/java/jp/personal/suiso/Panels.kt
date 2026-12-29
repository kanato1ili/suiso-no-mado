package jp.personal.suiso

import android.app.PendingIntent
import android.app.WallpaperManager
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.SizeF
import android.widget.RemoteViews
import android.widget.Toast

/** ホームに置けるウィジェットの種類。どれも同じ水槽を映し、いっしょに変わる */
enum class Panel(val provider: Class<out PanelWidget>, val layout: Int, val label: String, val minW: Float, val minH: Float) {
    CONTROL(ControlWidget::class.java, R.layout.widget, "全部入り", 200f, 90f),
    BAR(BarWidget::class.java, R.layout.widget_bar, "餌・水流・夜・左右", 200f, 40f),
    TANK(TankWidget::class.java, R.layout.widget_tank, "水槽の切り替え", 140f, 36f),
    LOOK(LookWidget::class.java, R.layout.widget_look, "左右に見渡す", 80f, 40f),
    FEED(FeedWidget::class.java, R.layout.widget_feed, "餌やり", 40f, 40f);

    /** その部品がある種類か（無い部品へ書き込むと、ホームでウィジェットごと表示されなくなる） */
    val hasTank get() = this == CONTROL || this == TANK
    val hasFeed get() = this == CONTROL || this == BAR || this == FEED
    val hasLook get() = this == CONTROL || this == BAR || this == LOOK
    val hasWater get() = this == CONTROL || this == BAR
}

class ControlWidget : PanelWidget(Panel.CONTROL)
class BarWidget : PanelWidget(Panel.BAR)
class TankWidget : PanelWidget(Panel.TANK)
class LookWidget : PanelWidget(Panel.LOOK)
class FeedWidget : PanelWidget(Panel.FEED)

abstract class PanelWidget(private val kind: Panel) : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = ids.forEach { Panels.update(c, m, kind, it) }
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) = Panels.update(c, m, kind, id)

    override fun onReceive(c: Context, i: Intent) {
        val n = i.getIntExtra(Panels.ARG, 1)
        val p = Settings.prefs(c)
        when (i.action) {
            Panels.FEED -> tell(c) { TankWallpaper.command("feed()") }
            Panels.LOOK -> tell(c) { TankWallpaper.command("move($n)") }
            // 水流・明かり・水槽は設定を変えるだけ。壁紙は設定の変わり目を見て動く
            Panels.FLOW -> tell(c) { Settings.flipFlow(p); Panels.show(c) }
            Panels.NIGHT -> tell(c) { Settings.flipNight(p); Panels.show(c) }
            Panels.TANK -> tell(c) { Settings.step(p, n); Panels.show(c) }
            else -> super.onReceive(c, i)
        }
    }

    private fun tell(c: Context, send: () -> Unit) {
        if (WallpaperManager.getInstance(c).wallpaperInfo?.packageName == c.packageName) send()
        else Toast.makeText(c.applicationContext, R.string.widget_no_wallpaper, Toast.LENGTH_LONG).show()
    }
}

/** ウィジェットを描き直し、押しどころをつなぐ */
object Panels {
    const val FEED = "jp.personal.suiso.FEED"
    const val LOOK = "jp.personal.suiso.LOOK"
    const val FLOW = "jp.personal.suiso.FLOW"
    const val NIGHT = "jp.personal.suiso.NIGHT"
    const val TANK = "jp.personal.suiso.TANK"
    const val ARG = "n"

    private const val FADE = 560L   // res/anim/widget_in・out の長さより少し長く
    private val main = Handler(Looper.getMainLooper())
    private var drawnAt = -FADE
    private val side = HashMap<Int, Int>()   // ウィジェットごとに、いま表に出ている絵（0 か 1）
    private var shown = ""   // 最後に描いた状態（空なら、このプロセスではまだ）

    /** ウィジェットの絵が変わる設定か */
    val KEYS = setOf("tank", "flow", "night", "clock") + Tanks.all.map { it.nightKey }

    /** 水槽・水流・明かりが変わっていたら描き直す */
    fun show(c: Context) {
        val p = Settings.prefs(c)
        val now = "${Settings.tank(p).id} ${Settings.on(p, "flow", false)} ${Settings.night(p)}"
        if (now == shown) return
        shown = now
        // 続けて変わったら1回にまとめ、前の動きが終わってから次を渡す（途中で替えると絵が飛ぶ）
        main.removeCallbacksAndMessages(null)
        val app = c.applicationContext
        main.postDelayed({
            drawnAt = SystemClock.uptimeMillis()
            val m = AppWidgetManager.getInstance(app)
            for (kind in Panel.entries) m.getAppWidgetIds(ComponentName(app, kind.provider)).forEach { update(app, m, kind, it) }
        }, (drawnAt + FADE - SystemClock.uptimeMillis()).coerceIn(40, FADE))
    }

    fun update(c: Context, m: AppWidgetManager, kind: Panel, id: Int) {
        val o = m.getAppWidgetOptions(id)
        val next = 1 - (side[id] ?: 1)
        side[id] = next
        // Fold はカバーとメインで大きさが違うので、それぞれの大きさの絵を渡す
        @Suppress("DEPRECATION")
        val sizes = o.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
        if (!sizes.isNullOrEmpty()) {
            val all = sizes.distinct().take(8)
            m.updateAppWidget(id, RemoteViews(all.associateWith { views(c, it.width, it.height, all.size, next, kind) }))
        } else {
            fun dp(key: String, or: Float) = o.getInt(key, 0).takeIf { it > 0 }?.toFloat() ?: or
            val tall = views(c, dp(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, kind.minW), dp(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, kind.minH), 2, next, kind)
            val wide = views(c, dp(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, kind.minW), dp(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, kind.minH), 2, next, kind)
            m.updateAppWidget(id, RemoteViews(wide, tall))
        }
    }

    fun views(c: Context, w: Float, h: Float, share: Int, side: Int, kind: Panel) = RemoteViews(c.packageName, kind.layout).apply {
        val p = Settings.prefs(c)
        val t = Settings.tank(p)
        val flow = Settings.on(p, "flow", false)
        val night = Settings.night(p)
        setImageViewBitmap(if (side == 0) R.id.art0 else R.id.art1, WidgetArt.draw(c, kind, t, w.coerceAtLeast(kind.minW), h.coerceAtLeast(kind.minH), flow, night, share))
        setDisplayedChild(R.id.art, side)
        fun bind(id: Int, action: String, n: Int, words: String) {
            setContentDescription(id, words)
            val intent = Intent(action).setComponent(ComponentName(c, ControlWidget::class.java)).putExtra(ARG, n)
            setOnClickPendingIntent(id, PendingIntent.getBroadcast(c, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        }
        if (kind.hasTank) { bind(R.id.prev, TANK, -1, "前の水槽へ。いまは${t.name}"); bind(R.id.next, TANK, 1, "次の水槽へ。いまは${t.name}") }
        if (kind.hasFeed) bind(R.id.feed, FEED, 1, t.feed)
        if (kind.hasLook) { bind(R.id.left, LOOK, -1, "左を見る"); bind(R.id.right, LOOK, 1, "右を見る") }
        if (kind.hasWater) { bind(R.id.flow, FLOW, 1, t.flow + if (flow) "、オン" else "、オフ"); bind(R.id.night, NIGHT, 1, t.night + if (night) "、オン" else "、オフ") }
    }
}
