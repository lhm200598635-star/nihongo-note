import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { Picture } from "@/lib/cards";

const colors = [
  "from-amber-50 to-orange-100",
  "from-teal-50 to-emerald-100",
  "from-sky-50 to-blue-100",
  "from-rose-50 to-orange-100",
  "from-violet-50 to-purple-100",
];

function Tile({ id }: { id: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <ImageOff className="size-6 text-muted-foreground" />;
  return (
    <span className="relative block aspect-square h-full overflow-hidden">
      <img
        alt=""
        draggable={false}
        src={`/mnemonic-v1-${Math.floor(id / 100)}.webp`}
        onError={() => setFailed(true)}
        className="pointer-events-none absolute max-w-none select-none"
        style={{
          width: "1000%",
          height: "1000%",
          left: `-${(id % 10) * 100}%`,
          top: `-${(Math.floor(id / 10) % 10) * 100}%`,
        }}
      />
    </span>
  );
}

type Variant = "hint" | "answer" | "gallery";

export function MemoryPicture({
  picture: [caption, ...tiles],
  variant,
}: {
  picture: Picture;
  variant: Variant;
}) {
  const size = variant === "gallery" ? "h-24 sm:h-28" : variant === "answer" ? "h-24" : "h-32";
  const color = colors[(tiles[0] ?? 0) % colors.length];
  return (
    <span className="block w-full min-w-0 text-center">
      <span
        role="img"
        aria-label={variant === "answer" ? "联想图" : "图片提示"}
        className={`relative isolate flex w-full items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br ${color} ${size}`}
      >
        <span className="absolute top-[-24%] left-[-6%] -z-10 aspect-square h-[79%] rounded-full bg-white/35" />
        <span className="absolute right-[-5%] bottom-[-44%] -z-10 aspect-square h-[93%] rounded-full bg-white/35" />
        {tiles.map((tile, i) => (
          <span
            key={`${i}-${tile}`}
            aria-hidden="true"
            className="flex aspect-square max-h-[86%] items-center justify-center drop-shadow-sm"
            style={{
              width: `${94 / tiles.length}%`,
              maxWidth:
                variant === "hint" ? "6.75rem" : variant === "answer" ? "5.1rem" : "4.75rem",
            }}
          >
            <Tile key={tile} id={tile} />
          </span>
        ))}
      </span>
      {variant === "answer" && (
        <span className="mt-1.5 block text-sm leading-snug text-primary">{caption}</span>
      )}
    </span>
  );
}
