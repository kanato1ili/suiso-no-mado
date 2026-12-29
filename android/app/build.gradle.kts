import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// 配布版の鍵の場所。鍵はリポジトリの外に置き、local.properties の release.keys に key.properties のパスを書く
val releaseKeys = rootProject.file("local.properties").takeIf { it.exists() }
    ?.let { f -> Properties().apply { f.inputStream().use(::load) }.getProperty("release.keys") }?.let(::file)
    ?.also { check(it.exists()) { "local.properties の release.keys が指すファイルがありません: $it" } }

android {
    namespace = "jp.personal.suiso"
    compileSdk = 36

    defaultConfig {
        applicationId = "jp.personal.suiso"
        minSdk = 31
        targetSdk = 36
        versionCode = 6
        versionName = "1.0.1"
    }

    signingConfigs {
        // 個人用の版の署名を固定する（更新のたびにアンインストールしなくて済むように）。無ければ手元の既定の鍵で署名する
        val own = file("signing/debug.p12")
        if (own.exists()) getByName("debug") {
            storeFile = own
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
            storeType = "pkcs12"
        }
        if (releaseKeys != null) create("release") {
            val p = Properties().apply { releaseKeys.inputStream().use(::load) }
            storeFile = releaseKeys.resolveSibling("release.p12")
            storePassword = p.getProperty("storePassword")
            keyAlias = p.getProperty("keyAlias")
            keyPassword = p.getProperty("storePassword")
            storeType = "pkcs12"
        }
    }
    // 小さく収めるため、どちらの版でも使わないコードと資源を落とす
    buildTypes.configureEach {
        isDebuggable = false
        isMinifyEnabled = true
        isShrinkResources = true
        proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
    }

    buildTypes.getByName("release") { signingConfig = signingConfigs.findByName("release") }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    testOptions.unitTests.isIncludeAndroidResources = true
}

// 配布版は識別名を分け、個人用の版と1台に並べて入れられるようにする
androidComponents.onVariants(androidComponents.selector().withBuildType("release")) { it.applicationId.set("io.github.kanato1ili.suiso") }

tasks.withType<Test> {
    systemProperty("shots", rootProject.file("shots").path)
    outputs.dir(rootProject.file("shots"))
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.16")
}

/** Web 版の index.html と JS をそのまま取り込み、外部から読む部分だけ同梱版に差し替える */
abstract class WebAssets : DefaultTask() {
    @get:InputFile abstract val page: RegularFileProperty
    @get:InputFiles abstract val parts: ConfigurableFileCollection
    @get:InputFiles abstract val tanks: ConfigurableFileCollection
    @get:OutputDirectory abstract val out: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = out.get().asFile.resolve("tank").apply { deleteRecursively(); mkdirs() }
        parts.files.forEach { it.copyTo(dir.resolve(it.name)) }
        tanks.files.forEach { it.copyTo(dir.resolve("tanks/${it.name}")) }
        val html = page.get().asFile.readText()
            .replace(Regex("""<link [^>]*fonts\.[^>]*>\s*"""), "")
            .replace(Regex("""<script src="https://[^"]*three\.min\.js"[^>]*>"""), """<script src="three.min.js">""")
            // 壁紙の印は、本文より先に付ける。shell.js が付けるのを待つと、読み込みの間だけ Web 版のボタンが見える
            .replace("<head>", "<head>\n<script>if(location.hash==='#wallpaper')document.documentElement.classList.add('wall')</script>")
        check("classList.add('wall')</script>" in html) { "index.html に <head> がありません" }
        check("https://" !in html && """<script src="three.min.js">""" in html) { "index.html に外部の読み込みが残っています" }
        Regex("""<script src="([^"]+)"""").findAll(html).forEach { check(dir.resolve(it.groupValues[1]).exists()) { "${it.groupValues[1]} が入っていません" } }
        dir.resolve("index.html").writeText(html)
    }
}

val webAssets = tasks.register<WebAssets>("webAssets") {
    val root = rootProject.projectDir.parentFile
    page.set(root.resolve("index.html"))
    parts.from(listOf("shell.js", "fish.js", "tank.js", "stage.js").map(root::resolve), file("vendor/three.min.js"), file("vendor/meter.js"))
    tanks.from(root.resolve("tanks").listFiles { f -> f.extension == "js" }!!.sorted())
}

androidComponents {
    onVariants { it.sources.assets?.addGeneratedSourceDirectory(webAssets, WebAssets::out) }
}
