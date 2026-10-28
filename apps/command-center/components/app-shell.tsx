"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { OperatorLoginDialog } from "./operator-login-dialog";
import { TopStatusBar } from "./top-status-bar";
import { WorkspaceRail } from "./workspace-rail";
import { useOperations } from "./operations-provider";
import styles from "./command-shell.module.css";
import { WorkspaceMotion } from "./workspace-motion";
import { SessionIntroduction } from "./session-introduction";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isEdgeToEdge = pathname === "/" || pathname === "/overview" || pathname === "/incidents" || pathname === "/dispatches" || pathname === "/facilities";
  const { operatorSession, sessionReady, resumedSession } = useOperations();

  if (!sessionReady) {
    return <div className={styles.sessionRestore} role="status" aria-label="Restoring operator session" />;
  }
  if (!operatorSession) return <OperatorLoginDialog landing />;

  return (
    <div
      className={`${styles.appShell} ${styles.appShellLive} ${
        isEdgeToEdge ? "" : styles.appShellWorkspace
      }`}
    >
      <WorkspaceMotion className={styles.appShellMain} chrome={<><TopStatusBar /><WorkspaceRail /></>}>
        {children}
      </WorkspaceMotion>
      {resumedSession && <SessionIntroduction />}
      <OperatorLoginDialog />
    </div>
  );
}
