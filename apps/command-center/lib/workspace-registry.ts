import {
  Archive,
  Buildings,
  ChartLineUp,
  ClipboardText,
  FirstAid,
  MapTrifold,
  Truck,
  type Icon,
} from "@phosphor-icons/react";

export type WorkspacePath =
  | "/"
  | "/overview"
  | "/incidents"
  | "/dispatches"
  | "/resources"
  | "/facilities"
  | "/history";

export type WorkspaceDefinition = {
  href: WorkspacePath;
  name: string;
  subtitle: string;
  icon: Icon;
};

export const WORKSPACE_REGISTRY: readonly WorkspaceDefinition[] = [
  {
    href: "/",
    name: "Live Operations",
    subtitle: "Active response",
    icon: MapTrifold,
  },
  {
    href: "/overview",
    name: "Overview",
    subtitle: "Situation summary",
    icon: ChartLineUp,
  },
  {
    href: "/incidents",
    name: "Incidents",
    subtitle: "Incident register",
    icon: FirstAid,
  },
  {
    href: "/dispatches",
    name: "Dispatches",
    subtitle: "Response assignments",
    icon: Truck,
  },
  {
    href: "/resources",
    name: "Resources",
    subtitle: "People and stock",
    icon: ClipboardText,
  },
  {
    href: "/facilities",
    name: "Facilities",
    subtitle: "Service locations",
    icon: Buildings,
  },
  {
    href: "/history",
    name: "History",
    subtitle: "Recorded activity",
    icon: Archive,
  },
] as const;

export function getWorkspaceByPath(
  pathname: string,
): WorkspaceDefinition | undefined {
  return WORKSPACE_REGISTRY.find((workspace) => workspace.href === pathname);
}
