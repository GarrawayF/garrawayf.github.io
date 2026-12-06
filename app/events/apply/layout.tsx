import styles from "./apply.module.css";

export default function EventApplicationLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.official}>{children}</div>;
}
