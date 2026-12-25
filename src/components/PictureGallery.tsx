import { useMemo, useState } from "react";
import { Eye, EyeOff, Pencil } from "lucide-react";
import type { Card } from "@/lib/cards";
import { studyContent } from "@/lib/study";
import { SpeakButton } from "./SpeakButton";
import { MemoryPicture } from "./MemoryPicture";
import { splitPicture, type Picture } from "@/lib/cards";
import { Button } from "./ui/button";

type Illustrated = { card: Card; picture: Picture };

function PictureCard({
  item: { card, picture },
  quiz,
  edit,
}: {
  item: Illustrated;
  quiz: boolean;
  edit: (card: Card) => void;
}) {
  const [shown, setShown] = useState(!quiz);
  const { meaning } = studyContent(card);
  return (
    <li className="paper flex min-w-0 flex-col rounded-2xl p-2">
      <button
        type="button"
        className="flex w-full flex-1 flex-col items-center gap-2 rounded-xl pb-2 text-center focus-visible:outline-primary"
        aria-expanded={shown}
        onClick={() => setShown(!shown)}
      >
        <MemoryPicture picture={picture} variant="gallery" />
        {shown ? (
          <span className="block w-full space-y-1 break-words px-1">
            <span className="font-jp block text-xl font-bold leading-snug" lang="ja">
              {card.word}
            </span>
            {card.reading && card.reading !== card.word && (
              <span lang="ja" className="block text-sm text-primary">
                {card.reading}
              </span>
            )}
            <span className="block text-sm font-medium">{meaning}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {picture[0]}
            </span>
          </span>
        ) : (
          <span className="py-1 text-sm font-medium text-primary">点图看答案</span>
        )}
      </button>
      {shown && (
        <div className="mt-auto flex items-center justify-between border-t pt-1">
          <Button
            variant="ghost"
            size="icon-touch"
            aria-label={`编辑：${card.word}`}
            onClick={() => edit(card)}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <SpeakButton text={card.reading || card.word} />
        </div>
      )}
    </li>
  );
}

export function PictureGallery({
  cards,
  edit,
  device,
}: {
  cards: readonly Card[];
  edit: (card: Card) => void;
  device?: ReadonlyMap<string, Picture>;
}) {
  const [quiz, setQuiz] = useState(false);
  const [limit, setLimit] = useState(24);
  const items = useMemo(
    () =>
      cards.flatMap((card) => {
        const picture = splitPicture(card.example_zh).picture ?? device?.get(card.word);
        return picture ? [{ card, picture }] : [];
      }),
    [cards, device],
  );

  if (items.length === 0) {
    return <p className="py-10 text-center text-muted-foreground">没有匹配的片假名图卡</p>;
  }
  return (
    <section aria-label="片假名图卡">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{items.length} 张图卡</p>
        <Button
          variant={quiz ? "default" : "soft"}
          size="touch"
          aria-pressed={quiz}
          onClick={() => setQuiz(!quiz)}
        >
          {quiz ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
          {quiz ? "显示全部答案" : "看图自测"}
        </Button>
      </div>
      {quiz && (
        <p className="mb-3 text-sm text-muted-foreground">
          看图说日语，点图核对。这里不计入复习记录。
        </p>
      )}
      <ul className="grid grid-cols-2 items-start gap-3" key={String(quiz)}>
        {items.slice(0, limit).map((item) => (
          <PictureCard key={item.card.id} item={item} quiz={quiz} edit={edit} />
        ))}
      </ul>
      {limit < items.length && (
        <Button
          variant="soft"
          size="touch"
          className="mt-4 w-full"
          onClick={() => setLimit(limit + 24)}
        >
          继续看图（还剩 {items.length - limit} 张）
        </Button>
      )}
    </section>
  );
}
