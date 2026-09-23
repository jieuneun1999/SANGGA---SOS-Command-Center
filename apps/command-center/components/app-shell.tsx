"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { OperatorLoginDialog } from "./operator-login-dialog";
import { TopStatusBar } from "./top-status-bar";
import { WorkspaceRail } from "./workspace-rail";
import styles from "../app/page.module.css";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isLiveOperations = pathname === "/";

  return (
    <div
      className={`${styles.appShell} ${
        isLiveOperations ? styles.appShellLive : styles.appShellWorkspace
      }`}
    >
      <TopStatusBar />
      <WorkspaceRail />
      <main className={styles.appShellMain}>{children}</main>
      <OperatorLoginDialog />
    </div>
  );
}
