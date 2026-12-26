import type { Metadata } from "next";
import Link from "next/link";
import { withBasePath } from "../../../base-path";
import { SubpageFooter, SubpageHeader } from "../../../subpage-chrome";
import styles from "../apply.module.css";

export const metadata: Metadata = {
  title: "イベント開催の申込みへ｜Garraway F",
  description: "イベント申込みの案内は既存の公式申込みページに統合しました。",
  alternates: { canonical: "https://garrawayf.com/events/apply/" },
  robots: { index: false, follow: true },
};

// A static Pages export cannot rely on a server-side redirect.
// Keep old shared URLs working, with a visible fallback if refresh is blocked.
export default function FormerEventGuidePage() {
  return (
    <main className="subpage" id="top">
      <meta httpEquiv="refresh" content={`0;url=${withBasePath("/events/apply/")}`} />
      <SubpageHeader />
      <section className={styles.hero}>
        <div className={styles.intro}>
          <h1>イベント開催の申込み</h1>
          <p>ご案内は公式申込みページに統合しました。</p>
          <Link className={styles.apply} href="/events/apply/">申込みページを開く <span aria-hidden="true">→</span></Link>
        </div>
      </section>
      <SubpageFooter />
    </main>
  );
}
