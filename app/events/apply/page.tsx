import type { Metadata } from "next";
import Link from "next/link";
import { withBasePath } from "../../base-path";
import { CONTACT_EMAILS } from "../../site-links";
import { SubpageFooter, SubpageHeader } from "../../subpage-chrome";
import styles from "./apply.module.css";

export const metadata: Metadata = {
  title: "イベント開催の申込み｜Garraway F",
  description: "Garraway Fでイベントを主催する方へ。公式イベント申請アプリと、開催確定までの流れをご案内します。",
};

const applicationPortal = "https://garrawayf-event-application.delpiero.chatgpt.site/";

export default function EventApplicationPage() {
  return (
    <main className="subpage" id="top">
      <SubpageHeader />
      <section className={styles.hero} aria-labelledby="event-application-title">
        <div className={styles.intro}>
          <p className={styles.kicker}>イベント主催者の方へ</p>
          <h1 id="event-application-title">イベント開催の<br />申込み</h1>
          <p>初めて申請する方は、最初にメールへ確認コードを送り、次の画面で6桁のコードとイベント概要を入力してください。コードは発行後10分有効です。</p>
          <a id="screening-form" className={styles.apply} href={applicationPortal} rel="noreferrer">イベント申請アプリを開く <span aria-hidden="true">↗</span></a>
          <small>初回のメール本人確認は1回だけ。受付番号（申請年月＋連番3桁）を保存して詳細入力へ。申請の受付だけでは開催日時は確定しません。</small>
          <a className={styles.guide} href={withBasePath("/manuals/garrawayf-event-application.pdf")} target="_blank" rel="noopener noreferrer">イベント申請マニュアル（PDF）を読む <span aria-hidden="true">↗</span></a>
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
            <li><strong>詳細入力・審査申請を行う</strong><p>受付番号を保存し、アプリで基本設定を確認して、異なる点だけ変更し審査申請してください。運営からのお知らせは登録メールにも届きます。</p></li>
            <li><strong>日時と利用条件をすり合わせる</strong><p>採用する希望日と利用条件を相談し、準備開始・催事開始・催事終了・完全撤収の4時刻を確認してから、最終同意をお伝えください。</p></li>
            <li><strong>正式な確定案内を確認する</strong><p>運営責任者（女将）の開催決裁後、運営が主催者に正式な確定案内を送った時点で開催が確定します。公式HPへの掲載には別途、掲載の許諾が必要です。</p></li>
          </ol>
        </div>
        <aside className={styles.support} aria-labelledby="organizer-help">
          <h2 id="organizer-help">相談・変更したい方へ</h2>
          <p>旧フォームで提出済みの方は再申請不要です。変更や確認は担当者からのメールに返信してください。新アプリから申請した方は、入口の「申請を再開する」から同じ案件へ。必要な場合は受付番号と登録メールを入力してください。</p>
          <p>メールが届かない場合は迷惑メールフォルダもご確認ください。申請アプリを使えない場合やご相談はこちらへ。</p>
          <a href={`mailto:${CONTACT_EMAILS[0]}`}>{CONTACT_EMAILS[0]}</a>
        </aside>
      </section>
      <SubpageFooter />
    </main>
  );
}
