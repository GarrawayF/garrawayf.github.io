import type { Metadata } from "next";
import Link from "next/link";
import { withBasePath } from "../../base-path";
import { CONTACT_EMAILS } from "../../site-links";
import { SubpageFooter, SubpageHeader } from "../../subpage-chrome";
import styles from "./apply.module.css";

export const metadata: Metadata = {
  title: "イベント開催の申込み｜Garraway F",
  description: "Garraway Fでイベントを主催する方へ。公式の事前審査フォームと、開催確定までの流れをご案内します。",
};

const screeningForm = "https://docs.google.com/forms/d/e/1FAIpQLSex55VqsY056pZ13Ai57B44QpkD6m2cmQ97RIneSP2MuUrDuA/viewform";

export default function EventApplicationPage() {
  return (
    <main className="subpage" id="top">
      <SubpageHeader />
      <section className={styles.hero} aria-labelledby="event-application-title">
        <div className={styles.intro}>
          <p className={styles.kicker}>イベント主催者の方へ</p>
          <h1 id="event-application-title">イベント開催の<br />申込み</h1>
          <p>Garraway Fで開きたい企画を、事前審査フォームからお送りください。運営が内容を確認し、ご連絡します。</p>
          <a id="screening-form" className={styles.apply} href={screeningForm}>事前審査フォームを開く <span aria-hidden="true">↗</span></a>
          <small>Googleフォームが開きます。送信後も、開催日時は未確定です。</small>
          <Link className={styles.guide} href="/events/apply/guide/">申込みから開催後までの主催者ガイド <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.photo}>
          <img src={withBasePath("/images/floor-living-lab.webp")} alt="Garraway Fのリビングラボ" width={585} height={438} />
        </div>
      </section>
      <section className={styles.after} aria-labelledby="after-screening">
        <div>
          <h2 id="after-screening">送信したあとは</h2>
          <ol>
            <li><strong>運営からの連絡を待つ</strong><p>担当者が企画と希望日を確認し、詳細ヒアリングや利用同意の手続きをご案内します。</p></li>
            <li><strong>日時と利用条件をすり合わせる</strong><p>採用する希望日と利用条件を相談し、準備開始・催事開始・催事終了・完全撤収の4時刻を確認してから、最終同意をお伝えください。</p></li>
            <li><strong>正式な確定案内を確認する</strong><p>運営責任者（女将）の開催決裁後、運営が主催者に正式な確定案内を送った時点で開催が確定します。公式HPへの掲載には別途、掲載の許諾が必要です。</p></li>
          </ol>
        </div>
        <aside className={styles.support} aria-labelledby="organizer-help">
          <h2 id="organizer-help">相談・変更したい方へ</h2>
          <p>提出済みの内容を変更する場合は、担当者からのメールに返信してください。</p>
          <p>開催を検討中の方、フォームを使えない方、運営からの連絡が届かない方はこちらへ。</p>
          <a href={`mailto:${CONTACT_EMAILS[0]}`}>{CONTACT_EMAILS[0]}</a>
        </aside>
      </section>
      <SubpageFooter />
    </main>
  );
}
