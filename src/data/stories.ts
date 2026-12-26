import type { EventId } from '../types/common'
import type { Speaker, StoryCondition, StoryText } from '../types/story'
import { trialEvents } from './events'
import { trialSurvivalConfig } from './survival'

// 各行は描写2種、セリフ3種。番号は公開後に振り直さない。
type Variants = readonly [string, string, string, string, string]
const phrases: Partial<Record<EventId, Variants>> = {
  E01: [
    '冬眠穴の奥に、小さな息づかいが加わりました。',
    '外は冬。暗い寝床で、一頭のクマの時間が動き始めます。',
    'あたたかい。',
    'ここにいるよ。',
    '小さな音がする。',
  ],
  E02: [
    'この冬、母のそばでぬくもりを分けてもらう子は、この一頭です。',
    '寝床で身を寄せると、きょうだいの小さな足が触れました。',
    'もう少しくっつこう。',
    'みんな、そばへおいで。',
    '母のとなりはあたたかい。',
  ],
  E03: [
    '母の腹に身を寄せて、乳を飲みました。',
    '寝床で口を動かすと、母の乳がゆっくり広がります。',
    'もうひとくち。',
    'ほっとする。',
    'このにおい、覚えている。',
  ],
  E04: [
    '穴の外へ、母の後について出ました。',
    '母と踏む土には、寝床と違うにおいがあります。',
    'まぶしいね。',
    '足の下がやわらかい。',
    'あの音は何だろう。',
  ],
  E05: [
    '春の葉を口に含むと、青い香りが広がりました。',
    '母のあとを歩いていると、鼻先にやわらかな若葉が触れました。',
    'この葉にしよう。',
    'もう一枚。',
    '葉のにおいがする。',
  ],
  E06: [
    '鼻先で土を寄せ、アリを探して食べました。',
    '小さな鼻を木の根元に近づけると、足もとでアリが動きました。',
    'ここにもいる。',
    'もう少し掘ろう。',
    '地面がくすぐったい。',
  ],
  E07: [
    '夏の日差しの下、枝に残った熟した果実を見つけました。',
    '空腹で足を止めた先に、熟した実がありました。ひと口かじると、甘い汁が広がります。',
    '甘い。もうひとつあるかな。',
    '鼻の先まで甘くなった。',
    '小さい実だけど、見つけるとうれしい。',
  ],
  E08: [
    '落ち葉のあいだから、ドングリを拾いました。',
    '子の足音を聞きながら、落ち葉に半分埋もれたドングリを拾いました。',
    'いい音がした。',
    'もうひとつあるかな。',
    'ここにも落ちている。',
  ],
  E09: [
    '実の少ない林で、別の食べ物を見つけました。',
    '木の実を探して、いつもより遠くまで歩きました。',
    'ここに食べ物があった。',
    '向こうまで行こう。',
    'まだ先に木が見える。',
  ],
  E10: [
    '森に出てから初めての冬眠です。穴の奥へ進むと、風の音が遠のきました。',
    'また冬が来ました。風を背に、穴の奥で体を丸めます。',
    'ここで休もう。',
    '静かだな。',
    '風の音が遠い。',
  ],
  E11: [
    '母と別れ、ひとりで森を歩き始めました。',
    '別々の方向へ歩き、母の足音が遠ざかります。',
    '今日はこっちへ。',
    '自分で探そう。',
    '道が分かれている。',
  ],
  E12: [
    '生まれた場所を離れ、新しい森に落ち着きました。',
    '遠くまで歩いた先に、これから暮らす森が広がります。',
    'どんな木があるかな。',
    'ここを歩いてみよう。',
    'ずいぶん歩いてきたな。',
  ],
  E13: [
    '生まれた森の近くに、暮らす場所を定めました。',
    'これから歩くのは、生まれた場所にほど近い森です。',
    'あの木を覚えている。',
    'なじみの森で暮らそう。',
    '土のにおいがする。',
  ],
  E14: [
    '夏の森で出会った相手と交尾しました。',
    '夏の森で別のクマと出会い、やがて離れました。',
    '近くにいたんだね。',
    '足音が遠ざかる。',
    '木の向こうへ行った。',
  ],
  E15: [
    '秋が深まるころ、体の中で着床が起きました。',
    'この秋、森を歩くクマの妊娠が始まりました。',
    '落ち葉が厚くなった。',
    '風がひんやりする。',
    '冬が近い。',
  ],
  E16: [
    '冬の寝床で初めて子を産み、腹もとにそっと寄せました。',
    'また子を迎える冬です。寝床に新しい息づかいが加わりました。',
    'ここにおいで。',
    'そっと包もう。',
    'あたたかくしよう。',
  ],
  E17: [
    '母が命を落とし、ここからは一頭で過ごします。',
    '寄り添っていた母を失い、ひとりで森に残りました。',
    'いつものぬくもりがない。',
    'どちらへ行けばいいのだろう。',
    '聞こえるのは森の音だけ。',
  ],
  E20: [
    '夏の森の縁から畑に近づき、食べ物を見つけました。',
    '秋の風に混じる熟した実のにおいをたどり、人の暮らす場所の近くで食べました。',
    'ここにも食べ物がある。',
    '甘いにおいがする。',
    '森の奥とは違う場所だ。',
  ],
  E18: [
    '冬に持ち越せた蓄えは、十分とはいえません。',
    'この冬は、少ない蓄えで穴に入ります。',
    '体を丸めよう。',
    '風が強い。',
    '今は休もう。',
  ],
  E19: [
    'この季節に、一頭のクマの一生が終わりました。',
    'この季節を区切りに、観察記録を閉じます。',
    '最後の季節を、ここに記します。',
    'ここまでの足取りが記録に残ります。',
    '観察はここまでです。',
  ],
  E22: [
    '人里に姿を見せた後、管理のために捕獲されました。',
    '以前にも捕獲されたクマが、里で目撃された後、再び管理のために捕獲されました。',
    '森へ戻りたい。',
    'あたりに人の気配がする。',
    '今は身動きがとれない。',
  ],
  E23: [
    '別の動物を対象としたわなにかかりました。',
    '森を歩いている途中、別の獣のために設けられたわなで捕獲されました。',
    '先へ進めない。',
    '足もとの様子がいつもと違う。',
    '森の音が聞こえるのに。',
  ],
  E24: [
    '捕獲された後、人里を避けるよう促す学習放獣で森へ戻りました。',
    '再び学習放獣で森へ戻り、木立の間へ入っていきました。',
    '木のにおいがする。',
    'また森を歩ける。',
    '静かな方へ行こう。',
  ],
  E25: [
    '以前に人里で目撃され、放獣されたクマが、別の季節に再び里の近くで見つかりました。',
    '放獣から季節が進み、森と人里の境で再び姿を見せました。',
    'あたりに人のにおいが残っている。',
    '森の外が見える。',
    '里のにおいを覚えている。',
  ],
  E26: [
    '保護する人が現れ、しばらく森を離れて治療と休養を受けることになりました。',
    '捕獲後に受け入れ先が見つかり、保護施設へ移りました。',
    'ここは森とは違う。',
    '少し休めそうだ。',
    'ここでも体を休めよう。',
  ],
  E27: [
    '動物園で暮らし始めました。飼育員が食事を用意し、食べ方や歩き方を見守ります。',
    '食事と見回りの合間、展示場の水辺や遊具のそばを自分のペースで歩きます。',
    '食べ物のにおいがする。',
    '今日は遊具のそばまで歩こう。',
    '水辺で少し休もう。',
  ],
  E28: [
    '展示場の外で、何度か見かけた来園者が、このクマの名前を小さな声で呼びました。',
    '来るたびに姿を探す人がいます。今日はクマが遊具のそばに座るまで、離れたところから見守っていました。',
    '向こうで声が聞こえた。',
    '今日は人の足音がする。',
    'ここから外がよく見える。',
  ],
  E31: [
    '里の人たちが、クマを引き寄せるものを片付けました。',
    '森に近い集落で、クマの誘引物が取り除かれました。',
    'あの場所のにおいが薄れた。',
    '森の方へ歩こう。',
    'いつもとは違うにおいだ。',
  ],
  E30: [
    '人との関わりの中で、このクマは命を終えました。',
    'この季節に、人為的な要因による死亡が記録されました。',
    'この森で過ごした一生でした。',
    '足取りはここまでです。',
    '最後の季節を記します。',
  ],
  E32: [
    '事故に遭い、体を傷めました。',
    '体調を崩し、いつもの歩みがゆっくりになりました。',
    '少し休もう。',
    '体が重い。',
    '今日は寝床で体を休めよう。',
  ],
}

export const milestoneNames: Partial<Record<EventId, string>> = {
  E01: '冬の誕生',
  E02: '家族を知る',
  E03: '母の乳を飲む',
  E04: '母と穴を出る',
  E10: '冬眠穴に入る',
  E11: '母との子別れ',
  E12: '遠くの森へ',
  E13: '生まれた森の近く',
  E18: '蓄えの少ない冬',
  E19: '最後の季節',
  E30: '人為的な死亡',
}
export function eventName(id: EventId) {
  return (
    trialEvents.find((event) => event.id === id)?.name ?? milestoneNames[id] ?? 'この季節の出来事'
  )
}
const resultPairs: Partial<Record<EventId, readonly [string, string]>> = {
  E09: ['alternative', 'explore'],
  E14: ['mated', 'encounter'],
  E19: ['death', 'limit'],
  E32: ['accident', 'illness'],
}

const variantIds = ['D01', 'D02', 'L01', 'L02', 'L03'] as const
type StoryVariant = {
  when?: StoryCondition
  speaker?: Speaker
}

const storyConditions: Partial<Record<EventId, StoryCondition>> = {
  E02: { mother: ['同行中'] },
  E03: { mother: ['同行中'] },
  E04: { mother: ['同行中'] },
  E15: { sex: ['メス'] },
  E16: { sex: ['メス'] },
  E25: { returnVisit: true },
  E27: { life: ['園'] },
  E28: { life: ['園'] },
}

// 条件つきの文章は、結果の組と発生時点の条件を両方満たしたときだけ使う。
const variants: Partial<
  Record<EventId, Partial<Record<(typeof variantIds)[number], StoryVariant>>>
> = {
  E02: {
    D01: { when: { siblings: { lt: 1 } } },
    D02: { when: { siblings: { gte: 1 } } },
    L02: { when: { siblings: { gte: 1 } }, speaker: '母' },
    L03: { when: { siblings: { lt: 1 } } },
  },
  E05: { D02: { when: { stage: ['母に依存する時期'], mother: ['同行中'] } } },
  E06: { D02: { when: { age: { lt: 1 } } } },
  E07: { D02: { when: { nutrition: { lt: 'P17.forageBelow' } } } },
  E08: { D02: { when: { reproduction: ['育児'] } } },
  E10: {
    D01: { when: { history: [{ eventId: 'E10', count: { lt: 1 } }] } },
    D02: { when: { history: [{ eventId: 'E10' }] } },
  },
  E12: { L03: { when: { sex: ['オス'] } } },
  E13: { L02: { when: { sex: ['メス'] } } },
  E16: {
    D01: { when: { history: [{ eventId: 'E16', count: { lt: 1 } }] } },
    D02: { when: { history: [{ eventId: 'E16' }] } },
  },
  E20: {
    D01: { when: { season: ['夏'] } },
    D02: { when: { season: ['秋'] } },
  },
  E22: { D02: { when: { history: [{ eventId: 'E22' }] } } },
  E24: { D02: { when: { history: [{ eventId: 'E24' }] } } },
  E25: { L03: { when: { history: [{ eventId: 'E25' }] } } },
  E26: {
    D01: { when: { routeKey: ['direct'] } },
    D02: { when: { routeKey: ['afterCapture'] } },
    L03: { when: { history: [{ eventId: 'E26' }] } },
  },
  E27: {
    D01: { when: { routeKey: ['arrival'] } },
    D02: { when: { routeKey: ['daily'] } },
    L02: { when: { routeKey: ['daily'] } },
    L03: { when: { routeKey: ['daily'] } },
  },
  E32: {
    L03: {
      when: { life: ['園'], routeKey: ['zooInjury'], health: { lt: trialSurvivalConfig.lowBelow } },
    },
  },
}

export const stories: StoryText[] = (Object.entries(phrases) as [EventId, Variants][]).flatMap(
  ([eventId, texts]) =>
    texts.map((text, index): StoryText => {
      const pairs = resultPairs[eventId]
      const pair = pairs?.[index === 0 || index === 2 ? 0 : 1]
      const commonCondition: StoryCondition | undefined = pair
        ? { result: [pair] }
        : storyConditions[eventId]
      const variant = variants[eventId]?.[variantIds[index]]
      const condition = variant?.when ? { ...commonCondition, ...variant.when } : commonCondition
      const base = {
        eventId,
        text,
        order: index < 2 ? index + 1 : index - 1,
        basis: '創作' as const,
        pair,
        when: condition ? ([condition] as const) : undefined,
      }
      if (index < 2)
        return {
          ...base,
          kind: '描写',
          speaker: '語り手',
          id: index === 0 ? `T-${eventId}-D01` : `T-${eventId}-D02`,
        }
      return {
        ...base,
        kind: 'セリフ',
        speaker: variant?.speaker ?? (eventId === 'E19' || eventId === 'E30' ? '語り手' : '主人公'),
        id:
          index === 2 ? `T-${eventId}-L01` : index === 3 ? `T-${eventId}-L02` : `T-${eventId}-L03`,
      }
    }),
)
