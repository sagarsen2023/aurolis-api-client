import { useState } from "react";
import { useAtom } from "jotai";
import { FolderInput, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { STORAGE_WARNING_MESSAGES } from "@/constants/workspace";
import { registryAtom } from "@/context/workspace-context";
import { useWorkspaceActions } from "@/hooks/use-workspaces";
import { usePromise } from "@/hooks/usePromise";
import { workspaceService } from "@/services/workspace.service";
import type { StorageMovePlan } from "@/types/workspace/workspace-store.type";
import { SettingRow } from "./section";

const plural = (count: number) =>
  `${count} ${count === 1 ? "workspace" : "workspaces"}`;

export function MoveWorkspacesRow() {
  const [registry, setRegistry] = useAtom(registryAtom);
  const { openActiveOrFirst } = useWorkspaceActions();
  const [plan, setPlan] = useState<StorageMovePlan | null>(null);

  const { loading: choosing, runPromise: chooseFolder } = usePromise({
    promise: () => workspaceService.chooseStorageMove(),
    onSuccess: (picked) => {
      if (!picked) return;
      if (picked.check.error) {
        toast.error(picked.check.error);
        return;
      }
      if (picked.sameFolder) {
        toast.info("Your workspaces are already in this folder.");
        return;
      }
      setPlan(picked);
    },
  });

  const { loading: moving, runPromise: move } = usePromise({
    promise: () => workspaceService.moveStorage(),
    onSuccessAsync: async (result) => {
      setPlan(null);
      setRegistry(result.view);
      toast.success(
        result.moved > 0
          ? `Moved ${plural(result.moved)} to ${result.view.storageFolderDisplay}`
          : `New workspaces will be saved in ${result.view.storageFolderDisplay}`,
      );
      if (result.leftBehind.length > 0) {
        toast.warning(
          `Couldn't delete the old copy in ${result.leftBehind.join(", ")}. Delete it yourself once nothing is using it.`,
        );
      }
      await openActiveOrFirst();
    },
    onErrorAsync: async () => {
      setPlan(null);
      await openActiveOrFirst();
    },
  });

  const folder =
    registry?.storageFolderDisplay ??
    registry?.defaultStorageFolder.displayPath ??
    "";

  if (!plan) {
    return (
      <SettingRow
        title="Workspaces folder"
        description={`Your workspaces are saved in ${folder}. Move them, and every new one, to another folder.`}
      >
        <Button
          variant="outline"
          size="sm"
          disabled={choosing}
          onClick={() => void chooseFolder()}
        >
          <FolderInput strokeWidth={1.8} />
          Move…
        </Button>
      </SettingRow>
    );
  }

  return (
    <div className="border-b border-line px-5 py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <p className="text-[15px] text-foreground">Move workspaces</p>
          <p className="mt-0.5 text-[13px] leading-snug text-mute">
            {plan.workspaces > 0
              ? `Move ${plural(plan.workspaces)} to `
              : "Save new workspaces in "}
            <span className="font-mono text-foreground">
              {plan.check.displayPath}
            </span>
            {plan.workspaces > 0
              ? ". New workspaces will be saved there too. Folders you opened from elsewhere stay where they are."
              : "."}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={moving}
            onClick={() => setPlan(null)}
          >
            Cancel
          </Button>
          <Button size="sm" disabled={moving} onClick={() => void move()}>
            <FolderInput strokeWidth={1.8} />
            {moving
              ? "Moving…"
              : plan.workspaces > 0
                ? `Move ${plural(plan.workspaces)}`
                : "Use this folder"}
          </Button>
        </div>
      </div>
      {plan.check.warnings.map((warning) => (
        <p
          key={warning}
          className="mt-3 flex items-start gap-2 rounded-lg bg-warn/15 px-3 py-2 text-[13px] text-foreground"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-warning"
            aria-hidden
          />
          {STORAGE_WARNING_MESSAGES[warning]}
        </p>
      ))}
    </div>
  );
}
