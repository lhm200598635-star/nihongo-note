import type { Card, Picture } from "@/lib/cards";
import { displayMeaning } from "@/lib/english";
import { studyContent } from "@/lib/study";
import { MASTERED_STAGE } from "@/lib/srs";
import { SpeakButton } from "./SpeakButton";
import { useEnglish } from "@/lib/useEnglish";
import { Contrasts, EnglishLine } from "./WordSupport";
import { PictureThumbnail } from "./PictureThumbnail";

export function WordRow({
  card,
  edit,
  device,
}: {
  card: Card;
  edit: (card: Card) => void;
  device?: ReadonlyMap<string, Picture>;
}) {
  const english = useEnglish(card);
  return (
    <li className="paper flex min-w-0 flex-col gap-1.5 rounded-2xl p-3">
      <div className="flex items-center gap-2">
        <PictureThumbnail card={card} device={device} />
        <button
          type="button"
          className="min-h-12 min-w-0 flex-1 break-words text-left"
          onClick={() => edit(card)}
        >
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span lang="ja" className="font-jp min-w-0 text-xl font-bold">
              {card.word}
            </span>
            {card.reading && card.reading !== card.word && (
              <span lang="ja" className="min-w-0 text-sm text-primary">
                {card.reading}
              </span>
            )}
            {card.stage >= MASTERED_STAGE && (
              <span className="rounded-full bg-primary-soft px-2 text-xs text-accent-foreground">
                已掌握
              </span>
            )}
          </span>
          <span className="block text-sm text-muted-foreground">
            {displayMeaning(studyContent(card).meaning, english)}
          </span>
        </button>
        <SpeakButton text={card.reading || card.word} />
      </div>
      <EnglishLine entry={english} />
      <Contrasts card={card} />
    </li>
  );
}
