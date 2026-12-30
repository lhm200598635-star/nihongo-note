import { useMemo, useState } from "react";
import { attendance } from "@/lib/insights";
import type { Card, ReviewEvent } from "@/lib/cards";
import { ChevronLeft, ChevronRight, Sprout, Check } from "lucide-react";

const day = 86400000;
const messages = [
  "今天也给日语留了一点时间。",
  "又见面啦，今天的努力已记下。",
  "答错也没关系，多见一次就多熟悉一点。",
  "積み重ね · 一点点积累，也在向前。",
];
export function CheckIn({
  cards,
  events,
  now,
  calendar = false,
  loading,
  error,
}: {
  cards: readonly Card[];
  events: readonly ReviewEvent[];
  now: Date;
  calendar?: boolean;
  loading?: boolean;
  error?: boolean;
}) {
  const { days, checked, streak, longest, today } = useMemo(
    () => attendance(cards, events, now),
    [cards, events, now],
  );
  const [offset, setOffset] = useState(0);
  const d = new Date(today + 9 * 3600000);
  const month = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1));
  const year = month.getUTCFullYear(),
    m = month.getUTCMonth();
  const first = +month - 9 * 3600000;
  const dates = Array.from(
    { length: new Date(Date.UTC(year, m + 1, 0)).getUTCDate() },
    (_, i) => first + i * day,
  );
  const count = dates.filter((date) => days.has(date)).length;
  const note = !checked
    ? streak
      ? "今天再练一个词，就能延续昨天的坚持。"
      : "今天从一个词开始，答错也算打卡。"
    : [3, 7, 14, 30, 60, 100, 365].includes(streak)
      ? "连续坚持了 " + streak + " 天，了不起！"
      : messages[days.size % messages.length];
  return (
    <section aria-label="每日打卡" className="paper mb-4 rounded-3xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 font-semibold text-primary">
          {checked ? <Check size={18} aria-hidden /> : <Sprout size={18} aria-hidden />}
          {checked ? "今日已打卡" : "每日打卡"}
        </h2>
        <span className="text-sm tabular-nums">
          {loading ? (
            "正在同步记录…"
          ) : (
            <>
              连续 <b>{streak}</b> 天 · 累计 <b>{days.size}</b> 天
            </>
          )}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {error ? "历史同步失败，仅显示当前可用记录。" : note}
      </p>
      {calendar && (
        <>
          <div className="mt-3 flex items-center justify-between border-t pt-2">
            <button
              type="button"
              className="grid size-11 place-items-center"
              aria-label="上个月"
              onClick={() => setOffset((n) => n - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="font-medium">
              {year} 年 {m + 1} 月 · 打卡 {count} 天
            </span>
            <button
              type="button"
              className="grid size-11 place-items-center disabled:opacity-30"
              disabled={!offset}
              aria-label="下个月"
              onClick={() => setOffset((n) => n + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
            {Array.from("一二三四五六日").map((x) => (
              <span key={x} className="text-xs text-muted-foreground">
                {x}
              </span>
            ))}
            {dates.map((date, i) => (
              <span
                key={date}
                style={i === 0 ? { gridColumnStart: ((month.getUTCDay() + 6) % 7) + 1 } : undefined}
                aria-current={date === today ? "date" : undefined}
                aria-label={i + 1 + "日" + (days.has(date) ? "已打卡" : "")}
                className={
                  "grid h-9 place-items-center rounded-xl " +
                  (days.has(date)
                    ? "bg-primary font-semibold text-primary-foreground"
                    : date > today
                      ? "opacity-35"
                      : "bg-muted/50") +
                  (date === today ? " ring-2 ring-primary ring-offset-1" : "")
                }
              >
                {i + 1}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            最久连续 {longest} 天 ·
            实色表示已打卡。按日本时间统计现有复习记录，每天作答一次即可，重复练习只计一天。
          </p>
        </>
      )}
    </section>
  );
}
