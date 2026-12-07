import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./auth";
import { cloudRepo, localRepo, type Repo } from "./store";
import type { Card, CardInput, ImportedCard } from "./cards";
import { review } from "./srs";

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

export function useCardActions() {
  const { repo, key } = useRepo();
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: key });
  const onError = (e: Error) => toast.error(e.message || "操作失败");
  const add = useMutation({ mutationFn: (i: CardInput) => repo.add(i), onSuccess: done, onError });
  const update = useMutation({ mutationFn: (a: { id: string; patch: Partial<Card> }) => repo.update(a.id, a.patch), onSuccess: done, onError });
  const remove = useMutation({ mutationFn: (id: string) => repo.remove(id), onSuccess: done, onError });
  const bulkAdd = useMutation({ mutationFn: (items: ImportedCard[]) => repo.bulkAdd(items), onSuccess: done, onError });
  const grade = useMutation({
    mutationFn: async (a: { card: Card; result: "good" | "again" }) => {
      const n = review(a.card, a.result);
      const patch = {
        stage: n.stage, due_at: n.due_at, correct_count: n.correct_count, wrong_count: n.wrong_count,
        last_result: n.last_result, last_reviewed_at: n.last_reviewed_at,
      };
      await repo.update(a.card.id, patch);
      return { id: a.card.id, patch };
    },
    onSuccess: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<Card[]>(key, (cards) =>
        cards?.map((card) => card.id === id ? { ...card, ...patch } : card),
      );
      void done();
    },
    onError,
  });
  return { add, update, remove, bulkAdd, grade };
}
