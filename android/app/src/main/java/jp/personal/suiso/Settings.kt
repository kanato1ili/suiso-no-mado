package jp.personal.suiso

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import java.util.Calendar
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/** 壁紙の設定。設定画面（MainActivity）・壁紙（TankWallpaper）・ウィジェットで共有する */
object Settings {
    const val FILE = "wall"

    /** 傾きの強さの初期値（ひかえめ） */
    const val TILT = 0.45

    /** アイコンの後ろの影の範囲（画面の高さに対する%）の初期値 */
    const val LOW = 32
    const val HIGH = 34

    fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)
    fun on(p: SharedPreferences, key: String, default: Boolean) = p.getBoolean(key, default)
    fun text(p: SharedPreferences, key: String, default: String): String = p.getString(key, null) ?: default
    fun tank(p: SharedPreferences) = Tanks[p.getString("tank", null)]

    /** めぐらせる水槽。何も選んでいなければ全部 */
    fun playlist(favs: Set<String>) = Tanks.all.filter { it.id in favs }.ifEmpty { Tanks.all }
    fun favs(p: SharedPreferences): Set<String> = p.getStringSet("favs", null)?.toSet() ?: emptySet()

    /** 次（dir=-1 なら前）の水槽。めぐる先が無ければ null。今の水槽が選ばれていなければ、並び順で隣にあたるものへ */
    fun next(now: Tank, favs: Set<String>, dir: Int = 1): Tank? {
        val list = playlist(favs)
        val at = Tanks.all.indexOf(now)
        val to = if (dir > 0) list.firstOrNull { Tanks.all.indexOf(it) > at } ?: list.first()
        else list.lastOrNull { Tanks.all.indexOf(it) < at } ?: list.last()
        return to.takeIf { it !== now }
    }

    /** 水槽を選ぶ。自動切り替えの時間も数え直す */
    fun choose(p: SharedPreferences, t: Tank) = p.edit().putString("tank", t.id).putLong("turnAt", 0).apply()

    /** ウィジェットの「前・次の水槽」。お気に入りが2つ以上あればその中を、無ければ全部を行き来する */
    fun step(p: SharedPreferences, dir: Int) {
        next(tank(p), favs(p).takeIf { it.size > 1 } ?: emptySet(), dir)?.let { choose(p, it) }
    }

    /**
     * 時間が来ていたら次の水槽へ替え、その次までのミリ秒を返す。めぐらないときは null。
     * 壁紙が見えている間だけ呼ぶ（端末は起こさない）。長く見ていなくても進むのは1つだけ
     */
    fun turn(p: SharedPreferences, now: Long): Long? {
        val every = (text(p, "rotate", "0").toLongOrNull() ?: 0) * 60_000
        val to = next(tank(p), favs(p))
        if (every <= 0 || to == null) return null
        val due = p.getLong("turnAt", 0)
        if (now < due && due <= now + every) return due - now
        // 初めて・時計が戻った・間隔を縮めたときは、替えずに数え直す
        val first = due == 0L || due > now + every
        p.edit().putLong("turnAt", now + every).apply { if (!first) putString("tank", to.id) }.apply()
        return every
    }

    /** 水槽を替える間隔（分）。0 は替えない */
    val ROTATE = listOf(0, 1, 3, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440)

    fun rotateName(min: Int) = when {
        min == 0 -> "替えない"
        min < 60 -> "${min}分"
        min < 1440 -> "${min / 60}時間"
        else -> "1日"
    }

    /* ── 明かり ── 昼のまま・夜のまま・時刻に合わせる。ライトや照明のある水槽は、その入り切りだけ */

    /** いま夜（ライトのある水槽なら点灯）か。ウィジェットの印と、押したときの次の状態に使う */
    fun night(p: SharedPreferences, now: Calendar = Calendar.getInstance()): Boolean {
        val t = tank(p)
        return if (!t.lampOnly && on(p, "clock", false)) dark(now) else on(p, t.nightKey, false)
    }

    /** ウィジェットの「夜」。時刻に合わせているときは、それをやめて反対にする */
    fun flipNight(p: SharedPreferences) {
        val t = tank(p)
        val to = !night(p)
        p.edit().putBoolean(t.nightKey, to).apply { if (!t.lampOnly) putBoolean("clock", false) }.apply()
    }

    fun flipFlow(p: SharedPreferences) = p.edit().putBoolean("flow", !on(p, "flow", false)).apply()

    /** shell.js の readClock と同じ式の太陽の高さで、水槽が暗いほうに寄る時刻か */
    fun dark(c: Calendar): Boolean {
        val r = PI / 180
        fun ss(a: Double, b: Double, v: Double) = ((v - a) / (b - a)).coerceIn(0.0, 1.0).let { it * it * (3 - 2 * it) }
        val dec = -23.44 * r * cos(2 * PI * (c.get(Calendar.DAY_OF_YEAR) + 9) / 365)
        val h = c.get(Calendar.HOUR_OF_DAY) + c.get(Calendar.MINUTE) / 60.0
        val a = sin(35 * r) * sin(dec) + cos(35 * r) * cos(dec) * cos((h - 12) * 15 * r)
        val dusk = ss(-.24, -.02, a) * (1 - ss(.10, .34, a))
        return maxOf(ss(-.02, .30, a), dusk * .55) < .5
    }

    /** 負荷 1〜10 */
    fun load(p: SharedPreferences): Int = (text(p, "load", "5").toIntOrNull() ?: 5).coerceIn(1, 10)

    /** コマ数を抑えるのは 1・2 だけ。3 から上は 60 コマのまま、shell.js が画質で重さを合わせる */
    fun fps(load: Int) = if (load <= 2) 30 else 60

    /** 読み込むページ。水槽か負荷が変わると変わる（＝読み込み直しが要る） */
    fun page(p: SharedPreferences) = "${tank(p).page}&q=${load(p)}#wallpaper"

    /**
     * 折りたたみのカバー画面かどうか。機種名ではなく縦横比（短辺÷長辺）で見分ける。
     * カバー: Fold7・Fold8 Ultra 0.43 / Fold8 0.63、メイン: Fold8 0.75 / Fold7・Fold8 Ultra 0.90
     */
    fun isCover(w: Int, h: Int) = minOf(w, h) < maxOf(w, h) * 0.69f

    /** おまかせ。関わる設定をまとめて替える。どれとも違えば null（個別に調整した設定） */
    enum class Preset(val label: String, val note: String, val load: Int, val tilt: String, val battery: Boolean) {
        BEAUTY("きれい優先", "細かく描き、傾きにもはっきり反応します。電池を多めに使います", 8, "1", true),
        BALANCE("バランス", "滑らかさ・画質・電池のつり合いを取ります。最初の設定です", 5, "$TILT", true),
        SAVING("電池優先", "30コマに抑え、傾きには反応しません", 2, "0", true),
    }

    fun preset(p: SharedPreferences) = Preset.entries.firstOrNull {
        load(p) == it.load && text(p, "tilt", "$TILT") == it.tilt && on(p, "battery", true) == it.battery && on(p, "saver", true)
    }

    fun apply(p: SharedPreferences, s: Preset) = p.edit().putString("load", "${s.load}").putString("tilt", s.tilt).putBoolean("battery", s.battery).putBoolean("saver", true).apply()

    /** 影の場所 shadeAt: 0=しない 1=下 3=上と下 4=上 */
    fun shadeLow(p: SharedPreferences) = when (text(p, "shadeAt", "0")) { "1", "3" -> p.getInt("shadeLow", LOW); else -> 0 }
    fun shadeHigh(p: SharedPreferences) = when (text(p, "shadeAt", "0")) { "3", "4" -> p.getInt("shadeHigh", HIGH); else -> 0 }

    /** 画面の下から y（0〜1）の所の、影のかかり方（0〜1）。shell.js の FIN と同じ式 */
    fun shadow(y: Float, low: Int, high: Int): Float {
        fun side(d: Float, to: Float): Float {
            if (to <= 0) return 0f
            val from = (to * .74f - .12f).coerceAtLeast(0f)
            val t = ((d - from) / (to - from)).coerceIn(0f, 1f)
            return 1 - t * t * (3 - 2 * t)
        }
        return maxOf(side(y, low / 100f), side(1 - y, high / 100f))
    }

    /** 壁紙が見えたときの演出。was は前に見えていた画面がカバーだったか（初めてなら null）、woke は画面を消してから解除した直後か */
    fun greet(was: Boolean?, now: Boolean, woke: Boolean, wake: Boolean, fold: Boolean) = when {
        fold && was != null && was != now -> if (now) "close" else "open"
        wake && woke -> "wake"
        else -> null
    }

    /** 電池の残りに合わせた動かし方。NORMAL=そのまま、THRIFT=画質を下げる、STILL=1枚だけ描いて止める */
    enum class Power { NORMAL, THRIFT, STILL }

    fun power(auto: Boolean, percent: Int, charging: Boolean) = when {
        !auto || charging || percent < 0 -> Power.NORMAL
        percent <= 15 -> Power.STILL
        percent <= 30 -> Power.THRIFT
        else -> Power.NORMAL
    }

    /** shell.js の Ginga.wall() に渡す。flow・night・roam・tap は stage.js が読む */
    fun toJson(p: SharedPreferences, powerSave: Boolean, sound: Boolean, power: Power = Power.NORMAL): String {
        fun num(key: String, d: Double) = p.getString(key, null)?.toDoubleOrNull() ?: d
        val t = tank(p)
        return JSONObject()
            .put("fps", if (powerSave && on(p, "saver", true)) 30 else fps(load(p)))
            .put("speed", num("speed", 1.0))
            .put("bright", p.getInt("bright", 90) / 100.0)
            .put("tilt", num("tilt", TILT))
            .put("clock", !t.lampOnly && on(p, "clock", false))
            .put("night", on(p, t.nightKey, false))
            .put("flow", on(p, "flow", false))
            .put("roam", num("roam", 0.0))
            .put("tap", text(p, "tap", "touch"))
            .put("shadeLow", shadeLow(p))
            .put("shadeHigh", shadeHigh(p))
            .put("shade", if (shadeLow(p) + shadeHigh(p) > 0) p.getInt("shade", 50) / 100.0 else 0.0)
            .put("eco", power == Power.THRIFT)
            .put("still", power == Power.STILL)
            .put("turn", on(p, "turn", true))
            .put("sound", if (sound) p.getInt("volume", 50) / 100.0 else 0.0)
            .toString()
    }
}
