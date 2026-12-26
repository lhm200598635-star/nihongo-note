import { useEffect, useState } from "react";
import { nextTokyoDayStart } from "./history";

export function useReviewDay() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    const sync = () => {
      window.clearTimeout(timer);
      const current = new Date();
      setNow(current);
      const tomorrow = nextTokyoDayStart(current);
      timer = window.setTimeout(sync, tomorrow.getTime() - current.getTime());
    };
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return now;
}
