import { useEffect, useState } from "react";
import {
  englishFor,
  loadExtendedDictionary,
  needsEnglishData,
  type EnglishDictionary,
} from "./english";
import type { Lexeme } from "./lexeme";

export function useExtendedDictionary(needed: boolean) {
  const [dictionary, setDictionary] = useState<EnglishDictionary>();
  useEffect(() => {
    if (!needed || dictionary) return;
    let active = true;
    void loadExtendedDictionary().then((loaded) => {
      if (active && loaded) setDictionary(loaded);
    });
    return () => {
      active = false;
    };
  }, [needed, dictionary]);
  return dictionary;
}

export function useEnglish(card: Lexeme, shown = true) {
  const extra = useExtendedDictionary(shown && needsEnglishData(card));
  return shown ? englishFor(card, extra) : undefined;
}
