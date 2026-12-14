import type { Metadata } from "next";
import Link from "next/link";
import { SubpageFooter, SubpageHeader } from "./subpage-chrome";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  title: "ページが見つかりません｜Garraway F",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="top" className="subpage">
      <SubpageHeader />
      <section className={styles.notice}>
        <p>404</p>
        <h1>ページが見つかりません</h1>
        <nav aria-label="お探しの情報">
          <Link href="/events/">イベント一覧</Link>
          <Link href="/#join">利用方法・会員登録</Link>
          <Link href="/#access">アクセス</Link>
          <Link href="/contact/">お問い合わせ</Link>
          <Link href="/">トップページ</Link>
        </nav>
      </section>
      <SubpageFooter />
    </main>
  );
}
