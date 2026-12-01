import { createFileRoute } from "@tanstack/react-router";
import SettingsModule from "@/modules/settings";
import {
  SETTINGS_SECTION_IDS,
  type SettingsSectionId,
} from "@/constants/settings";

type SettingsSearch = { section?: SettingsSectionId };

const isSectionId = (value: unknown): value is SettingsSectionId =>
  SETTINGS_SECTION_IDS.includes(value as SettingsSectionId);

export const Route = createFileRoute("/(authenticated)/settings/")({
  component: RouteComponent,
  validateSearch: (search: Record<string, unknown>): SettingsSearch =>
    isSectionId(search.section) ? { section: search.section } : {},
});

function RouteComponent() {
  const { section } = Route.useSearch();
  return <SettingsModule key={section} section={section} />;
}
