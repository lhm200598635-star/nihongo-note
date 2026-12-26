import type { CardInput } from "./cards";

export type Lexeme = Pick<CardInput, "word" | "reading" | "meaning">;

export const normalizeWord = (word: string) =>
  word
    .normalize("NFKC")
    .trim()
    .replace(/[・\s]/gu, "");

// A source note can contain entire conversations. Never use it as a definition.
export const definition = (meaning: string) =>
  (meaning.split("【", 1)[0] ?? "").normalize("NFKC").trim();

export function wordSense(card: Lexeme) {
  const key = normalizeWord(card.word);
  const reading = normalizeWord(card.reading).replace(/[ァ-ヶ]/gu, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 96),
  );
  const zh = definition(card.meaning);
  switch (key) {
    case "一日":
    case "1日":
      if (reading === "ついたち") return "ついたち";
      if (reading === "いちにち") return "いちにち";
      if (/月初|一号|1号|每月第一天/.test(zh)) return "ついたち";
      if (/一整天|一天|整日/.test(zh)) return "いちにち";
      return "";
    case "空く":
    case "すく":
    case "あく":
      if (/肚子|腹|饥饿|饿了/.test(zh)) return "お腹が空く";
      if (reading === "すく" || /人变少|不拥挤|空旷|人少/.test(zh)) return "空く:すく";
      if (/空闲|空出时间|有空|闲暇/.test(zh)) return "空く:時間";
      if (key === "空く" || /空出|空位|座位/.test(zh)) {
        if (reading === "あく" || /空出|空位|座位/.test(zh)) return "空く:あく";
      }
      return "";
    case "開く":
      if (reading === "ひらく" && /举办|召开|开会|开办/.test(zh)) return "開催する";
      return reading === "あく" ? "開く:あく" : "開く";
    case "折り返す":
      if (/回电|回拨|电话|来电/.test(zh)) return "折り返す:電話";
      return /折返|返回|掉头|原路/.test(zh) ? "折り返す:戻る" : "";
    case "仕切り":
      return /主持|掌管|指挥|统筹/.test(zh) ? "" : key;
    case "降りる":
      return /辞去|退出|辞职|下楼/.test(zh) ? "" : key;
    case "バス":
      if (/低音|男低音/.test(zh)) return "バス:低音";
      if (/鲈鱼/.test(zh)) return "バス:魚";
      if (/浴|洗澡|泡澡|\bbath\b/i.test(zh)) return "バス:風呂";
      return /巴士|公[共交]|大巴|客车|班车|\bbus\b/i.test(zh) ? "バス:車" : "";
    case "ベース":
      if (/贝斯|低音|乐器|吉他|\bbass\b/i.test(zh)) return "ベース:音楽";
      return /基础|底座|基地|基调|垒|\bbase\b/i.test(zh) ? "ベース:土台" : "";
    case "コート":
      if (/球场|网球|场地|\bcourt\b/i.test(zh)) return "コート:球場";
      return /大衣|外套|风衣|上衣|\bcoat\b/i.test(zh) ? "コート:服" : "";
    case "ライト":
      if (/右|\bright\b/i.test(zh)) return "ライト:右";
      if (/光|灯|照明/.test(zh)) return "ライト:光";
      return /轻|淡|\blight\b/i.test(zh) ? "ライト:軽い" : "";
    case "ファン":
      if (/风扇|风机|扇叶/.test(zh)) return "ファン:扇風機";
      return /粉丝|爱好者|迷|支持者|\bfan\b/i.test(zh) ? "ファン:人" : "";
    case "パン":
      if (/平底锅|烤盘|煎锅|\bpan\b/i.test(zh)) return "フライパン";
      return key;
    case "バイト":
      return /字节|\bbyte\b/i.test(zh) ? "バイト:単位" : key;
    case "バンド":
      return /皮带|腕带|橡皮筋|带子|发带|频带/.test(zh) ? "バンド:帯" : key;
    case "トラック":
      if (/跑道|音轨|赛道|田径|轨道|\btrack\b/i.test(zh)) return "トラック:走路";
      return /卡车|货车|货运|\btruck\b/i.test(zh) ? key : "";
    case "カップ":
      return /奖杯/.test(zh) ? "トロフィー" : key;
    case "ネット":
      return /球网|渔网|网兜|网子|网状/.test(zh) ? "ネット:網" : key;
    case "ノート":
      return /音符|音调/.test(zh) ? "ノート:音符" : key;
    case "遅い":
      if (/速度|慢|缓/.test(zh)) return "遅い:速度";
      return /晚|迟|时间/.test(zh) ? "遅い:時間" : "";
    case "早い":
      return /速度/.test(zh) && !/时间/.test(zh) ? "速い" : key;
    case "辛い":
      if (reading === "からい") return "辛い:からい";
      if (reading === "つらい") return "辛い:つらい";
      if (/辣/.test(zh)) return "辛い:からい";
      return /苦|难受/.test(zh) ? "辛い:つらい" : "";
    case "経緯":
      return reading === "けいい" || /经过|来龙去脉|原委/.test(zh) ? key : "";
    case "引かれる":
      return /吸引|迷住/.test(zh) ? "引かれる:魅力" : "";
    case "ミキサー":
      return /调音|混音/.test(zh) ? "ミキサー:音響" : key;
    case "シート":
      if (/电子表格|工作表|spreadsheet/i.test(zh)) return "シート:表";
      if (/薄片|薄板|片材|床单|垫子|\bsheet\b/i.test(zh)) return "シート:薄片";
      return /坐|座/.test(zh) ? "シート:座席" : key;
    case "あがる":
      return /紧张|怯场/.test(zh) ? "あがる:緊張" : "";
    case "はな":
      if (zh.includes("鼻")) return "はな:鼻";
      return zh.includes("花") ? "花" : "";
    case "は":
      return zh.includes("牙") ? "は:歯" : "";
    case "かえる":
      if (/青蛙|蛙/.test(zh)) return "蛙";
      return zh.includes("回家") ? "帰る" : "";
    case "あめ":
      return zh.includes("雨") ? "雨" : "";
    case "起きる":
      return /起床|睡醒|醒来|起身|早起/.test(zh) ? "起きる:起床" : "";
    case "出る":
      return /出去|出门|离开/.test(zh) ? "出る:外" : "";
    case "定期":
      return /票|通勤/.test(zh) ? "定期:切符" : "";
    case "採用":
    case "採用する":
      if (/采用|采纳/.test(zh) && !/录用/.test(zh)) return "";
      return key === "採用" ? key : "採用する:雇用";
    case "課題":
      return /作业|功课/.test(zh) ? "課題:勉強" : "";
    case "本番":
      return /演|上台|舞台/.test(zh) ? "本番:舞台" : "";
    case "弾く":
      return reading === "ひく" || /奏|乐器|钢琴|吉他/.test(zh) ? "弾く:楽器" : "";
    case "フロント":
      return /前台|接待|服务台|front desk/i.test(zh) ? "フロント:受付" : "";
    case "聞く":
      return /询问|打听|提问/.test(zh) && !/听取|聆听/.test(zh) ? "聞く:質問" : "聞く:聴く";
    case "高い":
      if (/身材|个子|身高/.test(zh)) return "高い:身長";
      return /贵|价钱|价格/.test(zh) ? "高い:価格" : key;
    case "綺麗":
    case "きれい":
      if (/干净|整洁|清洁/.test(zh)) return key + ":清潔";
      return /美|漂亮|好看/.test(zh) ? key + ":美しい" : "";
    case "コンパス":
      if (/指南针|罗盘|指北|方向|方位/.test(zh)) return "コンパス:方位";
      return /圆规|画圆|绘图/.test(zh) ? "コンパス:製図" : key;
    case "スコア":
      return /乐谱|谱子/.test(zh) ? "スコア:楽譜" : key;
    case "コード":
      if (/和弦|和音|chord/i.test(zh)) return "コード:和音";
      if (/电线|绳|cord/i.test(zh)) return "コード:電線";
      return /代码|编码|代号|code/i.test(zh) ? "コード:符号" : "";
    case "キーボード":
      if (/电子琴|琴键|键盘乐器|音乐/.test(zh)) return "キーボード:楽器";
      return /打字|电脑|键盘|计算机|输入/.test(zh) ? "キーボード:入力" : key;
    case "ホーム":
    case "プラットフォーム":
      if (/车站|站台|月台|乘车处/.test(zh)) return key + ":駅";
      return key === "ホーム" ? "ホーム:家" : key;
    case "マウス":
      return /鼠标|电脑|计算机/.test(zh) ? "マウス:機器" : key;
    case "ボール":
      if (/碗|盆|搅拌容器|\bbowl\b/i.test(zh)) return "ボウル";
      return /球|\bball\b/i.test(zh) ? "ボール:球" : key;
    case "バレー":
      if (/排球|volleyball/i.test(zh)) return "バレーボール";
      return /山谷|谷地|valley/i.test(zh) ? "バレー:谷" : key;
    case "ダイヤ":
      if (/时刻|列车|铁路|运行图|班次|timetable/i.test(zh)) return "ダイヤ:時刻";
      if (/钻石|金刚石|钻戒|diamond/i.test(zh)) return "ダイヤモンド";
      return key;
    case "モール":
      return /商场|购物|商店街|商厦|mall/i.test(zh) ? "ショッピングモール" : key;
    case "アップル":
      return /公司|品牌|手机|电脑|商标/.test(zh) ? "" : /苹果/.test(zh) ? "アップル:果実" : key;
    case "ソース":
      return /来源|消息源|信息源|源代码|源码|source/i.test(zh) ? "ソース:情報" : key;
    case "ソフト":
      if (/软件|程序|software/i.test(zh)) return "ソフトウェア";
      if (/柔软|温和|轻柔|温柔|\bsoft\b/i.test(zh)) return "ソフト:柔らかい";
      if (/冰淇淋|冰激凌/.test(zh)) return "ソフトクリーム";
      return key;
    case "サイン":
      if (/信号|征兆|暗号|手势|标志|\bsign\b/i.test(zh)) return "サイン:合図";
      return /明星|偶像|名人|autograph/i.test(zh) ? "サイン:記念" : key;
    case "キー":
      return /键|钥匙|调性|关键|\bkey\b/i.test(zh) ? "キー:鍵" : key;
    case "バー":
      return /酒吧|吧台|横杆|横条|进度条|\bbar\b/i.test(zh) ? "バー:bar" : key;
    case "ポイント":
      if (/积分|点数|分数|points/i.test(zh)) return "ポイント:得点";
      if (/重点|要点|关键|要领|关键点/.test(zh)) return "ポイント:要点";
      return /地点|点|位置/.test(zh) ? "ポイント:点" : key;
    case "パス":
      if (/路径|文件夹|\bpath\b/i.test(zh)) return "パス:経路";
      return /通行证|传球|通过|跳过|\bpass\b/i.test(zh) ? "パス:通過" : key;
    case "ドライバー":
      if (/驾驶|司机|开车/.test(zh)) return "ドライバー:運転";
      return /螺丝刀|改锥/.test(zh) ? "ドライバー:工具" : key;
    case "サービス":
      return /接待|服务|款待/.test(zh) ? "サービス:接客" : key;
    case "そば":
      return /荞麦|面条|面食/.test(zh) ? "そば:麺" : "";
    case "迷う":
      return /迷路|走失|走错路|路痴/.test(zh) ? "迷う:道" : "";
    case "フリー":
    case "ただ":
      return /免费|无偿|不用钱/.test(zh) ? key + ":無料" : key;
    case "パート":
      return /兼职|打工|临时工/.test(zh) ? "パート:仕事" : key;
    case "タイ":
      return zh.includes("泰国") ? "タイ:国" : "";
    case "月":
      return /月亮|月球|月光/.test(zh) || reading === "つき" ? "月:天体" : "";
    case "アイス":
      if (/冰激凌|冰淇淋|冰糕|ice cream/i.test(zh)) return "アイスクリーム";
      if (/冰块|冰粒|^冰(?:\s*\(ice\))?$/i.test(zh)) return "アイス:氷";
      return key;
    case "キャップ":
      return /队长|领导|组长/.test(zh) ? "キャップ:首長" : key;
    case "反対":
      return /反对|不同意|异议/.test(zh) ? "反対:意見" : key;
    case "バラ":
      return /玫瑰|蔷薇|花/.test(zh) ? "バラ:花" : key;
    case "ワンピース":
      return /海贼王|航海王|动画|漫画/.test(zh) ? "" : key;
    default:
      return key;
  }
}
