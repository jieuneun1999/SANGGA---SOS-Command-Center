"use client";

import { FileText } from "@phosphor-icons/react/dist/csr/FileText";
import { Package } from "@phosphor-icons/react/dist/csr/Package";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { ShieldWarning } from "@phosphor-icons/react/dist/csr/ShieldWarning";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

import { OperationsClientError } from "../lib/operations-client";

import { AdminAuditPanel } from "./admin-audit-panel";
import { AdminResourcesPanel } from "./admin-resources-panel";
import { AdminStaffPanel } from "./admin-staff-panel";
import { useOperations } from "./operations-provider";
import { WorkspaceLink } from "./workspace-motion";
import styles from "./admin-workspace.module.css";

type AdminTab = "staff" | "resources" | "audit";

const ADMIN_TABS: ReadonlyArray<{
  key: AdminTab;
  label: string;
  icon: typeof UsersThree;
}> = [
  { key: "staff", label: "Staff Accounts", icon: UsersThree },
  { key: "resources", label: "Resource Master Data", icon: Package },
  { key: "audit", label: "Administrative Audit", icon: FileText },
];

export function AdminWorkspace() {
  const {
    client,
    operatorSession,
    operationalSnapshot,
    loadOperational,
    reconcileSession,
    openLogin,
    signOut,
  } = useOperations();
  const [activeTab, setActiveTab] = useState<AdminTab>("staff");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (operatorSession) {
      void reconcileSession();
    }
  }, [operatorSession, reconcileSession]);

  const handleAuthError = useCallback(
    (error: unknown) => {
      if (error instanceof OperationsClientError) {
        if (error.status === 401) {
          signOut();
          openLogin();
          return;
        }
        if (error.status === 403) {
          void reconcileSession();
        }
      }
    },
    [openLogin, reconcileSession, signOut],
  );

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % ADMIN_TABS.length
        : event.key === "ArrowLeft"
          ? (index + ADMIN_TABS.length - 1) % ADMIN_TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? ADMIN_TABS.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    setActiveTab(ADMIN_TABS[next].key);
    tabRefs.current[next]?.focus();
  }

  if (!operatorSession) {
    return (
      <section className={styles.page} aria-labelledby="admin-gate-title">
        <div className={`${styles.panel} ${styles.gatePanel}`}>
          <ShieldWarning size={30} aria-hidden="true" />
          <h1 id="admin-gate-title">Administrator access required</h1>
          <p>Sign in with an Administrator account to manage staff, master data, stock, and audit logs.</p>
          <button type="button" className={styles.buttonPrimary} onClick={openLogin}>
            Sign in
          </button>
        </div>
      </section>
    );
  }

  if (operatorSession.user.role !== "ADMIN") {
    return (
      <section className={styles.page} aria-labelledby="admin-forbidden-title">
        <div className={`${styles.panel} ${styles.gatePanel}`} role="alert">
          <ShieldWarning size={32} aria-hidden="true" />
          <h1 id="admin-forbidden-title">403 · Administrator access required</h1>
          <p>
            You are signed in as a <strong>Dispatcher</strong> (@{operatorSession.user.username}).
            Staff accounts, resource catalog definitions, inventory adjustments, and administrative audit logs are restricted to Administrators.
          </p>
          <WorkspaceLink href="/" className={styles.buttonPrimary}>
            Return to Live Operations
          </WorkspaceLink>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="admin-title">
      <header className={styles.header}>
        <div className={styles.headerIdentity}>
          <span className={styles.headerIcon}>
            <ShieldCheck size={26} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h1 id="admin-title">Administration</h1>
            <p>
              Staff account governance, teams &amp; vehicles master data, stock adjustments, and administrative audit records.
            </p>
          </div>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Administration views">
          {ADMIN_TABS.map((tab, index) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`admin-tab-${tab.key}`}
                aria-selected={selected}
                aria-controls={`admin-panel-${tab.key}`}
                tabIndex={selected ? 0 : -1}
                className={styles.tabButton}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(event) => moveTab(event, index)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div
        key={activeTab}
        className="rc-view-enter"
        id={`admin-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${activeTab}`}
        style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}
      >
        {activeTab === "staff" ? (
          <AdminStaffPanel
            client={client}
            currentUserId={operatorSession.user.userId}
            onSelfUpdated={async () => {
              await reconcileSession();
            }}
            onAuthError={handleAuthError}
          />
        ) : activeTab === "resources" ? (
          <AdminResourcesPanel
            client={client}
            snapshot={operationalSnapshot}
            onReloadOperational={loadOperational}
            onAuthError={handleAuthError}
          />
        ) : (
          <AdminAuditPanel client={client} onAuthError={handleAuthError} />
        )}
      </div>
    </section>
  );
}
