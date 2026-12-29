package jp.personal.suiso

/**
 * アプリに入っている水槽。言葉は tanks/<id>.js と同じもの（TanksTest が食い違いを見つける）。
 * feed・flow・night はボタンの名前。色は 0xRRGGBB で、lamp=主役の色、line=線や文字、deep=背景の水
 */
class Tank(
    val id: String, val name: String, val sub: String, val art: Int, val lamp: Int, val line: Int, val deep: Int,
    val feed: String = "餌をやる", val flow: String = "水流", val night: String = "夜",
) {
    val page get() = "index.html?app&tank=$id"

    /** 「夜」でないものは昼夜ではなく、ライトや照明の入り切り。昼夜とは別に覚える */
    val lampOnly get() = night != "夜"
    val nightKey get() = if (lampOnly) "night.$id" else "night"
}

object Tanks {
    val all = listOf(
        Tank("tropical", "熱帯魚の水槽", "水草の森に、小さな群れ", R.drawable.tank_tropical, 0xC9F27B, 0xEAF8EE, 0x12403C),
        Tank("jelly", "クラゲの水槽", "青い水に、ただよう傘", R.drawable.tank_jelly, 0x9CCBFF, 0xE3EEFF, 0x0A1C52, night = "照明"),
        Tank("reef", "サンゴ礁の水槽", "クマノミとイソギンチャク", R.drawable.tank_reef, 0xFFD45C, 0xE4F6FF, 0x0B4468),
        Tank("rapids", "激流の海", "濁りの奥から巨大魚", R.drawable.tank_rapids, 0xCFE8C4, 0xEAF4EA, 0x1E3E36, "小魚をまく", "激流"),
        Tank("giant", "大水槽", "ジンベエザメとマンタ", R.drawable.tank_giant, 0x8FD8FF, 0xE2F2FF, 0x06305C),
        Tank("amazon", "アマゾンの大河", "水に沈んだ森の、巨大魚", R.drawable.tank_amazon, 0xFFC064, 0xFFF0D8, 0x43280C, flow = "増水"),
        Tank("deep", "深海の水槽", "自分で光る、暗い海の住人", R.drawable.tank_deep, 0x8AF0FF, 0xDCEBF8, 0x04182E, flow = "深層流", night = "ライト"),
        Tank("goldfish", "金魚の水槽", "障子の明かりと、ゆれる尾びれ", R.drawable.tank_goldfish, 0xFFA98A, 0xFBF3E6, 0x35493F),
        Tank("stream", "日本の清流", "初夏の川の、流れの中", R.drawable.tank_stream, 0xD3EE86, 0xEDF6E2, 0x20422A, "虫を落とす", "流れ"),
        Tank("eels", "チンアナゴの砂地", "押すと、いっせいに引っ込む", R.drawable.tank_eels, 0xFFC98A, 0xEAF6FF, 0x0E4A74, flow = "流れ"),
        Tank("ancient", "古代の海", "5億年前、カンブリア紀", R.drawable.tank_ancient, 0xF2C58E, 0xE2F6EF, 0x0F443F, "餌をまく", "海流"),
    )

    operator fun get(id: String?) = all.firstOrNull { it.id == id } ?: all[0]
}
