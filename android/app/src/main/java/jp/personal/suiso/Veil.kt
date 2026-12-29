package jp.personal.suiso

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.SystemClock
import android.view.View
import androidx.core.graphics.ColorUtils
import kotlin.math.PI
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

/**
 * 水槽と水槽の間。前の景色が水の色に沈み、光るあぶくが次の水槽の色に変わりながら昇って、新しい景色がその奥から現れる。
 * 3D の読み込み中は WebView の中が止まるので、WebView の上に重ねたこの層だけで動かす。
 * 端末の「アニメーションを減らす」や省電力で飛ばされないよう、時間は自分で数える
 */
class Veil(c: Context) : View(c) {
    private class Mote(val x: Float, val y: Float, val size: Float, val rise: Float, val beat: Float)

    private val motes = Random(7).let { r -> List(120) { Mote(r.nextFloat(), r.nextFloat(), .45f + r.nextFloat().pow(3) * 2.2f, .025f + r.nextFloat() * .05f, r.nextFloat() * 6.28f) } }
    private val dot = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888).also {
        Canvas(it).drawCircle(32f, 32f, 32f, Paint().apply {
            shader = RadialGradient(32f, 32f, 32f, intArrayOf(Color.WHITE, 0xD0FFFFFF.toInt(), 0x48FFFFFF, 0x14FFFFFF, 0x00FFFFFF), floatArrayOf(0f, .1f, .26f, .58f, 1f), Shader.TileMode.CLAMP)
        })
    }
    private val fill = Paint()
    private val light = Paint(Paint.FILTER_BITMAP_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD) }
    private val box = RectF()

    private var level = 0f
    private var from = 0f
    private var to = 0f
    private var since = 0L
    private var span = 1L
    private var born = SystemClock.uptimeMillis()
    private var tintAt = 0L
    private var lamp = intArrayOf(0, 0)
    private var deep = intArrayOf(0, 0)
    private var photo: Bitmap? = null   // 幕の代わりに見せる、隠れる直前の景色
    private var photoAt = 0L            // 写真から幕へ移り始めた時刻（0=写真のまま）
    private val still = Paint(Paint.FILTER_BITMAP_FLAG)

    /** 最初から読み込むとき。はじめから下りた状態で置く。直前の景色があれば、幕の代わりにそれを見せる */
    fun hold(tank: Tank, picture: Bitmap?) {
        lamp = intArrayOf(tank.lamp, tank.lamp)
        deep = intArrayOf(tank.deep, tank.deep)
        tintAt = born
        photo = picture
        level = 1f
        move(1f, 1)
    }

    /** 上がりきるまでの時間。写真からは、同じ景色へ短く溶かす */
    val fall get() = if (photo != null && photoAt == 0L) MELT else LIFT

    /** 幕を下ろす。途中で行き先が変わっても、今の濃さと色からそのまま続ける */
    fun cover(old: Tank, new: Tank) {
        val now = SystemClock.uptimeMillis()
        val m = mix(now)
        lamp = intArrayOf(if (tintAt == 0L) old.lamp else blend(lamp, m), new.lamp)
        deep = intArrayOf(if (tintAt == 0L) old.deep else blend(deep, m), new.deep)
        tintAt = now
        if (photo != null && photoAt == 0L) photoAt = now
        move(1f, COVER)
    }

    fun lift() = move(0f, fall)

    private fun move(target: Float, ms: Long) {
        from = level
        to = target
        since = SystemClock.uptimeMillis()
        span = ms
        invalidate()
    }

    private fun mix(now: Long) = ease((now - tintAt) / 1800f)
    private fun ease(t: Float) = t.coerceIn(0f, 1f).let { it * it * (3 - 2 * it) }
    private fun blend(c: IntArray, m: Float) = ColorUtils.blendARGB(opaque(c[0]), opaque(c[1]), m)
    private fun opaque(rgb: Int) = rgb or (0xFF shl 24)

    override fun onDraw(g: Canvas) {
        val now = SystemClock.uptimeMillis()
        level = from + (to - from) * ease((now - since) / span.toFloat())
        val gone = if (photoAt == 0L) 0f else ease((now - photoAt) / COVER.toFloat())
        if (gone >= 1f) photo = null
        val p = photo
        if (p == null || gone > 0f) paint(g, width.toFloat(), height.toFloat(), level, mix(now), (now - born) / 1000f)
        if (p != null) {
            still.alpha = (255 * level * (1 - gone)).toInt()
            g.drawBitmap(p, null, box.apply { set(0f, 0f, width.toFloat(), height.toFloat()) }, still)
            if (to == 1f && level == 1f && photoAt == 0L) return   // 動かない写真。読み込みの邪魔をしないよう、描き直さない
        }
        if (level > 0f || to > 0f) postInvalidateOnAnimation()
    }

    /** v=幕の濃さ 0〜1、m=次の水槽の色への移り具合、t=秒 */
    fun paint(g: Canvas, w: Float, h: Float, v: Float, m: Float, t: Float) {
        if (v <= 0f || w <= 0f) return
        val night = blend(deep, m)
        val lampNow = blend(lamp, m)
        fill.shader = LinearGradient(0f, 0f, 0f, h, intArrayOf(ColorUtils.blendARGB(night, Color.BLACK, .35f), night, ColorUtils.blendARGB(night, Color.BLACK, .5f)), floatArrayOf(0f, .55f, 1f), Shader.TileMode.CLAMP)
        fill.alpha = (255 * v).toInt()
        g.drawRect(0f, 0f, w, h, fill)
        light.colorFilter = PorterDuffColorFilter(opaque(lampNow), PorterDuff.Mode.MULTIPLY)
        val cx = w / 2
        val cy = h * .46f
        // 遠くにともる、次の水槽の灯
        val far = minOf(w, h) * (.55f + .15f * (1 - v))
        light.alpha = (84 * v * m).toInt()
        g.drawBitmap(dot, null, box.apply { set(cx - far, cy - far, cx + far, cy + far) }, light)
        // 粒は幕より先に現れて後に消える。幕が下りると集まり、上がると景色の奥へ進むように広がる
        val spread = 1 + .3f * (1 - v)
        val seen = v.pow(.55f)
        val unit = minOf(w, h) / 42f
        for (p in motes) {
            val up = (p.y - t * p.rise).let { it - kotlin.math.floor(it) }
            val x = cx + (p.x * w + sin(t * .7f + p.beat) * w * .018f - cx) * spread
            val y = cy + (up * h * 1.1f - h * .05f - cy) * spread
            val r = unit * p.size * (.8f + .2f * spread)
            val edge = sin(up * PI.toFloat()).coerceAtLeast(0f).pow(.5f)
            light.alpha = (235 * seen * edge * (.62f + .38f * sin(t * 1.9f + p.beat * 3))).toInt().coerceIn(0, 255)
            g.drawBitmap(dot, null, box.apply { set(x - r, y - r, x + r, y + r) }, light)
        }
    }

    companion object {
        const val COVER = 900L
        const val LIFT = 1700L
        const val MELT = 900L
    }
}
