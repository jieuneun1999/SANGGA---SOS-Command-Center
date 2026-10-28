import styles from "@/components/command-shell.module.css";

export default function LoadingWorkspace() {
  return <section className={styles.workspaceLoading} role="status" aria-label="Loading workspace">
    <p>Loading workspace…</p>
    <div aria-hidden="true"><span /><span /><span /></div>
  </section>;
}
