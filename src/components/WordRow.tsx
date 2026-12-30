import { spoken } from "@/lib/cards";
import { ExampleReading } from "./ExampleReading";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "./ui/button";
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
  deck = [],
  sharedAction,
}: {
  card: Card;
  deck?: readonly Card[];
  edit?: (card: Card) => void;
  sharedAction?: React.ReactNode;
  device?: ReadonlyMap<string, Picture>;
}) {
  const [expanded, setExpanded] = useState(false);
  const content = studyContent(card);
  const english = useEnglish(card);
  return (
    <li className="paper flex min-w-0 flex-col gap-1.5 rounded-2xl p-3">
      <div className="flex items-center gap-2">
        <PictureThumbnail card={card} device={device} />
        <button
          type="button"
          className="min-h-12 min-w-0 flex-1 break-words text-left"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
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
            <ChevronDown
              aria-hidden
              className={`ml-auto size-4 text-muted-foreground ${expanded ? "rotate-180" : ""}`}
            />
            {card.stage >= MASTERED_STAGE && (
              <span className="rounded-full bg-primary-soft px-2 text-xs text-accent-foreground">
                已掌握
              </span>
            )}
          </span>
          <span className="block text-sm text-muted-foreground">
            {displayMeaning(content.meaning, english)}
          </span>
        </button>
        <SpeakButton text={spoken(card, card.reading || card.word, "word")} />
      </div>
      <EnglishLine entry={english} />
      {sharedAction}
      {expanded && (
        <div className="space-y-3 break-words border-t pt-3">
          {content.example && (
            <div className="flex items-start gap-2 rounded-xl bg-muted p-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p lang="ja" className="font-jp text-lg">
                  {content.example}
                </p>
                {content.exampleReading && (
                  <ExampleReading reading={content.exampleReading} />
                )}
                {content.exampleZh && <p className="text-sm">{content.exampleZh}</p>}
              </div>
              <SpeakButton
                text={spoken(card, content.exampleReading || content.example, "example")}
                label="朗读例句"
                size="icon"
              />
            </div>
          )}
          <Contrasts card={card} deck={deck} expanded />
          {edit && <Button
            type="button"
            variant="soft"
            size="touch"
            className="w-full"
            onClick={() => edit(card)}
          >
            编辑
          </Button>}
        </div>
      )}
    </li>
  );
}
