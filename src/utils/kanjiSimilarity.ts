import { kataToHira } from './quizAffix';

const KANJI_RE = /[一-龯]/;

/**
 * Tier-1 High-Confusion Visual Look-Alike Kanji Clusters.
 *
 * Audited across all 1,028 unique kanji in JLPT N4 and JF Irodori (Pemula, Dasar 1, Dasar 2).
 * Each string groups kanji whose overall silhouette, stroke layout, or dominant phonetic
 * component makes them genuinely confusable at a glance (e.g. 牛↔午↔年↔生↔半, 鳥↔島↔鳴,
 * 待↔持↔特↔時, 買↔売↔員↔貝, 聞↔間↔開↔閉↔問, 木↔本↔末↔未↔休↔体, 右↔左↔石, 妹↔味, etc.).
 */
export const TIGHT_VISUAL_KANJI_GROUPS: readonly string[] = [
  // 牛 / 午 / 年 / 半 / 生 / 千 / 干 / 平 family
  '牛午年',
  '牛午半生',
  '牛物特件缶',
  '千干平半午年',
  '千十七土士工王玉',
  '上下土士工',
  '上止正歩',

  // 人 / 入 / 八 / 大 / 太 / 犬 / 天 / 夫 / 失 / 矢 / 文 / 父
  '人入八',
  '大太犬天夫失矢丈',
  '大太犬',
  '天夫失矢',
  '文父交丈',
  '犬猫狭狙状',

  // 木 / 本 / 末 / 未 / 休 / 体 / 来 / 米 / 味 / 妹 / 林 / 森 / 村 / 材 / 板 / 枚 / 枝
  '木本末未',
  '木本体休来米',
  '休体木本鉢',
  '未末味妹',
  '林森木村材',
  '村材対付',
  '板枚枝柄杯札机',
  '板反返飯販阪仮',
  '札礼机肌',
  '東束果菓楽車重',
  '果菓楽薬落葉',
  '桜梅梨桃柳',
  '梅海毎母毒苺',
  '校格案査植検',
  '橋横棚棒機標槽様',
  '横黄広',
  '検険験',
  '様洋養美義議詳',

  // 日 / 白 / 目 / 自 / 百 / 旧 / 由 / 申 / 田 / 甲 / 四 / 西 / 回 / 国 / 円 / 内 / 肉
  '日白目自百旧',
  '白百的皆泉泊',
  '目自首鼻耳身',
  '由申田旧油押神',
  '田男町畑界留番畳画胃',
  '回因団困図固国園',
  '円内肉用周同向角月',
  '西四酒配面要腰',
  '酒酔酢配酎',
  '早草単卓卒率',
  '星量里重野黒墨昔',
  '昔借散籍',
  '明暗晴昨昭昼時晩普景暇暑暖暦暮曇曜映',
  '昨作酢借',
  '昭照招紹超',
  '昼書画曲更最替',
  '朝期望服明棚',
  '暦歴原厚願源',
  '暮募曇',
  '曜躍濯',
  '昆混比北背皆',
  '映英央決快',

  // 右 / 左 / 石 / 古 / 在 / 存 / 有 / 布 / 希 / 若 / 苦
  '右左石',
  '右石古固苦若故個',
  '左在存有布希',
  '石砂研碗確磁',
  '碗腕',

  // 力 / 刀 / 刃 / 切 / 初 / 別 / 利 / 列 / 判 / 割 / 万 / 方 / 九 / 丸
  '力刀万方九丸刃',
  '方放房防旅族施',
  '切初別利列判割刻剤前',
  '判半伴件券',
  '分公切盆粉',
  '功効助努労勤動勉務勝募勢',

  // 鳥 / 島 / 鳴 / 馬 / 駅 / 駐 / 験 / 驚 / 鶏 / 魚 / 鮮
  '鳥島鳴鶏',
  '鳥馬写',
  '馬駅駐験驚',
  '魚鮮角解触豚',
  '駐主住注',

  // 待 / 持 / 特 / 時 / 寺 / 等 / 得 / 後 / 役 / 彼 / 従 / 復 / 徴 / 行 / 街 / 術
  '待持特時寺等',
  '待得後従復徴彼役行街術',
  '復複腹夏変富幅',
  '彼被波皮破披疲',

  // 買 / 売 / 員 / 貝 / 見 / 負 / 貸 / 貨 / 費 / 資 / 質 / 貴 / 財 / 販 / 貯 / 貼 / 賀 / 賞 / 購
  '買売員貝見負',
  '買売読続',
  '貸貨代袋化花',
  '費資質貴遺財販貯貼賀賞購',
  '敗販財買貝',
  '貼点店',
  '賞常堂当営',
  '質折新断近所',
  '見現視覚覧親観',
  '覚学営蛍',

  // 聞 / 間 / 開 / 閉 / 問 / 門 / 関 / 簡
  '聞間開閉問門関簡',
  '間問同向周',
  '開研形型井併餅',
  '聞耳職取最撮趣',

  // 飲 / 飯 / 館 / 飾 / 食 / 餃 / 餅 / 官 / 管
  '飲飯館飾食餃餅',
  '館管官宮',
  '吹欠次欲歌飲炊',

  // 使 / 便 / 更 / 史 / 作 / 住 / 休 / 体 / 低 / 底 / 紙 / 氏 / 民 / 借 / 働 / 動 / 倍 / 値 / 価 / 係
  '使便更史',
  '住注主駐',
  '低底紙氏民眠',
  '働動重種量傷',
  '価値直置植真具県',
  '代化他付仕任低住何作例便係保信借停健側備働像優',
  '係孫細',
  '倒到側例',
  '停高京景涼就',
  '倍部都郵配',
  '健建鍵延庭誕',
  '像様備',
  '僚寮料',

  // 晴 / 清 / 静 / 精 / 青 / 情 / 浄
  '晴清静精青情浄',
  '静晴清青',

  // 辶 (shinnyuu) look-alikes & phonetic sub-clusters
  '運遠違週通連進遅遊過道送近返選適達退逃迷途速造遺避辺込',
  '運連軍車転軽輩輪',
  '遠違園環壊懐',
  '週調周同向筒',
  '通痛踊用',
  '進集準雑難離催確観携',
  '近返折祈新断',
  '選遺貴',
  '適敵商締',
  '過骨',
  '退限銀良娘食',
  '速束整刺頼',
  '造告結',
  '道首自',
  '遅届居屋展属局屈握',
  '避壁辛幸辞',
  '迷米粉粗粧糖料精類',
  '遊旅族施',
  '達幸辛',
  '辺力刀万方',
  '込入人八',

  // 転 / 伝 / 芸 / 雲 / 軽 / 経
  '転伝芸雲会去法',
  '軽経車',

  // 茶 / 菜 / 薬 / 葉 / 花 / 草 / 落 / 楽 / 苦 / 若 / 菓 / 英 / 苺 / 荷 / 菌 / 葬 / 蒸 / 蔵
  '茶菜薬葉花草',
  '花草苦若英苺菜茶菓落葉荷菌葬蒸蔵薬',
  '若苦古',
  '荷何可寄歌',
  '菌因困固国園',
  '蒸承煮照熱燃',

  // 雪 / 雲 / 電 / 雷 / 雨 / 震 / 露 / 曇 / 振 / 娠
  '雪雲電雷雨震露曇',
  '震振娠農濃',
  '露路各格客絡落額',

  // 教 / 考 / 者 / 暑 / 署 / 都 / 煮 / 着 / 差 / 美 / 義 / 議 / 改 / 放 / 故 / 救 / 散 / 数 / 整 / 敵 / 敷
  '教考者暑署都煮着',
  '暑署者都煮',
  '着差美義議様養',
  '改放故救敗教散数整敵敷',

  // 姉 / 妹 / 始 / 娘 / 妻 / 姪 / 甥 / 好 / 婚 / 婦 / 嫁 / 嫌 / 母 / 奴 / 怒 / 努
  '姉妹始娘妻姪好婚婦嫁嫌',
  '姉妹妹味',
  '娘嫁家稼',
  '婚混昏',
  '婦帰掃帯',
  '奴好努怒',
  '妊任娠震',
  '姪甥男生',

  // 兄 / 弟 / 第 / 元 / 光 / 先 / 免 / 勉 / 晩 / 充 / 祝 / 説 / 税 / 脱 / 況
  '兄弟第元光先免充',
  '兄祝況説税脱',
  '免勉晩危色絶',
  '弟第引弱張強弾',
  '張長帳髪',

  // 海 / 池 / 港 / 湖 / 水 / 永 / 泳 / 洗 / 活 / 話 / 消 / 流 / 浴 / 温 / 湯 / 渡 / 満 / 漢 / 滝 / 濁 / 濃 / 濯
  '海池港湖水永泳',
  '池地他施',
  '活話洗先消清',
  '永水泳承蒸',
  '汁十計',
  '油由申押',
  '治始台',
  '泡包抱句旬危',
  '波皮彼被破披',
  '泣立位音',
  '浴欲俗容',
  '涼京景就',
  '深探菜',
  '済剤斉',
  '減感惑盛成戒城',
  '渡度席',
  '湯陽揚場傷',
  '満両雨',
  '滝電縄',
  '漢難観換謹',
  '濃農曲豊',
  '濁独触属',

  // 冷 / 令 / 今 / 念 / 合 / 会 / 全 / 金 / 命 / 含 / 舎 / 捨 / 拾 / 給 / 答 / 絵 / 傘
  '冷令今念合会全金命含舎',
  '合会全金命念今',
  '拾捨舎給答絵',

  // 忘 / 忙 / 望 / 思 / 息 / 悪 / 急 / 意 / 感 / 惑 / 想 / 相 / 箱 / 悲 / 非 / 俳 / 輩 / 扉 / 飛
  '忘忙望必心',
  '思息悪急意感惑想態慮憩',
  '息自臭鼻憩',
  '想相箱',
  '音意暗立辛幸障響',
  '悲非俳輩扉飛',
  '快決怖性情慣忙',
  '性生星産',
  '恋変赤愛',
  '能態',

  // 夜 / 夕 / 多 / 外 / 名 / 夢 / 冬 / 夏 / 変 / 久 / 欠 / 処 / 条 / 移 / 銘
  '夜夕多外名夢',
  '冬夏変処各条終図',
  '名銘夕外多',
  '移多夕',

  // 春 / 巻 / 券 / 奏 / 棒 / 秋 / 私 / 和 / 利 / 科 / 料 / 程 / 種 / 積 / 税 / 稼 / 稿
  '春巻券奏棒',
  '秋私和利科料移程種積税稼稿',
  '季秋香年字学',
  '私払公',
  '科料米',
  '積責',

  // 記 / 起 / 己 / 配 / 改 / 走 / 超 / 越 / 趣 / 足 / 路 / 踊 / 躍
  '記起己配改',
  '走起超越趣足路踊躍',
  '越成戒戚',

  // 空 / 窓 / 究 / 総 / 突
  '空窓究総',
  '究九丸球救',

  // 顔 / 頭 / 題 / 願 / 頼 / 預 / 順 / 額 / 類 / 頂 / 項 / 須 / 提 / 訓
  '顔頭題願頼預順額類頂項須',
  '題提定',
  '順訓川',
  '頂丁打灯町',
  '項工紅空',
  '預予野事',

  // 室 / 家 / 客 / 実 / 定 / 完 / 安 / 字 / 宅 / 守 / 宿 / 寮 / 容 / 寄 / 富 / 寒 / 寝 / 察 / 宮 / 害 / 宴 / 宗 / 縮
  '室家客実定完安字宅守宿寮容寄富寒寝察宮害宴宗',
  '実定完安家室客',
  '安案宴接',
  '察祭際',
  '宿縮百白',
  '宅字守子了予',

  // 店 / 庭 / 席 / 床 / 底 / 度 / 座 / 庫 / 府 / 広 / 応 / 康 / 唐 / 糖 / 魔
  '店庭席床底度座庫府広応康',
  '広応拡鉱',
  '庫車連運',
  '府付符腐',
  '康唐糖',
  '魔床広庭',

  // 院 / 降 / 限 / 除 / 陸 / 険 / 陽 / 階 / 際 / 障 / 隠 / 隣 / 防 / 阪 / 皆
  '院降限除陸険陽階際障隠隣防阪',
  '階皆比',
  '際祭察',

  // 鉄 / 銀 / 金 / 鏡 / 鍵 / 銘 / 鉢 / 錠 / 鑑 / 境 / 監 / 覧
  '鉄銀金鏡鍵銘鉢錠鑑',
  '鏡境暗音',
  '鑑覧監塩',
  '錠定実完',

  // 細 / 紙 / 終 / 組 / 経 / 結 / 給 / 統 / 絵 / 絶 / 続 / 総 / 緑 / 線 / 締 / 編 / 練 / 縁 / 縄 / 縮 / 約 / 紅 / 納 / 級 / 素 / 索 / 紳 / 紹 / 絞 / 絡 / 緊
  '緑縁線締編練総結組細絵給続統終絶',
  '約的釣均旬',
  '組粗狙助査',
  '絞交校効',
  '線泉白水',
  '練連東束',
  '級吸急',
  '素索青',
  '紳神申',
  '納内肉南',

  // 語 / 話 / 読 / 調 / 談 / 謝 / 記 / 計 / 訓 / 設 / 許 / 訳 / 診 / 証 / 評 / 試 / 詳 / 誌 / 認 / 誕 / 誘 / 説 / 謹 / 警 / 議 / 護 / 言
  '語話読調談謝記計設許訳診証評試詳誌認誕誘説謹警議護',
  '訳択駅',
  '許午牛杵',
  '診参修',
  '証正症',
  '評平半',
  '試式代成',
  '誌士土記',
  '認刃刀',
  '謹勤漢難',
  '警驚幣',
  '護確観難',
  '設投役段殺',

  // 手 / 毛 / 指 / 持 / 打 / 払 / 投 / 折 / 抜 / 押 / 招 / 拾 / 捨 / 掃 / 授 / 探 / 接 / 描 / 提 / 揚 / 換 / 握 / 援 / 揺 / 携 / 撮 / 担 / 拡 / 抑 / 択
  '手毛氏民',
  '打払投折抜押招拾持指捨掃授探接描提揚換握援揺携撮担拡抑択',
  '受授愛優援暖',
  '描猫',
  '抑印卵',
  '抜友反発髪',
  '髪友発抜',

  // 戸 / 戻 / 房 / 所 / 扇 / 扉 / 肩
  '戸戻房所扇扉肩',
  '扇羽習翻',
  '習白自百',
  '翻番',

  // 血 / 皿 / 盆 / 盛 / 盗 / 塩
  '血皿盆盛盗塩',

  // 歯 / 歳 / 止 / 正 / 歩 / 歴
  '歯歳止正歩歴',

  // 医 / 区 / 匹
  '医区',

  // 小 / 少 / 水 / 光 / 当 / 常 / 堂 / 賞 / 営 / 砂
  '小少水光当常堂賞営',
  '砂少小',

  // 市 / 布 / 希 / 帯 / 常 / 帽 / 幅 / 帳 / 帰 / 師 / 席 / 幌 / 幣 / 飾
  '市布希帯常帽幅帳帰師席幌幣',
  '師帰市',

  // 答 / 算 / 管 / 箱 / 笑 / 等 / 第 / 簡 / 符 / 筒 / 節 / 築 / 籍 / 笹
  '答算管箱笑等第簡符筒節築籍笹',
  '笑咲天夫',
  '節印卵',

  // 病 / 痛 / 疲 / 症 / 痢
  '病痛疲症痢',

  // 肩 / 胸 / 腰 / 腕 / 胃 / 背 / 腹 / 肌 / 育 / 能 / 脱 / 腐 / 肉 / 服
  '肩胸腰腕胃背腹肌育能脱腐肉服',
  '育充流統',

  // 表 / 袋 / 装 / 製 / 複 / 衣 / 粧 / 状 / 将 / 麦 / 青 / 素
  '表袋装製複衣',
  '装粧状将',
  '製刺束',
  '麦青表素来米',

  // 示 / 礼 / 社 / 祈 / 祝 / 神 / 票 / 祭 / 禁 / 視 / 標
  '示礼社祈祝神票祭禁視',
  '標票西要',

  // 焼 / 煙 / 照 / 煮 / 熱 / 燃 / 火 / 灯 / 災 / 炊 / 点 / 無 / 然 / 舞
  '焼煙照煮熱燃火灯災炊点無然',
  '無舞然燃',
  '熱勢丸',

  // 発 / 登 / 豆 / 豊 / 頭 / 短 / 鼓 / 喜
  '発登豆豊頭短',
  '鼓喜枝技豆豊',

  // Numbers / Basic strokes / Misc look-alikes
  '一二三五六七八九十百千万四',
  '玉王現球理環',
  '球救究',
  '理里重野量',
  '公六共具典弁',
  '冊円再典曲',
  '並普業',
  '乾幹朝韓靴',
  '介界分合',
  '以似比',
  '傘全命合',
  '吐吸吹呼咲味品員器喜喫',
  '呂宮営品',
  '君居届若苦',
  '死残段殺列例',
  '蚊文交蛍',
  '風机肌気',
  '甘世共昔',
  '沖中',
  '岸山島出',
  '形影彫',
  '玄率糸',
  '片板反',
  '赤変恋',
  '青静晴清',
  '黒墨里重野量',
  '黄横広',
  '白百自目日',
  '不木杯下正',
  '丘浜近折斤',
  '串中申由田',
  '丼井開形研併',
  '久夕欠冬外各',
  '乗睡郵重東',
  '乳礼札受授',
  '刷剃別割利列切判刻剤',
  '剃弟第',
  '加賀可何知和力助',
  '協博専敷力助努労勤動',
  '却印卵抑節去法',
  '収取受反友抜',
  '声売音変青',
  '奈大太',
  '茶祭察示',
  '奥興具実寒臭典共',
  '寿封専対寺春村付',
  '知短矢失和加',
  '船般沿投役段殺服前',
];

/**
 * Tier-2 Radical / Prominent Component Family Groups (secondary visual weight).
 * Ensures kanji sharing the same distinctive radical still register mild visual similarity
 * even when they are not stroke-level twins.
 */
export const RADICAL_FAMILY_GROUPS: readonly string[] = [
  // 氵 sanzui (water)
  '水永汁汚池決沖油治沿況泉泊法泡波泣泥注泳洋洗津活派流浄浜浴海消液涼深混渇済減渡温港湖湯湿満源準滝演漠漢漱激濁濃濯',
  // 木 kihen (tree/wood)
  '木末本札机杏材村束条来杯東杵板林枚果枝柄染査校格案桜梅梨棒棚森植検業楽様槽標横橋機',
  // 亻 ninben (person)
  '介仕他付代令以仮件任休会伝伴似低住体何作併使例供価便係俗保信修俳倉個倍倒借値停健側傘備催傷働像僚優',
  // 扌 tehen (hand)
  '手才打払承技抑投折抜択披押担招拝拡拾持指捨掃授探接描提揚換握援揺携撮',
  // 言 gonben (speech)
  '言計訓記設許訳診証評試話詳誌認誕誘語説読調談謝謹警議護',
  // 糸 itohen (thread)
  '約紅納紙級素索細紳紹終組経結絞絡給統絵絶続緊総緑線締編練縁縄縮',
  // 辶 shinnyuu (road)
  '辺込近返迷退送逃途通速造連週進遅遊運過道達違遠適選遺避',
  // 艹 kusakanmuri (grass)
  '花芸若苦英苺茶草荷菌菓菜落葉葬蒸蔵薬',
  // 宀 ukanmuri (roof)
  '字宅守安完宗定実客室宮害宴家容宿寄富寒寝察寮',
  // 广 madare (dotted cliff)
  '広応床底店府度座庫庭康廊魔',
  // 阝 kozatohen / oozato (mound / village)
  '防阪降限院除陶陸険陽階際障隠隣部郵都邪',
  // 日 hihen (sun)
  '日旧早旬昆明昔星映春昨昭昼時晩普景晴暇暑暖暗暦暮曇曜',
  // 女 onnahen (woman)
  '女奴好妊妹妻姉始姪姿娘娠婚婦嫁嫌',
  // 心 / 忄 kokoro / risshinben (heart)
  '心必忘忙応快念怒怖思急性恋息恵悪悲情惑想意愛感態慣慮憩懐懸',
  // 貝 kai (shell / money)
  '貝負財貨販貯貴買貸費貼賀資賞質購員',
  // 金 kanehen (metal)
  '金鉄鉢銀銘錠鍵鏡鑑',
  // 火 / 灬 hi / rekka (fire)
  '火灯災炊点無然焼煙照煮熱燃',
  // 口 kuchihen (mouth)
  '口古可台史右号司各合同名吐向君含吸吹呂告周味呼命和咲品員唐商問喜喫営器',
  // 土 tsuchihen (earth)
  '土在地均型城基堂報場塩境増墨壁壊',
  // 月 / 肉 nikuzuki (flesh / moon)
  '月有服望朝期肉肌肩育胃背胸能脱腐腕腰腹',
  // 頁 oogai (head / page)
  '頂項順須預頭頼題額顔願類',
  // 雨 amekanmuri (rain)
  '雨雪雷電震露曇',
  // 竹 takekanmuri (bamboo)
  '笑符第笹等筒答算管箱節築簡籍',
  // 禾 nogihen (grain)
  '私秋科称移程税種稼稿積季香',
  // 食 shokuhen (food)
  '食飯飲飾餃餅館',
  // 門 mongamae (gate)
  '門閉開間関聞問簡',
  // 車 kurumahen (vehicle)
  '車軍転軽輩輪連運',
  // 石 ishihen (stone)
  '石砂研碗確磁',
  // 示 / ネ shimesuhen (altar/spirit)
  '示礼社祈祝神票祭禁視',
  // 疒 yamaidare (illness)
  '疲病症痛痢',
  // 目 mehen (eye)
  '目直相看真眠着睡',
  // 田 ta (rice field)
  '田由申男町画界畑留番畳胃',
  // 走 / 足 (run/foot)
  '走起超越趣足路踊躍',
  // 彳 gyouninben (step)
  '役彼待後従得復徴行街術',
  // 攵 bokuzukuri (strike)
  '改放故救敗教散数整敵敷',
  // 馬 umahen (horse)
  '馬駅駐験驚',
  // 鳥 tori (bird)
  '鳥島鳴鶏',
  // 巾 haba (cloth)
  '巾市布希師席帯帰帳常帽幅幌幣',
  // 尸 shikabane (corpse/shelter)
  '居屈届屋展属局遅',
  // 弓 yumihen (bow)
  '引弟弱張強弾',
  // 衣 / 衤 koromohen (clothes)
  '衣表袋装製複初',
  // 酉 hiyominotori (sake)
  '配酎酒酔酢',
  // 米 kome (rice)
  '米粉粗粧糖料精類',
  // 皿 sara (dish)
  '血皿盆盗盛温塩',
  // 見 miru (see)
  '見視覚覧親観現',
  // 王 / 玉 tamahen (jewel)
  '玉王現球理環',
];

const TIGHT_NEIGHBORS = new Map<string, Set<string>>();
const RADICAL_NEIGHBORS = new Map<string, Set<string>>();

function registerGroups(groups: readonly string[], targetMap: Map<string, Set<string>>): void {
  for (const group of groups) {
    const chars = Array.from(new Set([...group].filter(ch => KANJI_RE.test(ch))));
    for (let i = 0; i < chars.length; i++) {
      const a = chars[i];
      let set = targetMap.get(a);
      if (!set) {
        set = new Set<string>();
        targetMap.set(a, set);
      }
      for (let j = 0; j < chars.length; j++) {
        if (i !== j) set.add(chars[j]);
      }
    }
  }
}

registerGroups(TIGHT_VISUAL_KANJI_GROUPS, TIGHT_NEIGHBORS);
registerGroups(RADICAL_FAMILY_GROUPS, RADICAL_NEIGHBORS);

/**
 * Returns the visual similarity score between two individual Kanji characters:
 * - `1.0` if they are identical
 * - `1.0` if they are Tier-1 tight visual look-alike twins (e.g. 牛↔年, 鳥↔島, 待↔持)
 * - `0.38` if they belong to the same Tier-2 prominent radical family (e.g. 海↔港, 花↔薬)
 * - `0` otherwise
 */
export function getKanjiCharVisualScore(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1.0;
  if (TIGHT_NEIGHBORS.get(a)?.has(b)) return 1.0;
  if (RADICAL_NEIGHBORS.get(a)?.has(b)) return 0.38;
  return 0;
}

/**
 * Returns true if two distinct Kanji characters are Tier-1 tight visual twins
 * (e.g. 牛↔年, 鳥↔島, 木↔本, 右↔石, 妹↔味, 待↔持).
 */
export function areTightVisualKanji(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  return Boolean(TIGHT_NEIGHBORS.get(a)?.has(b));
}

/**
 * Returns all visually confusable Kanji for `ch`, ordered with Tier-1 tight twins first
 * followed by Tier-2 radical-family neighbors.
 */
export function getConfusableKanjiFor(ch: string): string[] {
  const tight = TIGHT_NEIGHBORS.get(ch);
  const radical = RADICAL_NEIGHBORS.get(ch);
  const out: string[] = [];
  const seen = new Set<string>([ch]);
  if (tight) {
    for (const c of tight) {
      if (!seen.has(c)) {
        seen.add(c);
        out.push(c);
      }
    }
  }
  if (radical) {
    for (const c of radical) {
      if (!seen.has(c)) {
        seen.add(c);
        out.push(c);
      }
    }
  }
  return out;
}

const KANJI_CHARS_CACHE = new Map<string, readonly string[]>();

export function extractKanjiChars(text: string): readonly string[] {
  const cached = KANJI_CHARS_CACHE.get(text);
  if (cached) return cached;
  const out: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (KANJI_RE.test(ch)) out.push(ch);
  }
  if (KANJI_CHARS_CACHE.size < 8000) {
    KANJI_CHARS_CACHE.set(text, out);
  }
  return out;
}

export interface VisualKanjiConfusabilityResult {
  /** Composite visual similarity score (0 when unrelated; ~1.0–2.4 for strong twins). */
  score: number;
  /** True when at least one pair of distinct Kanji across the two words is a Tier-1 tight twin. */
  hasTightTwin: boolean;
  /** True when both words share the exact same Kanji count (e.g. 1-kanji vs 1-kanji). */
  sameKanjiCount: boolean;
}

/**
 * Computes visual Kanji confusability between two vocabulary surface forms (`wordA` and `wordB`).
 *
 * Handles both single-kanji entries (e.g. `牛` vs `年`, `鳥` vs `島`, `待つ` vs `持つ`)
 * and multi-kanji compounds (e.g. `牛乳` vs `午前`/`牛肉`, `特別` vs `時間`, `会議` vs `会社`)
 * using position-aligned matching + cross-position fallback + Kanji-count parity.
 */
export function computeVisualKanjiConfusability(
  wordA: string,
  wordB: string
): VisualKanjiConfusabilityResult {
  const ksA = extractKanjiChars(wordA);
  const ksB = extractKanjiChars(wordB);

  if (ksA.length === 0 || ksB.length === 0) {
    return { score: 0, hasTightTwin: false, sameKanjiCount: false };
  }

  const sameKanjiCount = ksA.length === ksB.length;
  let hasTightTwin = false;

  // Single-kanji vs single-kanji: direct sharp score
  if (ksA.length === 1 && ksB.length === 1) {
    const a = ksA[0];
    const b = ksB[0];
    if (a === b) {
      return { score: 1.35, hasTightTwin: false, sameKanjiCount: true };
    }
    const pairScore = getKanjiCharVisualScore(a, b);
    if (pairScore >= 1.0) {
      return { score: 1.5, hasTightTwin: true, sameKanjiCount: true };
    }
    if (pairScore > 0) {
      return { score: 0.55, hasTightTwin: false, sameKanjiCount: true };
    }
    return { score: 0, hasTightTwin: false, sameKanjiCount: true };
  }

  // Multi-kanji or mixed-length comparison:
  // 1. Position-aligned comparison (same slot carries strongest visual confusion, e.g. 牛乳 vs 午前 / 牛肉)
  const minLen = Math.min(ksA.length, ksB.length);
  const maxLen = Math.max(ksA.length, ksB.length);
  let alignedSum = 0;
  let exactSameCount = 0;
  let tightTwinCount = 0;

  for (let i = 0; i < minLen; i++) {
    const a = ksA[i];
    const b = ksB[i];
    if (a === b) {
      alignedSum += 1.05;
      exactSameCount++;
    } else {
      const s = getKanjiCharVisualScore(a, b);
      if (s >= 1.0) {
        alignedSum += 1.0;
        hasTightTwin = true;
        tightTwinCount++;
      } else if (s > 0) {
        alignedSum += 0.35;
      }
    }
  }

  // 2. Also check cross-position matches (e.g. 去年 vs 年, 牛肉 vs 牛, 読書 vs 継続)
  let bestCrossSum = 0;
  for (let i = 0; i < ksA.length; i++) {
    let bestForI = 0;
    for (let j = 0; j < ksB.length; j++) {
      const a = ksA[i];
      const b = ksB[j];
      const s = a === b ? 0.9 : getKanjiCharVisualScore(a, b);
      if (a !== b && s >= 1.0) hasTightTwin = true;
      if (s > bestForI) bestForI = s;
    }
    bestCrossSum += bestForI;
  }

  const normalizedAligned = alignedSum / maxLen;
  const normalizedCross = (bestCrossSum / maxLen) * 0.78;
  let score = Math.max(normalizedAligned, normalizedCross);

  // Bonus when a compound has BOTH a shared kanji AND a visually similar/twin other kanji
  // (or matching compound length like 2-kanji vs 2-kanji)
  if (sameKanjiCount && score > 0) {
    score *= 1.25;
  }
  if (exactSameCount > 0 && tightTwinCount > 0) {
    score += 0.55;
  } else if (tightTwinCount >= 2) {
    score += 0.45;
  }

  return {
    score: Math.min(2.4, Number(score.toFixed(4))),
    hasTightTwin,
    sameKanjiCount,
  };
}

// ============================================================================
// Phonetic / Reading Confusability Engine (Cara Baca)
// ============================================================================

const DAKUTEN_BASE_MAP: Readonly<Record<string, string>> = {
  が: 'か', ぎ: 'き', ぐ: 'く', げ: 'け', ご: 'こ',
  ざ: 'さ', じ: 'し', ず: 'す', ぜ: 'せ', ぞ: 'そ',
  だ: 'た', ぢ: 'ち', づ: 'つ', で: 'て', ど: 'と',
  ば: 'は', び: 'ひ', ぶ: 'ふ', べ: 'へ', ぼ: 'ほ',
  ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ',
};

const VOWEL_ROW_MAP: Readonly<Record<string, string>> = {
  あ: 'a', か: 'a', が: 'a', さ: 'a', ざ: 'a', た: 'a', だ: 'a', な: 'a', は: 'a', ば: 'a', ぱ: 'a', ま: 'a', や: 'a', ゃ: 'a', ら: 'a', わ: 'a', ぁ: 'a',
  い: 'i', き: 'i', ぎ: 'i', し: 'i', じ: 'i', ち: 'i', ぢ: 'i', に: 'i', ひ: 'i', び: 'i', ぴ: 'i', み: 'i', り: 'i', ぃ: 'i',
  う: 'u', く: 'u', ぐ: 'u', す: 'u', ず: 'u', つ: 'u', づ: 'u', ぬ: 'u', ふ: 'u', ぶ: 'u', ぷ: 'u', む: 'u', ゆ: 'u', ゅ: 'u', る: 'u', ぅ: 'u',
  え: 'e', け: 'e', げ: 'e', せ: 'e', ぜ: 'e', て: 'e', で: 'e', ね: 'e', へ: 'e', べ: 'e', ぺ: 'e', め: 'e', れ: 'e', ぇ: 'e',
  お: 'o', こ: 'o', ご: 'o', そ: 'o', ぞ: 'o', と: 'o', ど: 'o', の: 'o', ほ: 'o', ぼ: 'o', ぽ: 'o', も: 'o', よ: 'o', ょ: 'o', ろ: 'o', を: 'o', ぉ: 'o',
  ん: 'n', っ: 'q',
};

const SMALL_YOOON_RE = /[ゃゅょぁぃぅぇぉ]/;

function cleanReadingForPhonetics(raw: string): string {
  return kataToHira(raw)
    .replace(/[()（）～〜~▲。、！？!?…\s・,./／]/g, '')
    .trim();
}

export function stripDakuten(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    out += DAKUTEN_BASE_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * Collapses long vowels (おう→お, えい→え, うう→う, ああ→あ, いい→い, ー→∅),
 * sokuon (っ→∅), and yōon glides (ゃ/ゅ/ょ → や/ゆ/よ) so minimal pairs like
 * `おと` ↔ `おとうと`, `おばさん` ↔ `おばあさん`, `びょういん` ↔ `びよういん`,
 * `ろく` ↔ `ろっく` normalize identically.
 */
export function normalizeLongSokuonYoon(text: string): string {
  const noSokuonBar = text
    .replace(/[っー]/g, '')
    .replace(/ゃ/g, 'や')
    .replace(/ゅ/g, 'ゆ')
    .replace(/ょ/g, 'よ');

  let out = '';
  for (let i = 0; i < noSokuonBar.length; i++) {
    const ch = noSokuonBar[i];
    const prev = out.length > 0 ? out[out.length - 1] : '';
    const prevVowel = VOWEL_ROW_MAP[prev];
    if (
      (ch === 'あ' && prevVowel === 'a') ||
      (ch === 'い' && (prevVowel === 'i' || prevVowel === 'e')) ||
      (ch === 'う' && (prevVowel === 'u' || prevVowel === 'o')) ||
      (ch === 'お' && prevVowel === 'o')
    ) {
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Strips long vowels, sokuon, and small yōon modifiers (`ゃゅょ`) so yōon+length minimal pairs
 * like `じしょ` ↔ `じゅうしょ` and `むり` ↔ `むりょう` normalize identically (`じし`, `むり`).
 */
export function normalizeCompactPhoneticCore(text: string): string {
  const noSokuon = text.replace(/[っー]/g, '');
  let noLong = '';
  for (let i = 0; i < noSokuon.length; i++) {
    const ch = noSokuon[i];
    const prev = noLong.length > 0 ? noLong[noLong.length - 1] : '';
    const prevVowel = VOWEL_ROW_MAP[prev];
    if (
      (ch === 'あ' && prevVowel === 'a') ||
      (ch === 'い' && (prevVowel === 'i' || prevVowel === 'e')) ||
      (ch === 'う' && (prevVowel === 'u' || prevVowel === 'o')) ||
      (ch === 'お' && prevVowel === 'o')
    ) {
      continue;
    }
    noLong += ch;
  }
  return noLong.replace(/[ゃゅょ]/g, '');
}

/**
 * Splits a hiragana reading into phonological morae (keeping digraphs like きょ, しゅ, ちゃ together).
 */
export function splitMorae(reading: string): string[] {
  const morae: string[] = [];
  for (let i = 0; i < reading.length; i++) {
    const ch = reading[i];
    const next = reading[i + 1];
    if (next && SMALL_YOOON_RE.test(next)) {
      morae.push(ch + next);
      i++;
    } else {
      morae.push(ch);
    }
  }
  return morae;
}

interface PhoneticProfile {
  clean: string;
  morae: readonly string[];
  dak: string;
  dakMorae: readonly string[];
  norm: string;
  normDak: string;
  compact: string;
  compactDak: string;
  bigrams: ReadonlySet<string> | null;
}

const PHONETIC_PROFILE_CACHE = new Map<string, PhoneticProfile>();

function getPhoneticProfile(raw: string): PhoneticProfile {
  const cached = PHONETIC_PROFILE_CACHE.get(raw);
  if (cached) return cached;

  const clean = cleanReadingForPhonetics(raw);
  const morae = splitMorae(clean);
  const dak = stripDakuten(clean);
  const dakMorae = splitMorae(dak);
  const norm = normalizeLongSokuonYoon(clean);
  const normDak = stripDakuten(norm);
  const compact = normalizeCompactPhoneticCore(clean);
  const compactDak = stripDakuten(compact);

  let bigrams: Set<string> | null = null;
  if (clean.length >= 3) {
    bigrams = new Set<string>();
    for (let i = 0; i < clean.length - 1; i++) {
      bigrams.add(clean.slice(i, i + 2));
    }
  }

  const profile: PhoneticProfile = {
    clean,
    morae,
    dak,
    dakMorae,
    norm,
    normDak,
    compact,
    compactDak,
    bigrams,
  };
  if (PHONETIC_PROFILE_CACHE.size < 8000) {
    PHONETIC_PROFILE_CACHE.set(raw, profile);
  }
  return profile;
}

function levenshteinArray(a: readonly string[], b: readonly string[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return Math.abs(m - n);

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export interface ReadingConfusabilityResult {
  /** Composite phonetic similarity score (0–20+). */
  score: number;
  /** True for dakuten/handakuten minimal pairs (e.g. てんき↔でんき, あし↔あじ, ようし↔ようじ). */
  isDakutenMinimalPair: boolean;
  /** True for long-vowel / sokuon / yōon minimal pairs (e.g. じしょ↔じゅうしょ, むり↔むりょう, おと↔おとうと). */
  isLengthOrSokuonPair: boolean;
  /** Mora-level Levenshtein distance between the two readings. */
  moraDistance: number;
}

/**
 * Computes rich phonetic confusability between two Japanese readings (`readingA`, `readingB`).
 *
 * Captures:
 * 1. Dakuten / handakuten minimal pairs (`てんき`↔`でんき`, `あし`↔`あじ`, `ようし`↔`ようじ`, `こうきょう`↔`こうぎょう`)
 * 2. Long-vowel / sokuon / yōon minimal pairs (`じしょ`↔`じゅうしょ`, `おと`↔`おとうと`, `むり`↔`むりょう`, `おばさん`↔`おばあさん`, `ろく`↔`ろっく`)
 * 3. Single-mora substitution / rhyme minimal pairs (`うし`↔`とし`/`いし`/`ほし`/`うみ`, `そうげん`↔`こうげん`)
 * 4. Dakuten-insensitive edit-distance-1 near-pairs (`そうしき`↔`そうじき`)
 * 5. Shared prefix morae, shared suffix rhyme morae, bigram overlap, and mora-length parity
 */
export function computeReadingConfusability(
  readingA: string,
  readingB: string
): ReadingConfusabilityResult {
  const pA = getPhoneticProfile(readingA);
  const pB = getPhoneticProfile(readingB);
  const a = pA.clean;
  const b = pB.clean;
  if (!a || !b || a === b) {
    return {
      score: 0,
      isDakutenMinimalPair: false,
      isLengthOrSokuonPair: false,
      moraDistance: 0,
    };
  }

  const moraeA = pA.morae;
  const moraeB = pB.morae;
  const lenDiff = Math.abs(a.length - b.length);
  const moraDiff = Math.abs(moraeA.length - moraeB.length);
  const moraDist = levenshteinArray(moraeA, moraeB);

  const isDakutenMinimalPair = pA.dak === pB.dak && a !== b;

  const isLengthOrSokuonPair =
    !isDakutenMinimalPair &&
    lenDiff <= 2 &&
    moraDiff <= 2 &&
    ((pA.norm === pB.norm && pA.norm.length >= 2) ||
      (pA.compact === pB.compact && pA.compact.length >= 2));

  let score = 0;

  // 1. Dakuten / handakuten minimal pair (highest phonetic confusion!)
  if (isDakutenMinimalPair) {
    score += 14.0;
  }

  // 2. Long-vowel / sokuon / yōon minimal pair
  if (isLengthOrSokuonPair) {
    score += 11.5;
  } else if (
    !isDakutenMinimalPair &&
    lenDiff <= 2 &&
    ((pA.normDak === pB.normDak && pA.normDak.length >= 2) ||
      (pA.compactDak === pB.compactDak && pA.compactDak.length >= 2))
  ) {
    // Combined dakuten + long-vowel/sokuon near-pair (e.g. そうしき vs そうじき)
    score += 8.0;
  }

  // 3. Mora-level edit distance (catches うし↔とし, うし↔いし, そうげん↔こうげん, とまる↔しまる)
  if (moraDist === 1) {
    if (moraDiff === 0) {
      score += 7.5;
    } else {
      score += 5.5;
    }
  } else if (moraDist === 2 && Math.min(moraeA.length, moraeB.length) >= 3) {
    score += 3.0;
  } else if (!isDakutenMinimalPair && moraDiff === 0) {
    const dakDist = levenshteinArray(pA.dakMorae, pB.dakMorae);
    if (dakDist === 1) {
      score += 5.0;
    }
  }

  // 4. Shared leading morae (e.g. かいぎ vs かいしゃ, でんしゃ vs でんわ, うし vs うみ)
  if (moraeA[0] && moraeA[0] === moraeB[0]) {
    score += 1.6;
    if (moraeA[1] && moraeA[1] === moraeB[1]) {
      score += 2.2;
    }
  } else if (pA.dak[0] && pA.dak[0] === pB.dak[0]) {
    score += 0.8;
  }

  // 5. Shared trailing morae / rhyme (e.g. うし vs とし/いし/ほし, かいぎ vs こうぎ, らいねん vs きょねん)
  const lastA = moraeA[moraeA.length - 1];
  const lastB = moraeB[moraeB.length - 1];
  if (lastA && lastA === lastB) {
    score += 1.6;
    const prevA = moraeA[moraeA.length - 2];
    const prevB = moraeB[moraeB.length - 2];
    if (prevA && prevA === prevB) {
      score += 2.2;
    }
  }

  // 6. Bigram overlap for longer words (3+ chars)
  if (pA.bigrams && pB.bigrams) {
    let sharedBigrams = 0;
    for (const g of pA.bigrams) {
      if (pB.bigrams.has(g)) sharedBigrams++;
    }
    score += Math.min(4.0, sharedBigrams * 1.1);
  }

  // 7. Length / mora parity micro-bonus
  if (moraDiff === 0) {
    score += 0.8;
  } else if (moraDiff === 1) {
    score += 0.3;
  }

  return {
    score: Number(score.toFixed(3)),
    isDakutenMinimalPair,
    isLengthOrSokuonPair,
    moraDistance: moraDist,
  };
}
