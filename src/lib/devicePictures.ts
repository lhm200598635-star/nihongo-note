import { useMemo, useSyncExternalStore } from "react";
import { splitPicture, type Picture } from "./cards";

// Optional device-only import. Never merge this index into an exported or synced card.
export function parsePictures(raw: string): Map<string, Picture> {
  const pack = JSON.parse(raw);
  if (pack?.format !== "jpnote-pictures-v1" || !Array.isArray(pack.entries)) {
    throw new Error("请选择片假名配图包");
  }
  const result = new Map<string, Picture>();
  for (const entry of pack.entries) {
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error("配图包格式错误");
    const [word, note] = entry;
    if (typeof word !== "string" || word.length > 200 || typeof note !== "string") {
      throw new Error("配图包格式错误");
    }
    const { text, picture } = splitPicture(note);
    if (!picture || text || !/[ァ-ヺ]/u.test(word.normalize("NFKC"))) throw new Error("图卡无效");
    result.set(word, picture);
  }
  if (!result.size) throw new Error("配图包为空");
  return result;
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("jpnote:picture-pack", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("jpnote:picture-pack", notify);
  };
}

export function useDevicePictures(scope: string) {
  const key = `jpnote.pictures.v1.${scope}`;
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const pictures = useMemo(() => {
    try {
      if (value) return parsePictures(value);
    } catch {
      // A damaged device pack should never prevent access to cloud cards.
    }
    return new Map<string, Picture>();
  }, [value]);

  function loadPack(raw: string) {
    const pack = parsePictures(raw);
    window.localStorage.setItem(key, raw);
    window.dispatchEvent(new Event("jpnote:picture-pack"));
    return pack.size;
  }
  return { pictures, loadPack };
}
