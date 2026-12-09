"use client";

import { LockKey } from "@phosphor-icons/react/dist/csr/LockKey";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { UserCheck } from "@phosphor-icons/react/dist/csr/UserCheck";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { OperationsClientError, type OperationsClient } from "../lib/operations-client";
import { humanizeCode } from "../lib/display-format";
import type {
  AdminStaffUser,
  StaffRoleCode,
  StaffStatusCode,
} from "../lib/operational-types";

import styles from "./admin-workspace.module.css";

function roleLabel(roleCode: string): string {
  return roleCode === "ADMIN" ? "Administrator" : "Dispatcher";
}

function formatDateTime(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminStaffPanel({
  client,
  currentUserId,
  onSelfUpdated,
  onAuthError,
}: {
  client: OperationsClient;
  currentUserId: number;
  onSelfUpdated: () => Promise<void>;
  onAuthError: (error: unknown) => void;
}) {
  const [staff, setStaff] = useState<AdminStaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [mode, setMode] = useState<"inspect" | "create">("inspect");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Create staff form state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRoleCode, setNewRoleCode] = useState<StaffRoleCode>("OPERATOR");
  const [newStatusCode, setNewStatusCode] = useState<StaffStatusCode>("ACTIVE");

  // Edit staff form state
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRoleCode, setEditRoleCode] = useState<StaffRoleCode>("OPERATOR");
  const [editStatusCode, setEditStatusCode] = useState<StaffStatusCode>("ACTIVE");

  // Reset password state
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState("");

  const selectedStaff = staff.find((item) => item.userId === selectedId) ?? null;

  const syncEditFields = useCallback((member: AdminStaffUser) => {
    setEditDisplayName(member.displayName ?? "");
    setEditEmail(member.email ?? "");
    setEditRoleCode(member.roleCode);
    setEditStatusCode(member.statusCode);
    setResetPassword("");
    setResetPasswordConfirm("");
  }, []);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await client.fetchAdminStaff({
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setStaff(list);
      setSelectedId((previous) => {
        if (previous !== null && list.some((item) => item.userId === previous)) {
          return previous;
        }
        return list[0]?.userId ?? null;
      });
    } catch (error) {
      onAuthError(error);
      setLoadError(
        error instanceof OperationsClientError
          ? error.message
          : "Staff directory could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [client, onAuthError, roleFilter, search, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (!cancelled) await loadStaff();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadStaff]);

  useEffect(() => {
    if (!selectedStaff) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) syncEditFields(selectedStaff);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedStaff, syncEditFields]);

  async function selectMember(userId: number) {
    setMode("inspect");
    setSelectedId(userId);
    setActionError(null);
    setActionMessage(null);
    try {
      const fresh = await client.fetchAdminStaffMember(userId);
      setStaff((previous) =>
        previous.map((item) => (item.userId === fresh.userId ? fresh : item)),
      );
      syncEditFields(fresh);
    } catch (error) {
      onAuthError(error);
    }
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    if (!newUsername.trim()) {
      setActionError("Username is required.");
      return;
    }
    if (newPassword.length < 8) {
      setActionError("Initial password must be at least 8 characters.");
      return;
    }

    const passwordToSubmit = newPassword;
    setNewPassword("");
    setActionBusy(true);
    try {
      const created = await client.createAdminStaff({
        username: newUsername.trim(),
        password: passwordToSubmit,
        roleCode: newRoleCode,
        displayName: newDisplayName.trim() || null,
        email: newEmail.trim() || null,
        statusCode: newStatusCode,
      });
      setNewUsername("");
      setNewDisplayName("");
      setNewEmail("");
      setNewRoleCode("OPERATOR");
      setNewStatusCode("ACTIVE");
      setMode("inspect");
      await loadStaff();
      setSelectedId(created.userId);
      setActionMessage(`Created ${roleLabel(created.roleCode)} account @${created.username}.`);
    } catch (error) {
      onAuthError(error);
      setActionError(
        error instanceof OperationsClientError
          ? error.message
          : "Could not register staff account.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleUpdateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStaff) return;
    setActionError(null);
    setActionMessage(null);
    setActionBusy(true);
    try {
      const result = await client.updateAdminStaff(selectedStaff.userId, {
        displayName: editDisplayName.trim() || null,
        email: editEmail.trim() || null,
        roleCode: editRoleCode,
        statusCode: editStatusCode,
      });
      setStaff((previous) =>
        previous.map((item) => (item.userId === result.staff.userId ? result.staff : item)),
      );
      syncEditFields(result.staff);
      if (result.staff.userId === currentUserId) {
        await onSelfUpdated();
      }
      setActionMessage(
        result.sessionRevoked
          ? `Updated @${result.staff.username}. Active session tokens were revoked.`
          : `Updated @${result.staff.username}.`,
      );
    } catch (error) {
      onAuthError(error);
      setActionError(
        error instanceof OperationsClientError
          ? error.message
          : "Could not update staff account.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResetPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStaff) return;
    setActionError(null);
    setActionMessage(null);
    if (resetPassword.length < 8) {
      setActionError("New password must be at least 8 characters.");
      return;
    }
    if (resetPassword !== resetPasswordConfirm) {
      setActionError("Password confirmation does not match.");
      return;
    }

    const passwordToSubmit = resetPassword;
    setResetPassword("");
    setResetPasswordConfirm("");
    setActionBusy(true);
    try {
      const result = await client.resetAdminStaffPassword(
        selectedStaff.userId,
        passwordToSubmit,
      );
      await loadStaff();
      setActionMessage(
        `Password reset for @${selectedStaff.username} at ${formatDateTime(result.resetAt)}. Existing sessions must sign in again.`,
      );
    } catch (error) {
      onAuthError(error);
      setActionError(
        error instanceof OperationsClientError
          ? error.message
          : "Could not reset staff password.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Staff directory">
        <form
          className={styles.toolbar}
          onSubmit={(event) => event.preventDefault()}
          aria-label="Filter staff accounts"
        >
          <label className={`${styles.field} ${styles.fieldGrow}`}>
            <span>Search staff</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Username, display name, or email…"
            />
          </label>
          <label className={styles.field}>
            <span>Role</span>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">All roles</option>
              <option value="ADMIN">Administrator</option>
              <option value="OPERATOR">Dispatcher</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
            </select>
          </label>
          <button
            type="button"
            className={styles.buttonPrimary}
            onClick={() => {
              setMode("create");
              setActionError(null);
              setActionMessage(null);
            }}
          >
            <Plus size={15} aria-hidden="true" />
            Register staff
          </button>
        </form>

        {loadError ? (
          <div className={styles.emptyState} role="alert">
            <WarningCircle size={28} aria-hidden="true" />
            <h3>Staff list unavailable</h3>
            <p>{loadError}</p>
            <button type="button" className={styles.buttonSecondary} onClick={() => void loadStaff()}>
              Retry
            </button>
          </div>
        ) : loading && staff.length === 0 ? (
          <div className={styles.emptyState} role="status">
            <p>Loading staff accounts…</p>
          </div>
        ) : staff.length === 0 ? (
          <div className={styles.emptyState} role="status">
            <UserCheck size={28} aria-hidden="true" />
            <h3>No staff accounts match filters</h3>
            <p>Clear filters or register a new Administrator or Dispatcher account.</p>
          </div>
        ) : (
          <div className={styles.tableScroll} tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Token Version</th>
                  <th scope="col">Last Sign-In</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => {
                  const selected = mode === "inspect" && member.userId === selectedId;
                  return (
                    <tr
                      key={member.userId}
                      data-selected={selected}
                      onClick={() => void selectMember(member.userId)}
                    >
                      <th scope="row">
                        <button
                          type="button"
                          className={styles.rowButton}
                          aria-pressed={selected}
                          onClick={() => void selectMember(member.userId)}
                        >
                          <span className={styles.rowPrimary}>
                            {member.displayName || member.username}
                          </span>
                          <span className={styles.rowSecondary}>
                            @{member.username}
                            {member.email ? ` · ${member.email}` : ""}
                          </span>
                        </button>
                      </th>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            member.roleCode === "ADMIN"
                              ? styles.badgeAdmin
                              : styles.badgeDispatcher
                          }`}
                        >
                          {roleLabel(member.roleCode)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            member.statusCode === "ACTIVE"
                              ? styles.badgeActive
                              : styles.badgeDisabled
                          }`}
                        >
                          {member.statusCode === "ACTIVE" ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className={styles.numeric}>v{member.tokenVersion}</td>
                      <td>{formatDateTime(member.lastLoginAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <aside className={styles.inspector} aria-label="Staff account inspector">
        {actionError ? (
          <div className={styles.bannerError} role="alert">
            {actionError}
          </div>
        ) : null}
        {actionMessage ? (
          <div className={styles.bannerSuccess} role="status">
            {actionMessage}
          </div>
        ) : null}

        {mode === "create" ? (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Register staff member</h2>
              {selectedStaff ? (
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={() => setMode("inspect")}
                >
                  Cancel
                </button>
              ) : null}
            </div>
            <form className={styles.formGrid} onSubmit={(event) => void handleCreateSubmit(event)}>
              <label className={styles.field}>
                <span>Username *</span>
                <input
                  required
                  value={newUsername}
                  onChange={(event) => setNewUsername(event.target.value)}
                  placeholder="dispatcher.two"
                />
              </label>
              <label className={styles.field}>
                <span>Initial password *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </label>
              <label className={styles.field}>
                <span>Display name</span>
                <input
                  value={newDisplayName}
                  onChange={(event) => setNewDisplayName(event.target.value)}
                  placeholder="Desk Dispatcher 2"
                />
              </label>
              <label className={styles.field}>
                <span>Email</span>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  placeholder="staff@sangga.local"
                />
              </label>
              <label className={styles.field}>
                <span>Role *</span>
                <select
                  value={newRoleCode}
                  onChange={(event) => setNewRoleCode(event.target.value as StaffRoleCode)}
                >
                  <option value="OPERATOR">Dispatcher</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Status *</span>
                <select
                  value={newStatusCode}
                  onChange={(event) => setNewStatusCode(event.target.value as StaffStatusCode)}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="DISABLED">Disabled</option>
                </select>
              </label>
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={actionBusy}>
                  {actionBusy ? "Creating…" : "Create account"}
                </button>
              </div>
            </form>
          </section>
        ) : !selectedStaff ? (
          <section className={styles.card}>
            <div className={styles.emptyState}>
              <h3>Select a staff account</h3>
              <p>Choose an Administrator or Dispatcher record from the list to inspect or update.</p>
            </div>
          </section>
        ) : (
          <>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>@{selectedStaff.username}</h2>
                <span className={styles.numeric}>ID #{selectedStaff.userId}</span>
              </div>
              <dl className={styles.facts}>
                <div>
                  <dt>Current Role</dt>
                  <dd>{roleLabel(selectedStaff.roleCode)}</dd>
                </div>
                <div>
                  <dt>Account Status</dt>
                  <dd>{humanizeCode(selectedStaff.statusCode)}</dd>
                </div>
                <div>
                  <dt>Session Version</dt>
                  <dd>v{selectedStaff.tokenVersion}</dd>
                </div>
                <div>
                  <dt>Last Sign-In</dt>
                  <dd>{formatDateTime(selectedStaff.lastLoginAt)}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDateTime(selectedStaff.createdAt)}</dd>
                </div>
              </dl>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>Profile, role & status</h3>
              </div>
              <form className={styles.formGrid} onSubmit={(event) => void handleUpdateSubmit(event)}>
                <label className={styles.field}>
                  <span>Display name</span>
                  <input
                    value={editDisplayName}
                    onChange={(event) => setEditDisplayName(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Email</span>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(event) => setEditEmail(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Role</span>
                  <select
                    value={editRoleCode}
                    onChange={(event) => setEditRoleCode(event.target.value as StaffRoleCode)}
                  >
                    <option value="OPERATOR">Dispatcher</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select
                    value={editStatusCode}
                    onChange={(event) => setEditStatusCode(event.target.value as StaffStatusCode)}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DISABLED">Disabled</option>
                  </select>
                </label>
                <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                  <button type="submit" className={styles.buttonPrimary} disabled={actionBusy}>
                    {actionBusy ? "Saving…" : "Save account changes"}
                  </button>
                </div>
              </form>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>Reset password</h3>
                <LockKey size={16} aria-hidden="true" />
              </div>
              <form
                className={styles.formGrid}
                onSubmit={(event) => void handleResetPasswordSubmit(event)}
              >
                <label className={styles.field}>
                  <span>New password *</span>
                  <input
                    required
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    value={resetPassword}
                    onChange={(event) => setResetPassword(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Confirm password *</span>
                  <input
                    required
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    value={resetPasswordConfirm}
                    onChange={(event) => setResetPasswordConfirm(event.target.value)}
                  />
                </label>
                <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                  <button type="submit" className={styles.buttonSecondary} disabled={actionBusy}>
                    Reset password & revoke tokens
                  </button>
                </div>
              </form>
            </section>
          </>
        )}
      </aside>
    </div>
  );
}
