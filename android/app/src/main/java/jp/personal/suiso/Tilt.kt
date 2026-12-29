package jp.personal.suiso

import android.view.Surface
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.exp
import kotlin.math.hypot

/**
 * 重力の向きから、画面の傾きを -1〜1 で出す。x は右の縁を手前へ上げるほど（背が右を向くほど）、y は起こすほど（背が上を向くほど）大きい（shell.js の Ginga.tilt と同じ）。
 * いつもの持ち方を基準として、ゆっくり追いかける。寝転んで見ても、しばらくすれば正面に戻る
 */
class Tilt {
    var x = 0f; private set
    var y = 0f; private set
    private var baseX = 0f
    private var baseY = 0f
    private var last = 0L
    private var sentX = 0f
    private var sentY = 0f

    fun reset() { last = 0; x = 0f; y = 0f; sentX = 9f }

    /** センサーの値を入れる。伝えるほど変わったら true */
    fun feed(gx: Float, gy: Float, gz: Float, rotation: Int, nanos: Long): Boolean {
        // 端末の向きではなく、画面の向きに直す
        val (sx, sy) = when (rotation) {
            Surface.ROTATION_90 -> -gy to gx
            Surface.ROTATION_180 -> -gx to -gy
            Surface.ROTATION_270 -> gy to -gx
            else -> gx to gy
        }
        val upright = hypot(sy, gz)
        if (upright < 2.5f) return false   // 真横に倒れていると、前後の傾きが決まらない
        val roll = atan2(sx, upright)
        val pitch = atan2(sy, gz)
        if (last == 0L) { baseX = roll; baseY = pitch }
        val dt = if (last == 0L) 0f else ((nanos - last) / 1e9f).coerceIn(0f, .5f)
        last = nanos
        val k = 1 - exp(-dt / SETTLE)
        val dx = follow(roll - baseX, k) { baseX += it }
        val dy = follow(pitch - baseY, k) { baseY += it }
        x = dx / RANGE
        y = dy / RANGE
        if (abs(x - sentX) < .006f && abs(y - sentY) < .006f) return false
        sentX = x
        sentY = y
        return true
    }

    /** 基準を近づけ、残った差を返す。大きく傾けたときは、はみ出した分だけ基準がついてくる */
    private inline fun follow(raw: Float, k: Float, move: (Float) -> Unit): Float {
        val d = if (raw > PI) raw - 2 * PI else if (raw < -PI) raw + 2 * PI else raw
        val left = (d * (1 - k)).coerceIn(-RANGE, RANGE)
        move(raw - left)
        return left
    }

    private companion object {
        const val PI = 3.1415927f
        const val RANGE = .42f     // これだけ傾けると端まで（約24度）
        const val SETTLE = 14f     // 基準が追いつくまでの目安（秒）
    }
}
