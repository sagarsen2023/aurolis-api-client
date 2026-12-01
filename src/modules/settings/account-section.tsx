import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ExternalLink,
  LogIn,
  LogOut,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { FaGithub } from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import {
  GITHUB_AUTHORIZED_APPS_URL,
  githubInstallationSettingsUrl,
} from "@/constants/settings";
import { usePromise } from "@/hooks/usePromise";
import { authService } from "@/services/auth.service";
import { githubService } from "@/services/github.service";
import type { GithubUser } from "@/types/auth/auth-response.type";
import type { GithubInstallation } from "@/types/github/github-response.type";
import { SettingRow, SettingsGroup, SettingsSection } from "./section";

const openExternal = (url: string) => window.open(url, "_blank", "noopener");

function Avatar({ src, label }: Readonly<{ src: string; label: string }>) {
  return src ? (
    <img src={src} alt="" className="size-9 shrink-0 rounded-full" />
  ) : (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-icon text-sm font-medium text-vio"
    >
      {label.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ProfileRow({ user }: Readonly<{ user: GithubUser }>) {
  const navigate = useNavigate();

  const signOut = async () => {
    await authService.logout();
    await navigate({ to: "/sign-in", replace: true });
  };

  return (
    <div className="flex items-center justify-between gap-6 border-b border-line px-5 py-4 last:border-b-0">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar src={user.avatarUrl} label={user.login} />
        <div className="min-w-0">
          <p className="truncate text-[15px] text-foreground">
            {user.name?.trim() || user.login}
          </p>
          <p className="truncate text-[13px] text-mute">
            @{user.login} · Signed in with GitHub
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            openExternal(`https://github.com/${encodeURIComponent(user.login)}`)
          }
        >
          <FaGithub />
          Profile
        </Button>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut strokeWidth={1.8} />
          Sign out
        </Button>
      </div>
    </div>
  );
}

function InstallationRow({
  installation,
}: Readonly<{ installation: GithubInstallation }>) {
  const organization = installation.accountType === "Organization";
  const Kind = organization ? Building2 : UserRound;
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line px-5 py-3.5 last:border-b-0">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar src={installation.avatarUrl} label={installation.account} />
        <div className="min-w-0">
          <p className="truncate text-[15px] text-foreground">
            {installation.account}
          </p>
          <p className="flex items-center gap-1.5 text-[13px] text-mute">
            <Kind className="size-3.5" strokeWidth={1.8} aria-hidden />
            {organization ? "Organization" : "Personal account"} ·{" "}
            {installation.repositorySelection === "all"
              ? "All repositories"
              : "Selected repositories"}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Configure the installation on ${installation.account}`}
        onClick={() =>
          openExternal(
            githubInstallationSettingsUrl(
              installation.id,
              installation.account,
              installation.accountType,
            ),
          )
        }
      >
        <Settings2 strokeWidth={1.8} />
        Configure
      </Button>
    </div>
  );
}

function InstallationsGroup() {
  const [installations, setInstallations] = useState<
    GithubInstallation[] | null
  >(null);

  const { loading, runPromise: loadInstallations } = usePromise({
    promise: () => githubService.getInstallations(),
    onSuccess: setInstallations,
  });

  const refresh = useCallback(
    () => void loadInstallations(),
    [loadInstallations],
  );

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-medium text-foreground">
            Aurolis GitHub App
          </h3>
          <p className="text-[13px] text-mute">
            Where Aurolis is installed, and which repositories it can clone,
            push to and create.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={loading}
          onClick={refresh}
          aria-label="Refresh installations"
        >
          <RefreshCw
            strokeWidth={1.8}
            className={loading ? "animate-spin" : undefined}
          />
          Refresh
        </Button>
      </div>
      <SettingsGroup>
        {installations?.map((installation) => (
          <InstallationRow key={installation.id} installation={installation} />
        ))}
        {installations && installations.length === 0 ? (
          <div className="border-b border-line px-5 py-4 text-[13px] text-mute">
            Aurolis isn't installed on any account yet. Install it to clone,
            push to and create repositories.
          </div>
        ) : null}
        <SettingRow
          title="Install on another account"
          description="Add Aurolis to your account or an organization. If you're not an owner of the organization, GitHub sends an installation request to its owners."
        >
          <Button
            size="sm"
            onClick={() => void githubService.openInstallPage()}
          >
            <FaGithub />
            Install or request
          </Button>
        </SettingRow>
        <SettingRow
          title="Authorized apps"
          description="Review or revoke Aurolis's access to your GitHub account."
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => openExternal(GITHUB_AUTHORIZED_APPS_URL)}
          >
            <ShieldCheck strokeWidth={1.8} />
            Open on GitHub
            <ExternalLink strokeWidth={1.8} />
          </Button>
        </SettingRow>
      </SettingsGroup>
    </div>
  );
}

export function AccountSection() {
  const navigate = useNavigate();
  const [user, setUser] = useState<GithubUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    void authService.getStatus().then((status) => {
      if (!active) return;
      setUser(status.signedIn ? status.user : null);
      setChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const signIn = async () => {
    authService.leaveLocalMode();
    await navigate({ to: "/sign-in" });
  };

  return (
    <SettingsSection
      id="account"
      title="Account"
      description="The GitHub account you're signed in with, and where the Aurolis GitHub App is installed."
    >
      {!checked ? null : user ? (
        <>
          <SettingsGroup>
            <ProfileRow user={user} />
          </SettingsGroup>
          <InstallationsGroup />
        </>
      ) : (
        <SettingsGroup>
          <SettingRow
            title="Sign in with GitHub"
            description="You're using Aurolis on this device only. Sign in to clone, publish and sync workspaces with GitHub."
          >
            <Button variant="outline" size="sm" onClick={() => void signIn()}>
              <LogIn strokeWidth={1.8} />
              Sign in
            </Button>
          </SettingRow>
        </SettingsGroup>
      )}
    </SettingsSection>
  );
}
