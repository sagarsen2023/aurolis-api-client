import { useEffect } from "react";
import { useAtomValue } from "jotai";
import { toast } from "sonner";
import { AUTO_PULL_INTERVAL_MS } from "@/constants/workspace";
import { activeWorkspaceAtom } from "@/context/workspace-context";
import { useWorkspaceActions } from "@/hooks/use-workspaces";
import { sourceControlService } from "@/services/source-control.service";

export function useAutoPull() {
  const workspace = useAtomValue(activeWorkspaceAtom);
  const { openWorkspace } = useWorkspaceActions();
  const id = workspace?.entry.id;
  const name = workspace?.entry.name;
  const hasRemote = Boolean(workspace?.git.remoteUrl);

  useEffect(() => {
    if (!id || !hasRemote) return;
    let running = false;

    const pull = async () => {
      if (running) return;
      running = true;
      const result = await sourceControlService.pull(id).catch(() => null);
      if (result?.status === "pulled") {
        toast.success(`Pulled the latest changes into ${name}`, {
          description: `${result.commits} new ${result.commits === 1 ? "commit" : "commits"} from ${result.branch}.`,
        });
        await openWorkspace(id, { quiet: true });
      }
      running = false;
    };

    const timer = window.setInterval(() => void pull(), AUTO_PULL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [id, name, hasRemote, openWorkspace]);
}
