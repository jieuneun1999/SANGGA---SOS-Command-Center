"use client";

import { WorkspaceLink as Link } from "./workspace-motion";
import { usePathname } from "next/navigation";

import { WORKSPACE_REGISTRY } from "@/lib/workspace-registry";

import styles from "./command-shell.module.css";

export function WorkspaceRail() {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      className={`${styles.workspaceRail} ${styles.workspaceRailLive}`}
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
                aria-label={workspace.name}
                title={`${workspace.name}: ${workspace.subtitle}`}
              >
                <span className={styles.workspaceRailIcon} aria-hidden="true">
                  <Icon size={20} weight={active ? "fill" : "regular"} />
                </span>
                <span className={styles.workspaceRailCopy}>
                  <strong>{workspace.name}</strong>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
