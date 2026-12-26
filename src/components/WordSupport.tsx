import { ChevronDown, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { SpeakButton } from "./SpeakButton";
import { type Lexeme } from "@/lib/lexeme";
import { comparisonsFor } from "@/lib/comparisons";
import { speakEnglish } from "@/lib/speech";
import type { English } from "@/lib/english";

function unavailable() {
  toast.error("暂时无法播放英语，请检查设备上的英语语音。");
}

export function EnglishLine({
  entry,
  narrow = false,
}: {
  entry?: English | undefined;
  narrow?: boolean;
}) {
  if (!entry) return null;
  return (
    <button
      type="button"
      className={
        narrow
          ? "mb-1.5 flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-primary/5 px-1 py-1.5 text-center hover:bg-primary/10 focus-visible:outline-primary"
          : "flex min-h-12 w-full min-w-0 items-center justify-between gap-2 rounded-xl bg-primary/5 px-3 py-1.5 text-left hover:bg-primary/10 focus-visible:outline-primary"
      }
      aria-label={"播放英语：" + entry.text}
      onClick={(event) => {
        event.stopPropagation();
        if (!speakEnglish(entry.text, unavailable)) unavailable();
      }}
    >
      <span className="min-w-0 max-w-full break-words">
        <span className={narrow ? "block text-sm font-semibold" : "block text-base font-semibold"}>
          <span lang="en-US">{entry.text}</span>
          {narrow && (
            <Volume2
              aria-hidden
              className="ml-1 inline-block size-4 align-text-bottom text-primary"
            />
          )}
        </span>
        <span
          lang="en-fonipa"
          dir="ltr"
          className="block font-sans text-[0.9375rem] leading-snug tracking-wide text-muted-foreground"
        >
          /{entry.ipa}/
        </span>
      </span>
      {!narrow && (
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          <Volume2 className="size-4" aria-hidden />
          英语
        </span>
      )}
    </button>
  );
}

export function Contrasts({ card, expanded = false }: { card: Lexeme; expanded?: boolean }) {
  const entries = comparisonsFor(card);
  if (!entries.length) return null;
  return (
    <details open={expanded} className="group min-w-0 border-t border-border/70 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-1 rounded-md px-1 font-medium text-primary focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <span>词义对比</span>
        <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 pb-2">
        {entries.map(({ word, reading, meaning, kind, note }) => (
          <div key={kind + word + reading} className="min-w-0 break-words px-1">
            <div className="flex flex-wrap items-center justify-between gap-x-1">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span
                  className={
                    kind === "反义"
                      ? "rounded-md bg-orange-100 px-1.5 py-0.5 text-xs font-medium text-orange-900 dark:bg-orange-950 dark:text-orange-200"
                      : "rounded-md bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-accent-foreground"
                  }
                >
                  {kind}
                </span>
                <span lang="ja" className="font-jp text-base font-semibold">
                  {word}
                </span>
                {reading !== word && (
                  <span lang="ja" className="font-jp text-sm text-primary">
                    {reading}
                  </span>
                )}
                <span>{meaning}</span>
              </div>
              <SpeakButton text={reading} size="icon" label={"朗读对比词 " + word} />
            </div>
            <p className="mt-0.5 leading-relaxed text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
