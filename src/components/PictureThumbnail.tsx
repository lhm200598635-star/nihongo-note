import { useRef, useState } from "react";
import type { Card, Picture } from "@/lib/cards";
import { pictureFor } from "@/lib/meaningPictures";
import { pictureScenes, pictureSrc } from "@/lib/pictureScenes";
import { studyContent } from "@/lib/study";
import { MemoryPicture } from "./MemoryPicture";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

/**
 * Keep the list light: request one lazy image, and only mount the full scene
 * and dialog when opened. The enclosing word and audio controls stay separate.
 */
export function PictureThumbnail({
  card,
  device,
}: {
  card: Card;
  device?: ReadonlyMap<string, Picture> | undefined;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<number>();
  const picture = pictureFor(card, device);
  if (!picture) return null;
  const first = pictureScenes(card.word, picture)[0];
  if (first === undefined || first === failed) return null;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={`放大配图：${card.word}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/70 transition-opacity hover:opacity-90 focus-visible:outline-primary min-[375px]:w-24"
      >
        <img
          key={first}
          src={pictureSrc(first)}
          alt={`${card.word} 助记图缩略图`}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(first)}
          className="pointer-events-none size-full object-contain"
        />
      </button>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              trigger.current?.focus({ preventScroll: true });
            }}
            className="max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-xl min-w-0 grid-cols-[minmax(0,1fr)] gap-2 overflow-auto rounded-3xl p-4 [&>button]:-m-3 [&>button]:p-3"
          >
            <DialogTitle lang="ja" className="font-jp break-words pr-10 text-2xl">
              {card.word}
            </DialogTitle>
            <DialogDescription className="break-words text-base text-foreground">
              {studyContent(card).meaning}
            </DialogDescription>
            <MemoryPicture word={card.word} picture={picture} variant="answer" />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
