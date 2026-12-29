package jp.personal.suiso

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.Calendar
import java.util.GregorianCalendar

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h914dp-xxhdpi")
class TanksTest {
    private val c get() = RuntimeEnvironment.getApplication()
    private val p get() = Settings.prefs(c)

    @Before fun clear() { p.edit().clear().commit() }

    private fun save(name: String, b: Bitmap) = File(System.getProperty("shots")!!, "$name.png").apply { parentFile!!.mkdirs() }.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }

    @Test fun 水槽の言葉と並びがWeb版と同じ() {
        val order = Regex("""src="tanks/(\w+)\.js"""").findAll(File("../../index.html").readText()).map { it.groupValues[1] }.toList()
        assertEquals(order, Tanks.all.map { it.id })
        for (t in Tanks.all) {
            val js = File("../../tanks/${t.id}.js").readText()
            assertTrue(t.id, "name: '${t.name}', sub: '${t.sub}'" in js)
            val tools = Regex("""\btools: \{([^}]*)\}""").find(js)?.groupValues?.get(1) ?: ""
            fun tool(k: String, d: String) = Regex("$k: '([^']*)'").find(tools)?.groupValues?.get(1) ?: d
            assertEquals(t.id, listOf(tool("feed", "餌をやる"), tool("flow", "水流"), tool("night", "夜")), listOf(t.feed, t.flow, t.night))
        }
    }

    @Test fun 夜と水流と時刻() {
        fun json() = JSONObject(Settings.toJson(p, false, false))
        assertFalse(Settings.night(p)); Settings.flipNight(p); assertTrue(Settings.night(p)); assertTrue(json().getBoolean("night"))
        Settings.choose(p, Tanks["deep"]); assertFalse("ライトは夜と別に覚える", Settings.night(p))
        Settings.flipNight(p); assertTrue(json().getBoolean("night"))
        Settings.choose(p, Tanks["reef"]); assertTrue(Settings.night(p))
        Settings.flipFlow(p); assertTrue(json().getBoolean("flow"))
        fun at(m: Int, h: Int) = GregorianCalendar(2026, m, 21, h, 0) as Calendar
        assertFalse(Settings.dark(at(Calendar.JUNE, 12))); assertFalse(Settings.dark(at(Calendar.DECEMBER, 12)))
        assertTrue(Settings.dark(at(Calendar.JUNE, 23))); assertTrue(Settings.dark(at(Calendar.DECEMBER, 18))); assertFalse(Settings.dark(at(Calendar.JUNE, 17)))
        p.edit().putBoolean("clock", true).commit(); assertTrue(json().getBoolean("clock"))
        val was = Settings.night(p); Settings.flipNight(p); assertEquals(!was, Settings.night(p)); assertFalse(json().getBoolean("clock"))
        p.edit().putBoolean("clock", true).commit(); Settings.choose(p, Tanks["jelly"]); assertFalse("照明の水槽は時刻に合わせない", json().getBoolean("clock"))
    }

    @Test fun 水槽の順送りと自動切り替え() {
        Settings.step(p, -1); assertEquals("ancient", Settings.tank(p).id); Settings.step(p, 1); assertEquals("tropical", Settings.tank(p).id)
        p.edit().putStringSet("favs", setOf("reef", "deep")).putString("rotate", "10").commit()
        Settings.step(p, 1); assertEquals("reef", Settings.tank(p).id)
        val t0 = 1_000_000L; assertEquals(600_000L, Settings.turn(p, t0)); assertEquals("reef", Settings.tank(p).id)
        assertEquals(500_000L, Settings.turn(p, t0 + 100_000)); Settings.turn(p, t0 + 600_001); assertEquals("deep", Settings.tank(p).id)
        p.edit().putStringSet("favs", setOf("deep")).commit(); assertNull(Settings.turn(p, t0))
    }

    @Test fun ウィジェットの絵() {
        for ((k, w, h) in listOf(Triple(Panel.CONTROL, 340f, 124f), Triple(Panel.BAR, 340f, 76f), Triple(Panel.TANK, 260f, 56f), Triple(Panel.LOOK, 150f, 70f), Triple(Panel.FEED, 76f, 80f))) {
            save("preview_${k.name.lowercase()}", WidgetArt.draw(c, k, Tanks["reef"], w, h, false, false, 1))
        }
        val s = 3; val sheet = Bitmap.createBitmap(700 * s, 6 * 136 * s, Bitmap.Config.ARGB_8888); val g = Canvas(sheet)
        Tanks.all.forEachIndexed { i, t ->
            val x = (i % 2) * 350f * s; val y = (i / 2) * 136f * s
            g.save(); g.clipRect(x, y, x + 350 * s, y + 136 * s); g.drawColor(if (i % 3 == 0) 0xFFB9D8C8.toInt() else t.deep or (0xFF shl 24))
            g.drawBitmap(WidgetArt.draw(c, Panel.CONTROL, t, 340f, 124f, i % 2 == 0, i % 3 == 0, 1), null, android.graphics.RectF(x + 5 * s, y + 6 * s, x + 345 * s, y + 130 * s), android.graphics.Paint(3)); g.restore()
        }
        save("widgets", sheet)
    }

    /** ホームに出すのと同じ RemoteViews を組み、無い部品へ書いていないこと・押しどころが全部つながっていることを見る */
    @Test fun ウィジェットの部品() {
        for (k in Panel.entries) for (side in 0..1) {
            val v = Panels.views(c, 300f, 110f, 1, side, k).apply(c, android.widget.FrameLayout(c))
            fun has(id: Int, on: Boolean) = assertEquals("$k", on, v.findViewById<View>(id)?.hasOnClickListeners() ?: false)
            has(R.id.feed, k.hasFeed); has(R.id.left, k.hasLook); has(R.id.right, k.hasLook); has(R.id.flow, k.hasWater); has(R.id.night, k.hasWater); has(R.id.prev, k.hasTank); has(R.id.next, k.hasTank)
        }
    }

    /** 押したときに届く合図を受け手へ渡し、設定が変わること。壁紙にしていないときは何も変えない */
    @Test fun ウィジェットを押す() {
        fun press(id: Int) {
            val v = Panels.views(c, 300f, 110f, 1, 0, Panel.CONTROL).apply(c, android.widget.FrameLayout(c))
            val app = shadowOf(c); app.clearBroadcastIntents(); v.findViewById<View>(id).performClick(); org.robolectric.shadows.ShadowLooper.idleMainLooper()
            val i = app.broadcastIntents.single { it.action!!.startsWith("jp.personal.suiso.") }
            assertEquals(ControlWidget::class.java.name, i.component!!.className); sent = i
        }
        press(R.id.flow); ControlWidget().onReceive(c, sent!!); assertFalse("壁紙でないとき", Settings.on(p, "flow", false))
        val home = android.content.ComponentName(c, TankWallpaper::class.java)
        shadowOf(c).grantPermissions("android.permission.SET_WALLPAPER_COMPONENT")
        android.app.WallpaperManager::class.java.getMethod("setWallpaperComponent", android.content.ComponentName::class.java).invoke(android.app.WallpaperManager.getInstance(c), home)
        assertEquals(c.packageName, android.app.WallpaperManager.getInstance(c).wallpaperInfo?.packageName)
        fun go(id: Int, action: String, n: Int) { p.edit().clear().commit(); press(id); assertEquals(action, sent!!.action); assertEquals(n, sent!!.getIntExtra(Panels.ARG, 9)) }
        // 受け手が自動で動く環境でも手で渡す環境でも同じ結果になるよう、設定を戻してから1回だけ渡す
        fun hand() { p.edit().clear().commit(); ControlWidget().onReceive(c, sent!!) }
        go(R.id.flow, Panels.FLOW, 1); hand(); assertTrue(Settings.on(p, "flow", false))
        go(R.id.night, Panels.NIGHT, 1); hand(); assertTrue(Settings.night(p))
        go(R.id.next, Panels.TANK, 1); hand(); assertEquals("jelly", Settings.tank(p).id)
        go(R.id.prev, Panels.TANK, -1); hand(); assertEquals("ancient", Settings.tank(p).id)
        go(R.id.left, Panels.LOOK, -1); go(R.id.right, Panels.LOOK, 1); go(R.id.feed, Panels.FEED, 1)
    }
    private var sent: android.content.Intent? = null

    @Test fun ライセンスの文() {
        val t = RuntimeEnvironment.getApplication().assets.open("licenses.txt").bufferedReader().use { it.readText() }
        listOf("kanato1ili", "three.js", "Material Components", "Apache License", "END OF TERMS AND CONDITIONS").forEach { assertTrue(it, it in t) }
        val a = org.robolectric.Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val hit = ArrayList<android.view.View>(); a.window.decorView.findViewsWithText(hit, "ライセンス", android.view.View.FIND_VIEWS_WITH_TEXT)
        assertTrue(hit.single().performClick()); assertTrue(org.robolectric.shadows.ShadowDialog.getLatestDialog().isShowing); a.finish()
    }

    @Test fun 傾きの向き() {
        fun tilt(x: Float, y: Float, z: Float) = Tilt().apply { feed(0f, 7f, 7f, android.view.Surface.ROTATION_0, 1_000_000L); feed(x, y, z, android.view.Surface.ROTATION_0, 34_000_000L) }
        assertTrue(tilt(2f, 6.8f, 6.8f).x > .3f); assertTrue(tilt(-2f, 6.8f, 6.8f).x < -.3f)   // 右の縁が上がると gx は正
        assertTrue(tilt(0f, 8.5f, 4.9f).y > .3f); assertTrue(tilt(0f, 4.9f, 8.5f).y < -.3f)
    }

    @Test fun 電池と画面の演出と渡す値() {
        assertEquals(Settings.Power.STILL, Settings.power(true, 15, false)); assertEquals(Settings.Power.THRIFT, Settings.power(true, 30, false)); assertEquals(Settings.Power.NORMAL, Settings.power(true, 10, true)); assertEquals(Settings.Power.NORMAL, Settings.power(false, 5, false))
        assertEquals("open", Settings.greet(true, false, false, true, true)); assertEquals("wake", Settings.greet(null, true, true, true, true)); assertNull(Settings.greet(true, false, false, true, false))
        p.edit().putString("roam", "2.5").putString("tap", "feed").putString("shadeAt", "1").putInt("shadeLow", 40).putInt("shade", 60).commit()
        val o = JSONObject(Settings.toJson(p, true, true, Settings.Power.THRIFT))
        assertEquals(2.5, o.getDouble("roam"), 0.0); assertEquals("feed", o.getString("tap")); assertEquals(40, o.getInt("shadeLow")); assertEquals(0, o.getInt("shadeHigh")); assertEquals(.6, o.getDouble("shade"), 1e-6)
        for (v in listOf("quiet", "touch")) { p.edit().putString("tap", v).commit(); assertEquals(v, JSONObject(Settings.toJson(p, true, true, Settings.Power.NORMAL)).getString("tap")) }
        assertEquals(30, o.getInt("fps")); assertTrue(o.getBoolean("eco")); assertFalse(o.getBoolean("still")); assertEquals(.5, o.getDouble("sound"), 1e-6)
    }

    private fun screen(name: String, w: Int, h: Int, id: String) {
        p.edit().putString("tank", id).putBoolean("guided", true).putString("shadeAt", "3").commit()
        val a = Robolectric.buildActivity(MainActivity::class.java).setup().get(); org.robolectric.shadows.ShadowLooper.idleMainLooper(); Thread.sleep(400); org.robolectric.shadows.ShadowLooper.idleMainLooper()
        val root = (a.findViewById<android.view.ViewGroup>(android.R.id.content)).getChildAt(0)
        root.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY)); root.layout(0, 0, w, h)
        val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); root.draw(Canvas(b)); save(name, b)
        a.finish()
    }

    @Test fun 設定画面() { screen("main-reef", 1233, 9600, "reef"); screen("main-deep", 1233, 9600, "deep") }

    @Test @Config(sdk = [35], qualifiers = "w800dp-h720dp-xhdpi") fun 設定画面を開いた形() = screen("main-wide", 1600, 1440, "goldfish")
}
