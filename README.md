# Nihongo Note

Build a production-ready mobile-first Chinese-language Japanese vocabulary PWA named 我的日语词库（日本語ノート） for iPhone Safari. Include install manifest/icons, flashcards with reveal, Japanese speech synthesis for words/examples, search, add/edit/delete, JSON import/export, daily review and spaced repetition (1, 2, 4, 7, 15 and 30 days on successive correct answers, one retry at the end of the daily round and next-day review after a miss), mistakes and stats. Use local storage fallback; if available without paid upgrades, secure authenticated cloud database with per-user RLS and email login, never expose personal learning data publicly. Provide documented authenticated vocabulary import API if feasible, do not claim ChatGPT auto sync works until integrated. Seed these 30 cards, each line word|reading|Chinese|Japanese example|Chinese translation. 撤去|てっきょ|拆除、撤场|ライブ終了後、ステージを撤去します。|演出结束后拆除舞台。
居場所|いばしょ|容身之处|自分の居場所を見つけたい。|想找到自己的归属。
仮眠|かみん|小睡|休憩中に仮眠を取る。|休息时小睡。
了承|りょうしょう|知悉、同意|あらかじめご了承ください。|敬请事先谅解。
仕分け|しわけ|分拣|荷物の仕分けをする。|分拣货物。
荷下ろし|におろし|卸货|トラックの荷下ろしを手伝う。|帮忙卸货。
積み込み|つみこみ|装货|荷物の積み込みが終わった。|装货完毕。
案件|あんけん|事项、工作项目|新しい案件が入りました。|有新工作了。
接客|せっきゃく|接待顾客|接客の経験があります。|有接待顾客的经验。
惹かれる|ひかれる|被吸引|彼女の演奏に惹かれた。|被她的演奏吸引了。
大雑把|おおざっぱ|粗略|大雑把な説明です。|这是粗略的说明。
仕組み|しくみ|机制|社会保険の仕組みを学ぶ。|学习社会保险机制。
仕切り|しきり|隔断|部屋に仕切りを作る。|设置隔断。
薄毛|うすげ|头发稀疏|薄毛が気になる。|在意头发稀疏。
一目惚れ|ひとめぼれ|一见钟情|この楽器に一目惚れした。|第一眼就喜欢这件乐器。
こまめに|こまめに|勤快地、频繁地|こまめに水分を取る。|经常补充水分。
やけに|やけに|格外地|今日はやけに寒い。|今天格外冷。
ひっそり|ひっそり|静悄悄地|ひっそりと暮らす。|安静地生活。
推奨|すいしょう|推荐|この方法を推奨します。|推荐这种方法。
折り返す|おりかえす|返回、回电话|後で折り返します。|稍后回电话。
気まずい|きまずい|尴尬|気まずい雰囲気になった。|气氛变得尴尬。
一助|いちじょ|一点帮助|学習の一助となる。|对学习有所帮助。
矛盾|むじゅん|矛盾|説明に矛盾がある。|说明存在矛盾。
経緯|けいい|经过|事件の経緯を説明する。|说明事件经过。
満ちる|みちる|充满|希望に満ちている。|充满希望。
リハーサル|リハーサル|彩排 (rehearsal)|本番前にリハーサルをする。|演出前彩排。
バリアフリー|バリアフリー|无障碍 (barrier-free)|バリアフリーの施設です。|这是无障碍设施。
モニタリング|モニタリング|监测 (monitoring)|利用者の状態をモニタリングする。|持续观察服务对象状态。
カジュアル|カジュアル|休闲 (casual)|カジュアルな服装で来てください。|请穿休闲服装来。
ニュアンス|ニュアンス|细微语义差别 (nuance)|言葉のニュアンスが違う。|词语的细微含义不同。 Use a clean green and ivory design with bottom navigation and large touch targets. Test core flows. No paid upgrades. Prepare for public HTTPS publication with private user data.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nihongo-note.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a260690c-b590-4988-9891-397ebd45b9bc).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
