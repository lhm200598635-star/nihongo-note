import { spoken } from "@/lib/cards";
import { ExampleReading } from "./ExampleReading";
import { useEffect, useState } from "react";
import { Image as PictureIcon, Undo2, Volume2 } from "lucide-react";
import { pictureScenes, pictureSrc } from "@/lib/pictureScenes";
import { MemoryPicture } from "./MemoryPicture";
import { useEnglish } from "@/lib/useEnglish";
import { Contrasts, EnglishLine } from "./WordSupport";
import { cardArt } from "@/lib/cardArt";
import { meaningPicture } from "@/lib/meaningPictures";
import { displayMeaning, questionMeaning } from "@/lib/english";
import type { Card, Picture } from "@/lib/cards";
import { toast } from "sonner";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { speakJa, stopSpeaking } from "@/lib/speech";
import type { PracticeMode, studyContent } from "@/lib/study";

interface PracticeCardProps {
  deck?: readonly Card[];
  card: Card;
  content: ReturnType<typeof studyContent>;
  mode: PracticeMode;
  flipped: boolean;
  onFlip: () => void;
}

function PicturePrompt({
  card,
  picture,
  onFlip,
}: Pick<PracticeCardProps, "card" | "onFlip"> & {
  picture: Picture;
}) {
  const [hint, setHint] = useState(false);
  return (
    <div className="paper flex min-h-[22rem] w-full min-w-0 flex-col items-center gap-3 rounded-3xl p-5">
      <button
        type="button"
        className="flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl text-center focus-visible:outline-primary"
        onClick={onFlip}
      >
        <span
          lang="ja"
          className="font-jp w-full break-words text-4xl font-bold leading-tight sm:text-5xl"
        >
          {card.word}
        </span>
        {hint && <MemoryPicture word={card.word} picture={picture} variant="hint" />}
        <span className="text-sm text-muted-foreground">先想读音和意思，再翻卡核对。</span>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="touch"
        aria-expanded={hint}
        onClick={() => setHint(!hint)}
        className="text-primary"
      >
        <PictureIcon aria-hidden="true" />
        {hint ? "收起图片" : "看图提示"}
      </Button>
    </div>
  );
}

function ListeningPrompt({
  reading,
  example,
  frame,
}: {
  reading: string;
  example: string;
  frame: string;
}) {
  // One user gesture and one utterance. Two speakJa calls would cancel the word.
  const pause = /[。！？.!?]$/u.test(reading) ? "" : "。";
  const prompt = example ? reading + pause + example : reading;
  useEffect(() => stopSpeaking, []);
  return (
    <div className={`${frame} items-center justify-center gap-4`}>
      <Button
        type="button"
        size="xl"
        onClick={() => {
          if (!speakJa(prompt)) toast.error("此浏览器暂时无法播放日语");
        }}
      >
        <Volume2 aria-hidden="true" />
        播放日语
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {example ? "听单词和例句，想想这个词的意思。" : "暂无例句，听单词猜意思。"}
      </p>
    </div>
  );
}

export function PracticeCard({ card, deck = [], content, mode, flipped, onFlip }: PracticeCardProps) {
  const reading = spoken(card, card.reading || card.word, "word");
  const picture = content.picture && content.picture[1] >= 2048 ? content.picture : cardArt(card) ?? content.picture ?? meaningPicture(card);
  const english = useEnglish(card, flipped);
  useEffect(() => {
    if (flipped || !picture) return;
    for (const id of pictureScenes(card.word, picture)) {
      const image = new Image();
      image.src = pictureSrc(id);
    }
  }, [card.word, picture, flipped]);
  useEffect(() => {
    if (flipped) return stopSpeaking;
    return undefined;
  }, [card.id, flipped]);
  const frame = "paper flex min-h-[22rem] w-full min-w-0 flex-col rounded-3xl p-6";

  if (flipped) {
    return (
      <section
        aria-label="词卡答案"
        style={{ boxShadow: "none" }}
        className={
          picture
            ? "paper flex min-h-[22rem] w-full min-w-0 flex-col gap-2.5 rounded-3xl p-4 sm:gap-3 sm:p-5"
            : `${frame} gap-4`
        }
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p
              lang="ja"
              className={
                picture
                  ? "font-jp text-balance break-words text-[1.75rem] leading-tight font-bold min-[365px]:text-3xl min-[390px]:text-4xl"
                  : "font-jp break-words text-4xl font-bold"
              }
            >
              {card.word}
            </p>
            {card.reading && card.reading !== card.word && (
              <p lang="ja" className="mt-1 break-words text-lg text-primary">
                {card.reading}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {picture && (
              <Button
                variant="ghost"
                size="touch"
                className="min-w-11 px-1 text-sm text-primary"
                aria-label="翻回题面"
                onClick={onFlip}
              >
                <Undo2 aria-hidden className="min-[365px]:hidden" />
                <span className="hidden min-[365px]:inline">翻回题面</span>
              </Button>
            )}
            <SpeakButton text={reading} label="朗读单词" />
          </div>
        </div>
        {picture && <MemoryPicture word={card.word} picture={picture} variant="answer" />}
        {content.meaning && (
          <p className="break-words text-xl font-medium">
            {displayMeaning(content.meaning, english)}
          </p>
        )}
        <EnglishLine entry={english} />
        {content.example && (
          <div className={picture ? "rounded-2xl bg-muted p-3 sm:p-4" : "rounded-2xl bg-muted p-4"}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 break-words">
                <p lang="ja" className="font-jp text-lg leading-relaxed">
                  {content.example}
                </p>
                {content.exampleReading && (
                  <ExampleReading reading={content.exampleReading} />
                )}
              </div>
              <SpeakButton
                text={spoken(card, content.exampleReading || content.example, "example")}
                label="朗读例句"
                size="icon"
              />
            </div>
            {content.exampleZh && (
              <p className="mt-1 break-words text-sm text-muted-foreground">{content.exampleZh}</p>
            )}
          </div>
        )}
        <Contrasts deck={deck} key={card.id} card={card} expanded />
        {content.note && (
          <div className="min-w-0 break-words text-sm text-muted-foreground">
            <p className="font-medium">
              {content.source} · {content.note}
            </p>
            {content.context && <p className="mt-1 whitespace-pre-line">{content.context}</p>}
          </div>
        )}
        {!picture && (
          <Button variant="ghost" size="touch" className="mt-auto self-end" onClick={onFlip}>
            翻回题面
          </Button>
        )}
      </section>
    );
  }

  if (mode === "listening") {
    const example = content.exampleReading?.trim() || content.example.trim();
    return (
      <ListeningPrompt
        key={card.id}
        reading={reading.trim() || card.word}
        example={spoken(card, example, "example")}
        frame={frame}
      />
    );
  }

  const chinese = mode === "chinese" && content.meaning.trim() !== "";
  if (!chinese && picture) {
    return <PicturePrompt key={card.id} card={card} picture={picture} onFlip={onFlip} />;
  }
  return (
    <button
      type="button"
      onClick={onFlip}
      className={`${frame} cursor-pointer items-center justify-center gap-6 text-center focus-visible:outline-2 focus-visible:outline-primary`}
    >
      {chinese ? (
        <p className="max-w-full break-words text-3xl font-bold leading-tight">
          {questionMeaning(card.word, content.meaning)}
        </p>
      ) : (
        <p lang="ja" className="font-jp max-w-full break-words text-5xl font-bold leading-tight">
          {card.word}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {chinese ? "先把日语说出来，再翻卡核对。" : "先想读音和意思，再翻卡核对。"}
      </p>
    </button>
  );
}
