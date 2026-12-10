import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlarmClock, X } from "lucide-react";
import { isTaskDueSoon, toISODate, type Workspace } from "@andamo/shared";
import { dueSoonDismissedStorage } from "@/lib/storage";
import { tasksApi } from "../api";
import { taskKeys } from "../hooks";

/** Aviso das minhas tarefas que vencem em breve. Dispensado, só volta no dia seguinte. */
export function DueSoonBanner({ workspace }: { workspace: Pick<Workspace, "id"> }) {
  // Mesma consulta de "Minhas tarefas": compartilha o cache e atualiza em tempo real.
  const query = { assigneeId: "me", includeSubtasks: "true" } as const;
  const { data } = useQuery({
    queryKey: taskKeys.list(workspace.id, query),
    queryFn: () => tasksApi.list(workspace.id, query),
  });
  const today = toISODate();
  const dismissKey = `${workspace.id}:${today}`;
  const [dismissed, setDismissed] = useState(() => dueSoonDismissedStorage.get());

  const count = (data ?? []).filter((t) => isTaskDueSoon(t, today)).length;
  if (!count || dismissed === dismissKey) return null;

  return (
    <div role="status" className="flex items-center gap-3 border-b bg-warning/10 px-4 py-2 text-sm sm:px-6 print:hidden">
      <AlarmClock className="h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong className="font-semibold">
          {count === 1 ? "1 tarefa sua vence" : `${count} tarefas suas vencem`} até depois de amanhã.
        </strong>{" "}
        <Link to={`/app/w/${workspace.id}/minhas-tarefas`} className="underline underline-offset-2 hover:text-primary">
          Ver tarefas
        </Link>
      </p>
      <button
        onClick={() => {
          dueSoonDismissedStorage.set(dismissKey);
          setDismissed(dismissKey);
        }}
        className="rounded p-0.5 opacity-70 hover:opacity-100"
        aria-label="Dispensar aviso de prazos"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
