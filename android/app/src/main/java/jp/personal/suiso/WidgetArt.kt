package jp.personal.suiso

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * ウィジェットの絵。枠や板は描かず、ボタンを水の中のあぶくに見立てて、壁紙に溶け込ませる。
 * 色と生きものの影絵は、いま映している水槽に合わせて変わる。押しどころの位置は layout/widget_*.xml と揃える
 */
object WidgetArt {
    private val BOLD = Typeface.create("sans-serif", Typeface.BOLD)

    /** 上の段（水槽の名前）の高さの割合。layout/widget.xml の weight と同じ */
    private const val TOP = .4f

    fun draw(c: Context, kind: Panel, t: Tank, w: Float, h: Float, flow: Boolean, night: Boolean, share: Int): Bitmap {
        // ホームへ渡せる絵の合計には上限があるので、大きさの種類の数で分け合う
        val density = c.resources.displayMetrics.density
        val s = min(density, kotlin.math.sqrt(900_000f / share / (w * h)))
        val b = Bitmap.createBitmap((w * s).toInt().coerceAtLeast(1), (h * s).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        val g = Canvas(b).apply { scale(s, s) }
        Pen(g, t).run {
            when (kind) {
                Panel.CONTROL -> { title(0f, w, h * TOP); row(w, h * TOP, h, flow, night) }
                Panel.BAR -> row(w, 0f, h, flow, night)
                Panel.FEED -> min(w, h * .82f).let { bubble(w / 2, h * .43f, it * .40f, false); feed(w / 2, h * .43f, it * .40f); word("餌", w / 2, h * .95f, min(13f, h * .15f)) }
                Panel.LOOK -> for (d in listOf(-1, 1)) { val x = w * (.5f + d * .25f); val r = min(w * .19f, h * .42f); bubble(x, h / 2, r, false); arrow(x, h / 2, r, d) }
                Panel.TANK -> title(0f, w, h)
            }
        }
        return b
    }

    private class Pen(val g: Canvas, val t: Tank) {
        private val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
        private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = BOLD; textAlign = Paint.Align.CENTER; letterSpacing = .03f }
        private val box = RectF()

        private fun a(rgb: Int, alpha: Int) = (rgb and 0xFFFFFF) or (alpha.coerceIn(0, 255) shl 24)
        private fun fill(rgb: Int, alpha: Int = 255) = p.apply { style = Paint.Style.FILL; shader = null; color = a(rgb, alpha) }
        private fun line(width: Float, rgb: Int, alpha: Int = 255) = p.apply { style = Paint.Style.STROKE; shader = null; strokeWidth = width; color = a(rgb, alpha) }

        /** 文字は壁紙の明るさによらず読めるよう、水の色の影を敷く */
        fun word(s: String, x: Float, y: Float, size: Float, rgb: Int = t.line, room: Float = 0f) {
            text.textSize = size
            if (room > 0) { val n = text.measureText(s); if (n > room) text.textSize = size * room / n }
            text.color = a(rgb, 255)
            text.setShadowLayer(size * .35f, 0f, size * .06f, a(dark(), 235))
            g.drawText(s, x, y, text)
            g.drawText(s, x, y, text)
        }

        private fun dark() = Color.rgb((t.deep shr 16 and 255) / 2, (t.deep shr 8 and 255) / 2, (t.deep and 255) / 2)

        /** あぶく。on なら灯がともる */
        fun bubble(x: Float, y: Float, r: Float, on: Boolean) {
            p.style = Paint.Style.FILL
            p.shader = RadialGradient(x, y, r, if (on) intArrayOf(a(t.lamp, 250), a(t.lamp, 235), a(t.lamp, 215)) else intArrayOf(a(dark(), 105), a(dark(), 135), a(dark(), 185)), floatArrayOf(0f, .7f, 1f), Shader.TileMode.CLAMP)
            g.drawCircle(x, y, r, p)
            line(r * .05f, t.line, if (on) 255 else 190); g.drawCircle(x, y, r * .97f, p)
            line(r * .10f, 0xFFFFFF, if (on) 230 else 200)
            box.set(x - r * .76f, y - r * .76f, x + r * .76f, y + r * .76f)
            g.drawArc(box, 198f, 48f, false, p)
            g.drawArc(box, 258f, 4f, false, p)
        }

        private fun ink(on: Boolean) = if (on) dark() else t.line

        fun arrow(x: Float, y: Float, r: Float, dir: Int, rgb: Int = t.line) {
            line(r * .15f, rgb)
            g.drawPath(Path().apply { moveTo(x - dir * r * .16f, y - r * .32f); lineTo(x + dir * r * .18f, y); lineTo(x - dir * r * .16f, y + r * .32f) }, p)
        }

        /** 餌の粒が落ち、魚が見上げる */
        fun feed(x: Float, y: Float, r: Float) {
            fill(t.lamp)
            for ((dx, dy, s) in listOf(Triple(-.30f, -.40f, .085f), Triple(.02f, -.52f, .07f), Triple(.30f, -.34f, .09f), Triple(.06f, -.20f, .075f))) g.drawCircle(x + r * dx, y + r * dy, r * s, p)
            g.save(); g.rotate(-14f, x, y + r * .26f); fish(x, y + r * .28f, r * .98f, .42f, 0, t.line); g.restore()
        }

        fun flow(x: Float, y: Float, r: Float, on: Boolean) {
            line(r * .12f, ink(on))
            for (i in -1..1) {
                val path = Path(); val n = 24; val l = r * if (i == 0) 1.12f else .82f
                for (k in 0..n) { val u = k / n.toFloat(); val px = x - l / 2 + l * u; val py = y + i * r * .30f + sin(u * 2 * PI.toFloat() + i * .6f) * r * .085f; if (k == 0) path.moveTo(px, py) else path.lineTo(px, py) }
                g.drawPath(path, p)
            }
        }

        fun night(x: Float, y: Float, r: Float, on: Boolean) {
            if (t.lampOnly) {   // 電球
                fill(ink(on)); g.drawCircle(x, y - r * .12f, r * .27f, p)
                line(r * .10f, ink(on)); g.drawLine(x - r * .11f, y + r * .27f, x + r * .11f, y + r * .27f, p); g.drawLine(x - r * .06f, y + r * .42f, x + r * .06f, y + r * .42f, p)
                for (k in 0..4) { val q = PI.toFloat() * (1 + k / 4f); g.drawLine(x + cos(q) * r * .42f, y - r * .12f + sin(q) * r * .42f, x + cos(q) * r * .54f, y - r * .12f + sin(q) * r * .54f, p) }
                return
            }
            fill(ink(on))
            val moon = Path().apply { addCircle(x - r * .02f, y, r * .42f, Path.Direction.CW) }
            moon.op(Path().apply { addCircle(x + r * .20f, y - r * .13f, r * .36f, Path.Direction.CW) }, Path.Op.DIFFERENCE)
            g.drawPath(moon, p)
        }

        /** 5つのボタンの段。左・餌・水流・夜・右 */
        fun row(w: Float, y0: Float, y1: Float, flow: Boolean, night: Boolean) {
            val slot = w / 5; val h = y1 - y0; val words = h >= 54f
            val r = min(slot * .42f, h * if (words) .355f else .46f); val y = y0 + if (words) h * .39f else h / 2
            for (i in 0..4) {
                val x = slot * (i + .5f); val on = i == 2 && flow || i == 3 && night
                bubble(x, y, r, on)
                when (i) { 0 -> arrow(x, y, r, -1); 1 -> feed(x, y, r); 2 -> flow(x, y, r, on); 3 -> night(x, y, r, on); else -> arrow(x, y, r, 1) }
                if (words) word(when (i) { 0 -> "左へ"; 1 -> t.feed; 2 -> t.flow; 3 -> t.night; else -> "右へ" }, x, y1 - h * .05f, min(12f, h * .16f), room = slot * .96f)
            }
        }

        /** 水槽の名前と、前後へ替える矢印。名前の左に、その水槽の生きもの */
        fun title(y0: Float, w: Float, y1: Float) {
            val h = y1 - y0; val y = (y0 + y1) / 2; val r = min(h * .36f, 17f); val x0 = r + 4f
            for (d in listOf(-1, 1)) { val x = if (d < 0) x0 else w - x0; bubble(x, y, r, false); arrow(x, y, r, d) }
            val size = min(17f, h * .42f); val left = x0 + r + 4f; val room = w - left * 2
            text.textSize = size; val pic = size * 1.9f; val gap = size * .35f
            val n = min(text.measureText(t.name), room - pic - gap); val from = (w - n - pic - gap) / 2
            word(t.name, from + pic + gap + n / 2, y + size * .36f, size, room = room - pic - gap)
            motif(from + pic / 2, y, pic)
        }

        /** 右向きの魚。l=全長、fat=太さ、tail 0=二また 1=ひらひら 2=三日月 */
        private fun fish(x: Float, y: Float, l: Float, fat: Float, tail: Int, rgb: Int) {
            fill(rgb); val b = l * fat / 2; val n = x - l * .20f
            g.drawPath(Path().apply { moveTo(x + l * .5f, y); cubicTo(x + l * .30f, y - b * 1.25f, x - l * .02f, y - b * 1.15f, n, y - b * .18f); lineTo(n, y + b * .18f); cubicTo(x - l * .02f, y + b * 1.15f, x + l * .30f, y + b * 1.25f, x + l * .5f, y); close() }, p)
            val e = x - l * .5f; val q = l * if (tail == 1) .30f else .20f
            g.drawPath(Path().apply {
                moveTo(n + l * .04f, y)
                when (tail) {
                    1 -> { cubicTo(n - l * .1f, y - q, e, y - q * 1.1f, e - l * .06f, y - q * .55f); quadTo(e + l * .08f, y, e - l * .06f, y + q * .75f); cubicTo(e, y + q * 1.2f, n - l * .1f, y + q, n + l * .04f, y) }
                    2 -> { quadTo(n - l * .16f, y - q * .3f, e, y - q * 1.25f); quadTo(e + l * .13f, y, e, y + q * .9f); quadTo(n - l * .16f, y + q * .3f, n + l * .04f, y) }
                    else -> { lineTo(e, y - q); lineTo(e + l * .09f, y); lineTo(e, y + q) }
                }
                close()
            }, p)
            fill(dark()); g.drawCircle(x + l * .33f, y - b * .16f, l * .035f, p)
        }

        private fun fin(vararg v: Float) = g.drawPath(Path().apply { moveTo(v[0], v[1]); for (i in 2 until v.size step 2) lineTo(v[i], v[i + 1]); close() }, p)

        /** 水槽ごとの生きものの影絵。l=幅 */
        fun motif(x: Float, y: Float, l: Float) {
            val c = t.lamp
            text.clearShadowLayer()
            when (t.id) {
                "jelly" -> {
                    fill(c); val r = l * .30f; val top = y - r * .55f
                    g.drawPath(Path().apply { moveTo(x - r, top + r * .75f); cubicTo(x - r, top - r * .65f, x + r, top - r * .65f, x + r, top + r * .75f); quadTo(x + r * .66f, top + r * .48f, x + r * .33f, top + r * .75f); quadTo(x, top + r * .48f, x - r * .33f, top + r * .75f); quadTo(x - r * .66f, top + r * .48f, x - r, top + r * .75f); close() }, p)
                    line(l * .035f, c); for (k in -2..2) g.drawPath(Path().apply { val q = x + k * r * .34f; moveTo(q, top + r * .75f); cubicTo(q + r * .16f, top + r * 1.1f, q - r * .16f, top + r * 1.4f, q + r * .06f, top + r * 1.8f) }, p)
                }
                "reef" -> { fish(x, y, l * .9f, .52f, 0, c); fill(0xFFFFFF, 235); for (u in listOf(.20f, -.03f)) { box.set(x + l * u - l * .03f, y - l * .19f, x + l * u + l * .03f, y + l * .19f); g.drawOval(box, p) } }
                "rapids" -> { fish(x, y, l, .34f, 2, c); fill(c); fin(x - l * .05f, y - l * .13f, x - l * .14f, y - l * .24f, x + l * .12f, y - l * .15f) }
                "giant" -> {   // ジンベエザメ
                    fish(x, y, l * 1.05f, .30f, 2, c); fill(c); fin(x - l * .02f, y - l * .12f, x - l * .12f, y - l * .25f, x + l * .10f, y - l * .13f); fin(x + l * .20f, y + l * .10f, x + l * .02f, y + l * .28f, x + l * .10f, y + l * .10f)
                    fill(0xFFFFFF, 220); for ((u, v) in listOf(.12f to -.05f, .02f to -.02f, -.08f to -.03f, .18f to .02f, -.02f to .05f)) g.drawCircle(x + l * u, y + l * v, l * .018f, p)
                }
                "amazon" -> { fish(x, y, l * 1.05f, .27f, 1, c); fill(c); fin(x - l * .24f, y - l * .06f, x - l * .16f, y - l * .17f, x + l * .06f, y - l * .11f); fin(x - l * .24f, y + l * .06f, x - l * .16f, y + l * .17f, x + l * .06f, y + l * .11f) }
                "deep" -> {   // チョウチンアンコウ
                    fish(x - l * .06f, y + l * .06f, l * .84f, .72f, 0, c)
                    line(l * .04f, c); g.drawPath(Path().apply { moveTo(x + l * .02f, y - l * .20f); cubicTo(x + l * .06f, y - l * .44f, x + l * .32f, y - l * .44f, x + l * .40f, y - l * .20f) }, p)
                    p.style = Paint.Style.FILL; p.shader = RadialGradient(x + l * .40f, y - l * .18f, l * .15f, a(0xFFFFFF, 255), a(0xFFFFFF, 0), Shader.TileMode.CLAMP); g.drawCircle(x + l * .40f, y - l * .18f, l * .15f, p)
                }
                "goldfish" -> { fish(x + l * .04f, y, l * .96f, .54f, 1, c); fill(c); fin(x + l * .12f, y - l * .18f, x - l * .08f, y - l * .34f, x - l * .06f, y - l * .10f) }
                "stream" -> { fish(x, y, l, .25f, 0, c); fill(c); fin(x + l * .06f, y - l * .10f, x - l * .03f, y - l * .20f, x - l * .06f, y - l * .08f) }
                "eels" -> for ((i, q) in listOf(-.26f to .30f, .0f to .44f, .26f to .24f).withIndex()) {
                    val (u, up) = q; val e = Path().apply { moveTo(x + l * u, y + l * .34f); cubicTo(x + l * (u + .02f), y, x + l * (u - .10f), y - l * up * .5f, x + l * (u - .02f), y - l * up); quadTo(x + l * (u + .04f), y - l * (up + .08f), x + l * (u + .10f), y - l * (up - .02f)) }
                    line(l * .10f, if (i == 1) 0xFFFFFF else c); g.drawPath(e, p); fill(dark()); g.drawCircle(x + l * (u + .05f), y - l * (up + .02f), l * .02f, p)
                }
                "ancient" -> {   // アノマロカリス
                    fill(c); box.set(x - l * .30f, y - l * .11f, x + l * .28f, y + l * .11f); g.drawOval(box, p)
                    for (k in 0..5) { val u = .16f - k * .085f; val s = l * (.17f - k * .017f); fin(x + l * (u + .05f), y - l * .06f, x + l * (u - .05f), y - l * .06f - s, x + l * (u - .05f), y - l * .04f); fin(x + l * (u + .05f), y + l * .06f, x + l * (u - .05f), y + l * .06f + s, x + l * (u - .05f), y + l * .04f) }
                    fin(x - l * .26f, y, x - l * .48f, y - l * .15f, x - l * .40f, y, x - l * .48f, y + l * .15f)
                    line(l * .055f, c); for (d in listOf(-1, 1)) g.drawPath(Path().apply { moveTo(x + l * .25f, y + d * l * .04f); cubicTo(x + l * .42f, y + d * l * .02f, x + l * .52f, y + d * l * .10f, x + l * .40f, y + d * l * .20f) }, p)
                }
                else -> {   // ネオンテトラの小さな群れ
                    fish(x + l * .10f, y - l * .14f, l * .58f, .34f, 0, c); fish(x - l * .20f, y + l * .10f, l * .46f, .34f, 0, t.line); fish(x + l * .26f, y + l * .20f, l * .42f, .34f, 0, c)
                }
            }
        }
    }
}
