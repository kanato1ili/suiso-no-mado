package jp.personal.suiso

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.app.Presentation
import android.app.WallpaperColors
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.graphics.Bitmap
import android.graphics.Color
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.os.BatteryManager
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.service.wallpaper.WallpaperService
import android.util.Log
import android.view.Display
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.Surface
import android.view.SurfaceHolder
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject

/**
 * 水槽のライブ壁紙。土台は「物語の窓」3.3.2 と同じ。どの水槽を映すかは設定（Settings.tank）で決まる。
 *
 * 壁紙に渡されるのは Surface だけで WebView は直接置けない。そこで、その Surface を出力先にした
 * 仮想ディスプレイを作り、WebView を載せた Presentation をそこへ出す（GPU 描画のまま動く）。
 */
class TankWallpaper : WallpaperService() {

    override fun onCreateEngine(): Engine = TankEngine()

    inner class TankEngine : Engine(), SharedPreferences.OnSharedPreferenceChangeListener {
        private val main = Handler(Looper.getMainLooper())
        private val prefs = Settings.prefs(this@TankWallpaper)
        private var web: WebView? = null
        private var ready = false
        private var drawn = false        // いまのページが、1度は景色を描いた
        private var tired = false        // 描けるのを待ちくたびれて、覆いを外した
        private var why = "壁紙の画面の作り直し"   // 次に最初から読み込むときの理由
        private var alive = true
        private var display: VirtualDisplay? = null
        private var screen: Presentation? = null
        private var stage: FrameLayout? = null
        private var page = ""
        private var cut = false          // 仮想ディスプレイの出力を外してある（見えていないか、壁紙の面が無い）
        private var partedAt = -REST     // 見えなくなって出力を外した時刻
        private var shownWidth = 0       // 仮想ディスプレイの今の大きさ
        private var shownHeight = 0
        private var releasedAt = -GAP    // 仮想ディスプレイを最後に捨てた時刻
        private var crashes = 0
        private var waiting = false
        private val audio = getSystemService(AudioManager::class.java)
        private var sounding = false
        private var yielded = false
        private var soundedAt = -3000L

        // 壁紙は最前面のアプリではないので、Android 15 以降は音声フォーカスを取れない。
        // 代わりに、再生中の音が自分の1つより増えたら（音楽・通話など）譲る
        private val others = object : AudioManager.AudioPlaybackCallback() {
            override fun onPlaybackConfigChanged(configs: List<AudioPlaybackConfiguration>) {
                if (sounding && configs.count { it.audioAttributes.usage in LOUD } > 1) {
                    yielded = true
                    applyState()
                }
            }
        }

        /** 画面に出ていて、描く先もあるときだけ動かす */
        private val active get() = isVisible && stage != null && !cut
        private val power = getSystemService(PowerManager::class.java)
        private val watch = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                when (i.action) {
                    Intent.ACTION_SCREEN_OFF -> asleep = true
                    Intent.ACTION_USER_PRESENT -> { if (asleep) { asleep = false; woke = SystemClock.uptimeMillis() }; hail() }   // 見えていないほうが先に受けても、見えているほうが動く
                    else -> applyState()
                }
            }
        }

        /** 画面をつけたとき・折りたたみを開け閉めしたときの、カメラの引き。どのときも「寄った所から引く」動きにする（逆は、水槽の縁の外が見えてしまう）。形はカバーかメインかで見分ける（回しても変わらない） */
        private fun hail() {
            if (!ready || !active || isPreview || width == 0 || height == 0) return
            val now = Settings.isCover(width, height)
            val was = cover
            cover = now
            val up = woke != 0L && SystemClock.uptimeMillis() - woke < 5000
            val kind = Settings.greet(was, now, up, Settings.on(prefs, "wake", true), Settings.on(prefs, "fold", true)) ?: return
            woke = 0
            Log.i(TAG, "greet $kind")
            // 開け閉めの直後は、絵の大きさが替わるのを待つ
            main.postDelayed({ run("greet&&Ginga.greet('open')") }, if (kind == "wake") 0 else 350)
        }

        private var width = 0
        private var height = 0

        // 電池の残り。知らせを受けるのは、見えている間だけ
        private var charge = Settings.Power.NORMAL
        private var percent = -1
        private var charging = false
        private var watchingBattery = false
        private val battery = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) { if (readBattery(i)) { tick(); applyState() } }
        }

        /** 動かし方が変わったら true */
        private fun readBattery(i: Intent?): Boolean {
            val scale = i?.getIntExtra(BatteryManager.EXTRA_SCALE, 0) ?: 0
            if (i != null && scale > 0) {
                percent = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) * 100 / scale
                charging = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0
            }
            val now = Settings.power(Settings.on(prefs, "battery", true), percent, charging)
            if (now == charge) return false
            Log.i(TAG, "power $now ($percent% charging=$charging)")
            charge = now
            return true
        }

        private fun watchBattery(on: Boolean) {
            if (on == watchingBattery) return
            watchingBattery = on
            if (on) readBattery(registerReceiver(battery, IntentFilter(Intent.ACTION_BATTERY_CHANGED))) else unregisterReceiver(battery)
        }

        // 傾き。見えていて、動いている間だけセンサーを使う
        private val sensors = getSystemService(SensorManager::class.java)
        private val gravity = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY) ?: sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        private val face = getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)
        private val tilt = Tilt()
        private var leaning = false
        private val lean = object : SensorEventListener {
            override fun onAccuracyChanged(s: Sensor, a: Int) = Unit
            override fun onSensorChanged(e: SensorEvent) {
                if (ready && active && tilt.feed(e.values[0], e.values[1], e.values[2], face?.rotation ?: 0, e.timestamp)) {
                    web?.evaluateJavascript("window.Ginga&&Ginga.tilt(${tilt.x},${tilt.y})", null)
                }
            }
        }

        private fun watchLean(on: Boolean) {
            if (on == leaning || gravity == null) return
            leaning = on
            tilt.reset()
            if (on) sensors.registerListener(lean, gravity, 33_000, main) else sensors.unregisterListener(lean)
            Log.i(TAG, "tilt sensor $on")
        }

        override fun onCreate(holder: SurfaceHolder) {
            super.onCreate(holder)
            setTouchEventsEnabled(true)
            // 消灯中や、起動して最初のロック画面で作られたときも、次の解除で動くように
            if (!power.isInteractive || getSystemService(KeyguardManager::class.java).isKeyguardLocked) asleep = true
            engines += this
            registerReceiver(
                watch,
                IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED).apply { addAction(AudioManager.RINGER_MODE_CHANGED_ACTION); addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_USER_PRESENT) },
            )
            audio.registerAudioPlaybackCallback(others, main)
            prefs.registerOnSharedPreferenceChangeListener(this)
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, w: Int, h: Int) {
            super.onSurfaceChanged(holder, format, w, h)
            Log.i(TAG, "surface ${w}x$h preview=$isPreview")
            val moved = w != width || h != height
            width = w
            height = h
            if (moved) remade = false
            connect()   // 見えていなければ、大きさを覚えただけで終わる
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            main.removeCallbacks(joining)
            cut = true
            partedAt = -REST   // 次に来るのは別の面なので、間を空けなくてよい
            settle()
            applyState()
            display?.surface = null
            super.onSurfaceDestroyed(holder)
        }

        override fun onVisibilityChanged(visible: Boolean) {
            Log.i(TAG, "visible=$visible")
            yielded = false   // 譲ったあとは、次にホームを開いたときに改めて確かめる
            if (visible) crashes = 0 else {
                val repeated = main.hasCallbacks(parting)   // 隠れた知らせは重なることがある。先延ばしにしない
                if (!repeated) {
                    main.postDelayed(parting, PART)   // 先に予約する。古い Android では、keep() の写し取りが終わるまで待たされる
                    keep()
                }
                settle()
                main.removeCallbacks(joining)
            }
            watchBattery(visible)
            tick()
            if (visible) connect()   // 終わるときは isVisible が true のまま false の知らせが来る
            if (!visible || !active) applyState()
        }

        /**
         * 仮想ディスプレイの出力を壁紙の面につなぐ。つないでおくのは見えている間だけ。
         *
         * つないだままだと、画面の切り替えなどでシステムの描画係（SurfaceFlinger）が出力を片付けるとき、
         * このアプリの返事を待つ。隠れている間に休まされていて返事ができないと、端末全体が固まる（実機で起きた）。
         * だから、休まされる前にこちらから外し、隠れている間は作りも、大きさを変えもしない
         */
        private fun connect() {
            // 隠れたままでも onVisibilityChanged(true) は来る（面が替わったとき、すぐ false が続く）。引数でなく isVisible を見る
            if (!alive || !isVisible) return
            main.removeCallbacks(parting)
            main.removeCallbacks(joining)
            val vd = display
            if (vd == null || stage == null) return attachSoon()
            val wait = partedAt + REST - SystemClock.uptimeMillis()
            if (cut && wait > 0) { main.postDelayed(joining, wait); return }
            val surface = surfaceHolder.surface
            if (width == 0 || !surface.isValid) return   // 面ができたら onSurfaceChanged が来る
            // 同じ面に仮想ディスプレイを作り直すと、前のものの後片付けが遅れて届き、新しい接続まで切られて
            // 絵が届かなくなる（黒いまま・止まったまま）。捨てずに使い続け、大きさと出力先だけを変える
            if (width != shownWidth || height != shownHeight) {
                settle()
                vd.resize(width, height, resources.displayMetrics.densityDpi)
                shownWidth = width
                shownHeight = height
            }
            vd.surface = surface
            if (cut) Log.i(TAG, "output on ${width}x$height")
            cut = false
            applyState()
            watchPicture()
        }
        private val joining = Runnable { connect() }

        /** 見えなくなって少したった。音と描画は止め終えているので、出力を外す（最後の絵は面に残る） */
        private val parting = Runnable {
            if (!isVisible && !cut) display?.let {
                cut = true
                partedAt = SystemClock.uptimeMillis()
                it.surface = null
                Log.i(TAG, "output off")
            }
        }

        override fun onTouchEvent(event: MotionEvent) {
            if (Settings.on(prefs, "touch", true)) web?.dispatchTouchEvent(event)
        }

        override fun onSharedPreferenceChanged(p: SharedPreferences?, key: String?) {
            // 水槽と粒の数などは読み込み時に決まるので、水槽か負荷を変えたときだけ作り直す
            // 続けて替えたときは、落ち着いてから1回だけ
            main.removeCallbacks(swap)
            if (web != null && Settings.page(prefs) != page) main.postDelayed(swap, 350)
            if (key == "tank") notifyColorsChanged()
            if (key in Panels.KEYS) Panels.show(this@TankWallpaper)
            if (key == "battery") readBattery(null)
            if (key in TURNERS) tick()
            applyState()
        }

        private var veil: Veil? = null
        private var shownTank = Settings.tank(prefs)
        private var covering = false

        /** 水槽か負荷が変わったとき。見えていれば幕を下ろしてから読み込み、描けたら上げる */
        private val swap = Runnable {
            val box = stage
            when {
                web == null || Settings.page(prefs) == page -> Unit
                !active || box == null -> { why = CHANGED; dropWeb() }
                else -> {
                    val new = Settings.tank(prefs)
                    val v = veil ?: Veil(this@TankWallpaper).also { veil = it; box.addView(it, FrameLayout.LayoutParams(-1, -1)) }
                    main.removeCallbacks(lifting)   // 前の切り替えの幕上げが残っていても、ここで取り消す
                    main.removeCallbacks(tiring)
                    main.removeCallbacks(lifted)
                    v.cover(shownTank, new)
                    shownTank = new
                    if (ready && !covering) {
                        covering = true   // この後の applyState で音も絞る
                        main.postDelayed(covered, Veil.COVER + 60)
                    } else if (!covering) {
                        covered.run()   // まだ前の読み込みの途中。幕は下りているので、すぐ次へ
                    }
                }
            }
            applyState()
        }

        /** 幕が下りた。同じ WebView に次のページを読み込む（作り直すと、その間だけ粒の動きが引っかかる） */
        private val covered = Runnable {
            covering = false
            main.removeCallbacks(lifting)
            main.removeCallbacks(tiring)
            main.postDelayed(tiring, 90_000)   // 描けたという知らせが来なくても、いつまでも隠さない（早すぎると、まだ黒い画面が見える）
            if (Settings.page(prefs) == page) {
                applyState()   // 元の水槽へ戻された。絞った音も戻す
                if (ready) lift(0)
            } else web?.let {
                ready = false
                drawn = false
                tired = false
                page = Settings.page(prefs)
                Log.i(TAG, "load $page")
                it.loadUrl(BASE + page)
            }
        }
        private val lifting = Runnable {
            veil?.let {
                main.removeCallbacks(lifted)   // 上がる途中でもう一度呼ばれたら、最後の分が上がりきるまで外さない
                main.postDelayed(lifted, it.fall + 100)
                it.lift()
            }
        }

        /** 最初から読み込む間、まだ何も描けていない画面を見せない。隠れる直前の景色か、無ければ水槽の色の幕で覆う */
        private fun hold() {
            val box = stage ?: return
            if (drawn || tired || veil != null) return
            val tank = Settings.tank(prefs)
            val kept = Scene.get(this@TankWallpaper, width, height, tank)
            Log.i(TAG, "hold picture=${kept != null} same=${kept?.same}")
            veil = Veil(this@TankWallpaper).also {
                it.hold(tank, kept?.picture)
                if (kept?.same == false) it.cover(tank, tank)   // 前の水槽の景色から、いつもの幕へ
                box.addView(it, FrameLayout.LayoutParams(-1, -1))
            }
            shownTank = tank
            main.removeCallbacks(tiring)
            main.postDelayed(tiring, HOLD)
        }
        private val tiring = Runnable { tired = true; lift(0) }

        /** 隠れる直前の景色を取っておく。まだ描けていないときや、幕の途中は取らない */
        private fun keep() {
            if (!drawn || veil != null || cut || isPreview || Settings.page(prefs) != page) return
            val w = shownWidth
            val h = shownHeight
            val tank = Settings.tank(prefs)
            val k = (1280f / maxOf(w, h, 1)).coerceAtMost(1f)
            copy((w * k).toInt().coerceAtLeast(1), (h * k).toInt().coerceAtLeast(1)) { Scene.put(this@TankWallpaper, w, h, tank, it) }
        }
        private val lifted = Runnable {
            veil?.let {
                (it.parent as? ViewGroup)?.removeView(it)
                Log.i(TAG, "veil off")
                watchPicture(300)
            }
            veil = null
        }

        private fun lift(wait: Long) {
            if (veil == null || covering) return
            main.removeCallbacks(tiring)
            main.removeCallbacks(lifting)
            main.postDelayed(lifting, wait)
        }

        /** 見えなくなったら、演出は途中でやめる。まだ替えていなければ、次に見えたときに新しい水槽で始める */
        private fun settle() {
            listOf(covered, lifting, lifted, tiring).forEach(main::removeCallbacks)
            covering = false
            lifted.run()
            shownTank = Settings.tank(prefs)
            if (web != null && Settings.page(prefs) != page) { why = CHANGED; dropWeb() }
        }


        private val turner = Runnable { tick() }

        /** 水槽の自動切り替え。見えている間だけ時間を見る（確認画面では替えない） */
        private fun tick() {
            val wait = if (alive && isVisible && !isPreview && charge != Settings.Power.STILL) Settings.turn(prefs, System.currentTimeMillis()) else null
            main.removeCallbacks(turner)
            if (wait != null) main.postDelayed(turner, wait + 50)
        }

        /** 伝えられたら true */
        fun run(js: String): Boolean {
            if (ready && active) web?.evaluateJavascript("window.Ginga&&Ginga.$js", null)
            return ready && active
        }

        /** 暗い壁紙だと伝え、ホームの文字を白くしてもらう */
        override fun onComputeColors() = Settings.tank(prefs).run {
            fun c(rgb: Int) = Color.valueOf(rgb or (0xFF shl 24))
            WallpaperColors(c(deep), c(line), c(lamp))
        }

        override fun onDestroy() {
            alive = false
            engines -= this
            watchBattery(false)
            watchLean(false)
            main.removeCallbacksAndMessages(null)
            unregisterReceiver(watch)
            prefs.unregisterOnSharedPreferenceChangeListener(this)
            detach()
            dropWeb()
            audio.unregisterAudioPlaybackCallback(others)
            super.onDestroy()
        }

        private fun dropWeb(dead: Boolean = false) {
            val view = web ?: return
            val quiet = dead || !ready
            web = null
            ready = false
            drawn = false
            tired = false
            (view.parent as? ViewGroup)?.removeView(view)
            if (quiet) return view.destroy()
            view.evaluateJavascript("window.Ginga&&Ginga.pause()", null)
            // 壁紙の終了（onDestroy）が main の予約を全部消しても、これだけは必ず済ませる
            Handler(Looper.getMainLooper()).postDelayed({ view.destroy() }, HUSH)
        }

        /** 最後の手段。画面も WebView も捨てて、最初から作る */
        private fun rebuild() {
            Log.i(TAG, "rebuild")
            why = "絵が出ないか止まった"
            dropWeb()
            detach()
            attachSoon()
        }

        /** 画面を用意する。捨てた直後なら、後片付けが済むまで間を空ける */
        private fun attachSoon(wait: Long = releasedAt + GAP - SystemClock.uptimeMillis()) {
            main.removeCallbacks(attaching)
            if (wait > 0) main.postDelayed(attaching, wait) else attaching.run()
        }
        private val attaching = Runnable {
            val surface = surfaceHolder.surface
            // 見えていなければ、次に見えたときに connect() から来る
            if (alive && isVisible && stage == null && width > 0 && surface.isValid) attach(surface, width, height)
        }

        private fun attach(surface: Surface, w: Int, h: Int) {
            cut = false
            if (web != null) watchPicture()
            try {
                val vd = getSystemService(DisplayManager::class.java).createVirtualDisplay(
                    "suiso", w, h, resources.displayMetrics.densityDpi, surface,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or
                        DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION,
                ) ?: error("createVirtualDisplay returned null")
                display = vd
                shownWidth = w
                shownHeight = h
                Log.i(TAG, "output on ${w}x$h new")
                present(vd)
            } catch (e: Exception) {
                giveUp(e)
            }
        }

        /** 仮想ディスプレイに窓を張り、WebView を載せる */
        private fun present(vd: VirtualDisplay) {
            val box = FrameLayout(this@TankWallpaper).apply { setBackgroundColor(NIGHT) }
            stage = box
            screen = Presentation(this@TankWallpaper, vd.display, R.style.WallpaperScreen).apply {
                window?.addFlags(
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                        WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                )
                setContentView(box)
                setOnDismissListener { if (screen === it) closed() }
                show()
            }
            applyState()
        }

        /** 窓を閉じられたときは、間を空けて仮想ディスプレイから作り直す */
        private fun closed() {
            Log.i(TAG, "window closed, remake")
            detach()
            if (isVisible) attachSoon()   // 見えていなければ、次に見えたときに作る
        }

        /** 見えている間だけ、間を空けて試し直す。見えていなければ、次に見えたときに試す */
        private fun giveUp(e: Exception) {
            Log.e(TAG, "壁紙の画面を用意できませんでした", e)
            detach()
            if (isVisible) attachSoon(3000)
        }

        /** WebView を（無ければ作って）今の画面に載せる。見えないうちは作らない */
        private fun mount(): WebView? {
            val box = stage
            if (box == null || waiting || (web == null && !isVisible)) return web
            return try {
                val view = web ?: newWebView().also { web = it }
                if (view.parent !== box) {
                    (view.parent as? ViewGroup)?.removeView(view)
                    box.addView(view, 0, FrameLayout.LayoutParams(-1, -1))   // 幕より下へ
                }
                view
            } catch (e: Exception) {
                // WebView 本体の更新中などは作れないことがある
                Log.e(TAG, "WebView を用意できませんでした", e)
                retryLater(dead = false, "WebViewを用意できず")
                null
            }
        }

        private val again = Runnable { waiting = false; applyState() }

        /** 1回目はすぐ、続けて失敗したら間隔を延ばしながら作り直す */
        /** dead=描画プロセスごと落ちた。生きているなら、音を絞りきってから捨てる（途中で切ると大きな音がする） */
        private fun retryLater(dead: Boolean, reason: String) {
            why = reason + if (isVisible) "（表示中）" else "（隠れている間）"
            dropWeb(dead)
            if (active) {
                settle()   // 前のページの幕上げの予約が、次のページの覆いを外さないように
                hold()
            }
            waiting = true
            main.removeCallbacks(again)
            main.postDelayed(again, RETRY[crashes++.coerceAtMost(RETRY.size - 1)])
        }

        // 載せ替えた WebView が、まれに前の大きさのまま残ったり、何も映さなくなったりする（中の JS は動いている）。
        // 実際に出ている絵を見て、おかしければ大きさを少し動かして描き直させ、それでも駄目なら作り直す
        private var looks = 0
        private var remade = false
        private val looking = Runnable { look() }

        private fun watchPicture(wait: Long = 900) {
            looks = 0
            main.removeCallbacks(looking)
            main.postDelayed(looking, wait)
        }

        private fun look() {
            val view = web ?: return
            if (!active || !ready || veil != null) return   // 次に見えたとき・幕が上がったときに改めて見る
            view.evaluateJavascript("innerWidth/innerHeight") { got ->
                if (web !== view || !active || height == 0) return@evaluateJavascript
                val want = width.toFloat() / height
                val page = got?.toFloatOrNull() ?: want
                if (kotlin.math.abs(page / want - 1) > .03f) fix(view, "size $page / $want")
                else copy { a ->
                    if (flat(a, 41, 0) || flat(a, 0, 41)) fix(view, "blank")
                    else if (charge != Settings.Power.STILL) main.postDelayed({
                        // 景色はいつもどこかが動いている。まったく同じなら止まっている
                        if (web === view && active && veil == null && charge != Settings.Power.STILL) copy { b -> if (a.sameAs(b) && (0..9).any { clearAt(it / 9f) }) fix(view, "frozen") }
                    }, 4000)   // 描くのが重い瞬間を、止まったと間違えないだけ待つ
                }
            }
        }

        private fun fix(view: WebView, why: String) {
            Log.w(TAG, "picture: $why looks=$looks remade=$remade")
            if (looks++ < 2) {
                view.layoutParams = FrameLayout.LayoutParams(-1, (height - 2).coerceAtLeast(1))
                main.postDelayed({ view.layoutParams = FrameLayout.LayoutParams(-1, -1) }, 120)
                main.postDelayed(looking, 1500)
            } else if (!remade) {
                rebuild()
                remade = true   // 次に画面が変わるまで、作り直すのは1回だけ
            } else if (why == "blank") {
                blind = true    // 作り直しても同じなら、この端末では絵を読み取れないだけ。以後は見ない
            }
        }

        /** いま描けている絵を、小さく写し取る（届いた先の面は、仮想ディスプレイが相手だと読めない） */
        private fun copy(w: Int = 48, h: Int = 48, then: (Bitmap) -> Unit) {
            val window = screen?.window ?: return
            if (blind) return
            val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            try {
                PixelCopy.request(window, b, { if (it == PixelCopy.SUCCESS) then(b) else Log.w(TAG, "picture: copy failed $it") }, main)
            } catch (e: IllegalArgumentException) {
                Log.w(TAG, "picture: ${e.message}")   // まだ1度も描かれていない
            }
        }

        /** その範囲が、濃淡のまったく無い暗い一色なら true（本物の景色には必ず濃淡がある）。影で暗くしているときは濃淡も縮むので、完全な一色だけを数え、ごく暗くした所は見ない */
        private fun flat(b: Bitmap, x0: Int, y0: Int): Boolean {
            val even = if (Settings.text(prefs, "shadeAt", "0") == "0") 2 else 0
            val lo = intArrayOf(255, 255, 255)
            val hi = intArrayOf(0, 0, 0)
            val rows = (y0 until b.height).filter { clearAt((b.height - it - .5f) / b.height) }
            if (rows.isEmpty()) return false   // 見分けられない
            for (x in x0 until b.width) for (y in rows) {
                val c = b.getPixel(x, y)
                for (i in 0..2) { val v = c shr (16 - 8 * i) and 255; lo[i] = minOf(lo[i], v); hi[i] = maxOf(hi[i], v) }
            }
            return hi.max() < 48 && (0..2).all { hi[it] - lo[it] <= even }
        }

        /** 下から y（0〜1）の所が、絵を見分けられる明るさか（影をごく濃くしていないか） */
        private fun clearAt(y: Float) = Settings.shadow(y, Settings.shadeLow(prefs), Settings.shadeHigh(prefs)) * prefs.getInt("shade", 50) < 75

        private fun detach() {
            main.removeCallbacks(parting)
            main.removeCallbacks(joining)
            settle()
            stage?.removeAllViews()
            stage = null
            screen.also { screen = null }?.dismiss()
            display?.let { it.surface = null; it.release(); releasedAt = SystemClock.uptimeMillis() }
            display = null
            applyState()
        }

        /** 見えていない間は描画と音を止める（電池のため）。設定もここで伝える */
        private fun applyState() {
            if (!alive) return
            if (isVisible && crashes == 0) waiting = false
            val run = active
            if (sounding) soundedAt = SystemClock.uptimeMillis()
            val still = charge == Settings.Power.STILL
            val saving = power.isPowerSaveMode && Settings.on(prefs, "saver", true)
            sounding = run && !still && soundAllowed()
            watchLean(run && !still && !saving && Settings.text(prefs, "tilt", "${Settings.TILT}") != "0")
            if (run) Panels.show(this@TankWallpaper)
            if (run) hold()   // WebView を載せるより先に覆う
            val view = mount() ?: return
            if (run) view.onResume()
            if (!ready) return
            val o = Settings.toJson(prefs, power.isPowerSaveMode, sounding && !covering, charge)
            // 計測の表示は、オンにしたときだけ読み込む
            val loads = if (Settings.on(prefs, "meter", false)) "window.GingaLoads=${JSONObject.quote(Loads.text(this@TankWallpaper))};" else ""
            val meter = loads + "(function(on){window.GingaMeterOn=on;if(window.GingaMeter)GingaMeter.show(on);else if(on)document.head.appendChild(document.createElement('script')).src='meter.js'})(${Settings.on(prefs, "meter", false)})"
            view.evaluateJavascript("window.Ginga&&(Ginga.wall($o),Ginga.${if (run) "resume" else "pause"}());$meter") {
                // JS が止まり、音も絞りきってから WebView を休ませる（途中で切るとブツッと鳴る）
                if (!run) main.postDelayed({ if (web === view && !active) view.onPause() }, HUSH)
            }
            if (run) pending?.let { (at, act) ->
                pending = null
                if (SystemClock.uptimeMillis() - at < 60_000) act(this)
            }
            if (run) hail()
        }

        /** 鳴らしてよいか。マナーモード・通話中・ほかの音楽の再生中は鳴らさない */
        private fun soundAllowed() = Settings.on(prefs, "sound", false) && !yielded &&
            audio.ringerMode == AudioManager.RINGER_MODE_NORMAL && audio.mode == AudioManager.MODE_NORMAL &&
            // 開閉で一瞬止めた直後は、まだ残っている自分の音をほかの音楽と取り違えない
            (SystemClock.uptimeMillis() - soundedAt < 3000 || !audio.isMusicActive)

        @SuppressLint("SetJavaScriptEnabled") // 読み込むのは同梱のファイルだけ。通信の権限も持たない
        private fun newWebView() = WebView(this@TankWallpaper).apply {
            ready = false
            setBackgroundColor(NIGHT)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            isHapticFeedbackEnabled = false
            isLongClickable = false
            settings.javaScriptEnabled = true
            settings.textZoom = 100
            settings.mediaPlaybackRequiresUserGesture = false
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                    Log.i(TAG, "js ${m.messageLevel()} ${m.message()} (${m.sourceId()}:${m.lineNumber()})")
                    // resume を伝えるまで描かないので、ready の後の知らせなら新しいページのもの
                    if (ready && web === this@apply && m.message().startsWith("ginga:drawn")) main.post {
                        if (!ready || web !== this@apply) return@post   // 待つ間に、次のページへ替わった
                        drawn = true
                        lift(200)
                        watchPicture(3000)
                    }
                    // WebGL が途切れたときも、描画プロセスが落ちたときと同じ手順（回数の上限つき）で作り直す
                    if (m.message() == "ginga:context-lost") main.post { if (web === this@apply) retryLater(dead = false, "3Dの途切れ") }
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    if (web !== view || !url.endsWith(page)) return
                    ready = true
                    applyState()
                    // しばらく無事に動いたら、失敗の回数を数え直す
                    main.postDelayed({ if (web === view) crashes = 0 }, 60_000)
                }

                // メモリ不足などで描画プロセスが落ちたら、壁紙ごと落ちないように作り直す
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    Log.w(TAG, "描画プロセスが終了 crash=${detail.didCrash()}")
                    if (web === view) retryLater(dead = true, if (detail.didCrash()) "描画係の異常終了" else "描画係をシステムが終了") else view.destroy()
                    return true
                }
            }
            page = Settings.page(prefs)
            if (!isPreview) Loads.note(this@TankWallpaper, why)
            loadUrl(BASE + page)
        }
    }

    companion object {
        private const val TAG = "Suiso"
        private const val BASE = "file:///android_asset/tank/"
        private var blind = false

        /** 前に見えていたのがカバーか、画面が消えていたか・解除した時刻（カバーとメインで作り直されても引き継ぐ） */
        private var cover: Boolean? = null
        private var asleep = false
        private var woke = 0L

        private val engines = mutableSetOf<TankEngine>()

        /** ウィジェット（Panels）から、動いている壁紙へ伝える */
        fun command(js: String) = send { it.run(js) }

        /** 準備中で受け取れなかった操作。描き始めたら実行する */
        private var pending: Pair<Long, (TankEngine) -> Boolean>? = null

        private fun send(act: (TankEngine) -> Boolean) {
            pending = if (engines.toList().map(act).any { it }) null else SystemClock.uptimeMillis() to act
        }

        /** 作り直しまでの間隔（ミリ秒）。使い切ったら最後の間隔で続ける */
        private val RETRY = longArrayOf(300, 3000, 8000, 20_000, 60_000)

        private val NIGHT = Color.rgb(5, 18, 24)

        /** 音を絞りきるまで待つ時間（sound.js の hold より長く） */
        private const val HUSH = 500L
        private const val PART = 700L   // 見えなくなってから出力を外すまで（HUSH より長く、休まされるより早く）
        private const val REST = 300L   // 出力を外してから、同じ面につなぎ直すまでの間
        private const val HOLD = 30_000L   // 最初から読み込むとき、描けるのを待つ上限
        private const val CHANGED = "水槽か負荷の変更"
        private const val GAP = 800L    // 仮想ディスプレイを捨ててから、同じ面に次を作るまでの間

        /** 変わったら、ローテーションの時間を見直す設定 */
        private val TURNERS = setOf("rotate", "favs", "turnAt", "tank", "battery")

        /** 壁紙の音が譲る相手。通知音や操作音では止めない */
        private val LOUD = setOf(
            AudioAttributes.USAGE_UNKNOWN, AudioAttributes.USAGE_MEDIA, AudioAttributes.USAGE_GAME,
            AudioAttributes.USAGE_VOICE_COMMUNICATION, AudioAttributes.USAGE_NOTIFICATION_RINGTONE,
            AudioAttributes.USAGE_ALARM, AudioAttributes.USAGE_ASSISTANT,
            AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE,
        )
    }
}
