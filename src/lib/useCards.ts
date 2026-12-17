import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./auth";
import { cloudRepo, localRepo, type Repo } from "./store";
import type { Card, CardInput, ImportedCard, ReviewEvent } from "./cards";

export function useRepo(): { repo: Repo; mode: "cloud" | "local"; key: readonly [string, string]; ready: boolean } {
  const { session, ready } = useAuth();
  const uid = session?.user.id;
  return uid
    ? { repo: cloudRepo(uid), mode: "cloud", key: ["cards", uid], ready }
    : { repo: localRepo, mode: "local", key: ["cards", "local"], ready };
}

export function useCards() {
  const { repo, key, ready, mode } = useRepo();
  const q = useQuery({ queryKey: key, queryFn: () => repo.list(), enabled: ready });
  return { ...q, cards: q.data ?? [], mode, scope: key[1], loading: !ready || q.isPending };
}

export function useReviewHistory() {
  const { repo, key, ready } = useRepo();
  const historyKey = ["review-history", key[1]] as const;
  const q = useQuery({ queryKey: historyKey, queryFn: () => repo.listReviewEvents(), enabled: ready });
  return { ...q, events: q.data ?? [], loading: !ready || q.isPending };
}

export function useCardActions() {
  const { repo, key } = useRepo();
  const historyKey = ["review-history", key[1]] as const;
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: key });
  const refreshReviews = () => Promise.all([done(), qc.invalidateQueries({ queryKey: historyKey })]);
  const onError = (e: Error) => toast.error(e.message || "操作失败");
  const add = useMutation({ mutationFn: (i: CardInput) => repo.add(i), onSuccess: done, onError });
  const update = useMutation({ mutationFn: (a: { id: string; patch: Partial<Card> }) => repo.update(a.id, a.patch), onSuccess: done, onError });
  const remove = useMutation({ mutationFn: (id: string) => repo.remove(id), onSuccess: done, onError });
  const bulkAdd = useMutation({ mutationFn: (items: ImportedCard[]) => repo.bulkAdd(items), onSuccess: done, onError });
  const grade = useMutation({
    mutationFn: ({ card, result }: { card: Card; result: "good" | "again" }) => repo.saveReview(card, result),
    onSuccess: async (saved, { card: previous }) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: key }),
        qc.cancelQueries({ queryKey: historyKey }),
      ]);
      qc.setQueryData<Card[]>(key, (cards) =>
        cards?.map((card) => card.id === saved.id ? saved : card),
      );
      const { id, last_reviewed_at: reviewedAt, last_result: result } = previous;
      if (reviewedAt && result) {
        // Retain the earlier result while the saved card carries the latest answer.
        qc.setQueryData<ReviewEvent[]>(historyKey, (events) => {
          if (!events || events.some((event) => event.card_id === id && event.reviewed_at === reviewedAt)) return events;
          return [...events, { id: `${id}:${reviewedAt}`, card_id: id, reviewed_at: reviewedAt, result }];
        });
      }
      void qc.invalidateQueries({ queryKey: key, refetchType: "none" });
      void qc.invalidateQueries({ queryKey: historyKey, refetchType: "none" });
    },
    onError,
  });
  return { add, update, remove, bulkAdd, grade, refreshReviews };
}
