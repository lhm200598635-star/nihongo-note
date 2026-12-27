import { useState } from "react";
import { ImageOff } from "lucide-react";
import { PICTURE_COUNT, type Picture } from "@/lib/cards";
import { pictureScenes, pictureSrc } from "@/lib/pictureScenes";

type Variant = "hint" | "answer" | "gallery" | "large";

function Scene({ id, alt, lazy }: { id: number; alt: string; lazy: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`relative block w-full overflow-hidden bg-muted ${id >= 2048 ? "aspect-square max-h-[min(52dvh,28rem)] mx-auto" : id >= PICTURE_COUNT ? "aspect-[2/1]" : "aspect-[3/2]"}`}
    >
      {failed ? (
        <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <ImageOff aria-hidden="true" className="size-5" />
        </span>
      ) : (
        <img
          alt={alt}
          aria-hidden="true"
          draggable={false}
          loading={lazy ? "lazy" : "eager"}
          decoding="async"
          src={pictureSrc(id)}
          onError={() => setFailed(true)}
          className="pointer-events-none block size-full object-contain select-none"
        />
      )}
    </span>
  );
}

// Keep a complete frame even in the narrow two-column quiz. The first scene
// stays prominent and the remaining cues follow it in their original order.
function panels(count: number, compact: boolean) {
  if (count === 1) return "grid-cols-1";
  if (count === 2) return compact ? "grid-cols-1" : "grid-cols-2";
  return compact
    ? "grid-cols-2 [&>span:first-child]:col-span-2"
    : "grid-cols-[2fr_1fr] [&>span:first-child]:row-span-2";
}

export function MemoryPicture({
  word,
  picture,
  variant,
  concealed = false,
}: {
  word: string;
  picture: Picture;
  variant: Variant;
  concealed?: boolean;
}) {
  const ids = pictureScenes(word, picture);
  const description = concealed ? "猜词用的场景助记图" : `${word} 助记图`;
  const gallery = variant === "gallery" || variant === "large";
  return (
    <span className="mx-auto block w-full min-w-0 text-center">
      <span
        role="img"
        aria-label={description}
        className={`grid w-full items-center gap-0.5 overflow-hidden rounded-xl bg-card ${panels(ids.length, variant === "gallery")}`}
      >
        {ids.map((id, index) => (
          <Scene
            key={`${id}-${index}`}
            id={id}
            alt={ids.length > 1 ? `${description}（第 ${index + 1} 幅）` : description}
            lazy={gallery}
          />
        ))}
      </span>
      {variant === "answer" && picture[0] && (
        <span className="mt-1.5 block break-words text-sm leading-snug text-primary">
          {picture[0]}
        </span>
      )}
    </span>
  );
}
