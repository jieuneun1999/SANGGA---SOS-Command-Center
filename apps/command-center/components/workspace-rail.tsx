"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { WORKSPACE_REGISTRY } from "@/lib/workspace-registry";

import styles from "../app/page.module.css";

export function WorkspaceRail() {
  const pathname = usePathname() ?? "/";
  const collapsed = pathname === "/";

  return (
    <nav
      className={`${styles.workspaceRail} ${
        collapsed ? styles.workspaceRailLive : styles.workspaceRailExpanded
      }`}
      aria-label="Operator workspaces"
    >
      <ul className={styles.workspaceRailList}>
        {WORKSPACE_REGISTRY.map((workspace) => {
          const Icon = workspace.icon;
          const active = pathname === workspace.href;

          return (
            <li key={workspace.href}>
              <Link
                className={`${styles.workspaceRailLink} ${
                  active ? styles.workspaceRailLinkActive : ""
                }`}
                href={workspace.href}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? workspace.name : undefined}
                title={collapsed ? `${workspace.name}: ${workspace.subtitle}` : undefined}
              >
                <span className={styles.workspaceRailIcon} aria-hidden="true">
                  <Icon size={19} weight={active ? "fill" : "regular"} />
                </span>
                <span className={styles.workspaceRailCopy}>
                  <strong>{workspace.name}</strong>
                  <small>{workspace.subtitle}</small>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
