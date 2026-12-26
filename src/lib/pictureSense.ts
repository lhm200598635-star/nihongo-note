import { definition, normalizeWord, wordSense, type Lexeme } from "./lexeme";

// A classroom or music term can have a picture different from its usual sense.
// These overrides select an illustration only, leaving translations and audio intact.
export function pictureSense(card: Lexeme): string {
  const key = normalizeWord(card.word);
  const zh = definition(card.meaning);
  const kana = normalizeWord(card.reading).replace(/[ァ-ヶ]/gu, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 96),
  );
  switch (key) {
    case "空いてる":
    case "空いている":
    case "空いた":
    case "空きました":
      if (/肚子|饥饿|饿了/.test(zh)) return "お腹が空く";
      if (/空闲|时间|有空(?![座位])/.test(zh)) return "空く:時間";
      if (/人少|人很少|人不多|空荡|空旷|不拥挤/.test(zh) || kana.startsWith("すい"))
        return "空いている:すく";
      if (/空着|空座|空位|座位|空出|空的/.test(zh) || kana.startsWith("あい"))
        return "空いている:あく";
      return "";
    case "バス":
      if (/黑鲈|大口鲈/.test(zh)) return "バス:魚";
      break;
    case "ライト":
      if (/手电/.test(zh)) return "ライト:光";
      break;
    case "ふく":
      if (/擦|拭/.test(zh)) return "拭く";
      if (/衣服|服装/.test(zh)) return "服";
      return "";
    case "課題":
      if (/学习任务|课后任务/.test(zh)) return "課題:勉強";
      break;
    case "キーボード":
      if (/电子键盘|音乐键盘/.test(zh)) return "キーボード:楽器";
      break;
    case "出る":
      if (zh === "出") return "出る:外";
      break;
    case "高い":
      if (/^高$|很高|高个子/.test(zh)) return "高い:身長";
      if (/高音|声音高|概率|高度|地位|高处/.test(zh)) return "";
      break;
    case "低い":
      if (/价格|便宜|声音|水平|概率|气温/.test(zh)) return "";
      break;
    case "聞く":
      if (/听[、,;]|聆听/.test(zh)) return "聞く:聴く";
      break;
    case "開く":
      if (/门|車門|窗/.test(zh) && !/举行|举办/.test(zh)) return "開く:あく";
      if (/召开|举行|举办/.test(zh)) return "会議";
      if (/店铺|开店|开业/.test(zh)) return "開店";
      break;
    case "閉じる":
      if (/眼睛|嘴|程序|网页/.test(zh)) return "";
      if (/门|窗/.test(zh)) return "閉める";
      break;
    case "切る":
      if (/电话|电源|联系|关系|开关|期限|过期|横穿|十字/.test(zh)) return "";
      if (/头发|理发/.test(zh)) return "髪を切る";
      break;
    case "分別":
      if (kana === "ふんべつ" || /判断力|分寸|明辨是非/.test(zh)) return "";
      break;
    case "ラフ":
      if (/草稿|草图|素描/.test(zh)) return "ラフスケッチ";
      if (/粗暴|粗鲁/.test(zh)) return "";
      break;
    case "アクアリウム":
      return /水族馆|海洋馆/.test(zh) ? "水族館" : "アクアリウム";
    case "バンド":
      if (/频带|频段/.test(zh)) return "";
      if (/腰带|皮带/.test(zh)) return "ベルト";
      if (/橡皮筋/.test(zh)) return "輪ゴム";
      break;
    case "バー":
      if (/进度条/.test(zh)) return "プログレスバー";
      return /酒吧|吧台|酒馆/.test(zh) ? "バー:bar" : "";
    case "ホーム":
      if (/首页|主页|主屏|桌面/.test(zh)) return "ホーム画面";
      if (!/家|住宅|站台|月台|车站|乘车处/.test(zh)) return "";
      break;
    case "ネット":
      if (/球网/.test(zh)) return "ネット:球網";
      break;
    case "パス":
      if (/传球|送球/.test(zh)) return "パス:送球";
      if (/跳过|放弃|略过|通过考试/.test(zh)) return "";
      break;
    case "トラック":
      if (/音轨|录音轨|音频/.test(zh)) return "トラック:音声";
      if (/铁轨|铁路/.test(zh)) return "線路";
      break;
    case "ソース":
      if (/源代码|源码|程序/.test(zh)) return "コード:符号";
      if (!/来源|信息源|出处|消息源|调味|酱|调料|sauce|source/i.test(zh)) return "";
      if (/出处/.test(zh)) return "ソース:情報";
      break;
    case "コード":
      if (/插头|电源线/.test(zh)) return "コード:電線";
      if (/密码|验证码|PIN/i.test(zh)) return "パスコード";
      break;
    case "キー":
      if (/按键|琴键|键盘/.test(zh)) return /琴/.test(zh) ? "鍵盤" : "キーボード:入力";
      return /钥匙/.test(zh) ? "キー:鍵" : "";
    case "サイン":
      if (/手势|暗号|信号/.test(zh)) return "サイン:合図";
      if (/征兆|预兆/.test(zh)) return "";
      break;
    case "アプローチ":
      if (!/高尔夫|切杆|球洞|果岭/.test(zh)) return "";
      break;
    case "ピック":
      if (/挑选|选择|接送/.test(zh)) return "";
      break;
    case "レコード":
      if (/记录|纪录|数据/.test(zh)) return "データ";
      break;
    case "マフラー":
      if (/排气|消声|消音/.test(zh)) return "";
      break;
    case "バイキング":
      return /自助餐|吃到饱|自助式/.test(zh) ? "バイキング:食事" : "";
    case "ソフト":
      if (/软[件体]/.test(zh)) return "ソフトウェア";
      break;
    case "上手":
    case "下手":
      if (/^(かみて|しもて)$/.test(kana) || /舞台/.test(zh)) return key + ":舞台";
      if (kana === "うわて" || kana === "したて") return "";
      break;
    case "いただく":
    case "頂く":
      if (/吃|喝|用餐|享用|进餐/.test(zh)) return "いただく";
      if (/领受|收到|得到|获赠|接受|赐予/.test(zh)) return "いただく:貰う";
      if (/请别人|劳驾|帮我|承蒙|山顶/.test(zh)) return "";
      break;
    case "あげる":
      return /赠|送给|给别人|礼物/.test(zh) ? "プレゼントする" : "";
    case "引き出し":
    case "引き出す":
      if (/钱|现金|款/.test(zh)) return "引き出す:お金";
      if (/抽屉/.test(zh)) return "引き出し";
      if (/潜力|才能|引出/.test(zh)) return "";
      break;
    case "あめ":
      if (/糖果|糖块|^糖$/.test(zh)) return "飴";
      break;
    case "はし":
      if (/筷/.test(zh)) return "箸";
      if (/桥/.test(zh)) return "橋";
      return /边缘|边上|末端|端点/.test(zh) ? "端" : "";
    case "かみ":
      if (/头发|毛发/.test(zh)) return "髪";
      if (/神/.test(zh)) return "神";
      return zh.includes("纸") ? "紙" : "";
    case "かえる":
      if (/更换|替换|交换/.test(zh)) return "交換";
      break;
    case "そば":
      if (/旁边|附近|身边/.test(zh)) return "そば:位置";
      break;
    case "つゆ":
      if (/梅雨/.test(zh)) return "梅雨";
      if (/露水/.test(zh)) return "露";
      return "";
    case "せき":
      if (/座位/.test(zh)) return "座席";
      return /咳/.test(zh) ? "咳" : "";
    case "かぜ":
      if (/感冒|鼻涕/.test(zh)) return "風邪";
      return /风/.test(zh) ? "風" : "";
    case "中":
    case "間":
    case "前":
    case "前に":
      if (/以前|之前|时间|期间|过程中|正在|之内|空隙|间隔|刚才|当中时/.test(zh)) return "";
      if (kana === "ちゅう" || kana === "じゅう" || kana === "ま" || kana === "かん") return "";
      break;
    case "ただいま":
      if (/现在|此刻|马上|正在/.test(zh)) return "";
      break;
    case "退社":
      if (/辞职|离职|辞去/.test(zh)) return "退社:退職";
      if (/下班|离开公司/.test(zh)) return "退社:帰宅";
      return "";
    case "うまい":
      if (/好吃|美味/.test(zh)) return "おいしい";
      return /擅长|厉害|熟练/.test(zh) ? "上手" : "";
    case "やさしい":
      if (/温柔|善良|体贴/.test(zh)) return "優しい";
      if (/简单|容易/.test(zh)) return "簡単";
      return "";
    case "はなす":
      return /说话|说|交谈/.test(zh) ? "話す" : "";
  }
  return wordSense(card);
}
