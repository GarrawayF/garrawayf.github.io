import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAILS } from "../../../site-links";
import { SubpageFooter, SubpageHeader } from "../../../subpage-chrome";
import styles from "./guide.module.css";

export const metadata: Metadata = {
  title: "イベント主催者ガイド｜正式申込から開催後の報告まで｜Garraway F",
  description: "Garraway Fでイベントを開く主催者向けに、イベント申請アプリ、開催確定の連絡、当日の運営、終了報告の手順をご案内します。",
};

export default function EventHostGuidePage() {
  return (
    <div id="top" className="subpage">
      <SubpageHeader />
      <main className={styles.guide}>
        <nav className={styles.back} aria-label="イベント申込">
          <Link href="/events/apply/">← イベント開催の申込入口</Link>
        </nav>
        <header className={styles.intro}>
          <h1>イベント主催者ガイド</h1>
          <p>開催が確定するのは、運営責任者（女将）の開催決裁後、運営が主催者へ<strong>正式な確定案内</strong>を送った時点です。申請の受付・開催決裁・公式HPへの掲載はそれぞれ別の手続きです。</p>
          <Link className={styles.action} href="/events/apply/">新規イベント申請の入口へ <span aria-hidden="true">→</span></Link>
          <p><a href="/manuals/garrawayf-event-application.pdf" target="_blank" rel="noopener noreferrer">イベント申請マニュアル（PDF）を読む ↗</a></p>
        </header>

        <ol className={styles.steps} aria-label="正式申込から終了報告までの手順">
          <li>
            <h2>メール本人確認・概要受付・審査申請</h2>
            <p>初めて申請する方は、責任者名・登録メール・イベント名（仮称可）・概要を入力し、メール本人確認後に受付番号を保存します。アプリで所属・当日連絡先・第1・第2希望日時・参加人数の区分・参加対象などを入力して審査申請してください。</p>
            <p>概要は200文字以内です。Garraway Fで開きたい理由、一緒に取り組みたいこと、参加する人にどんな変化が生まれるかを記入し、確認事項を読んで署名と日付を入力します。</p>
            <p>新アプリから申請した方は受付番号と登録メールで再開できます。確認メールが届かない場合は迷惑メールも確認してください。旧フォームで申請済みの方は再申請不要です。これまでどおり、変更や確認は運営からのメールに返信してください。</p>
          </li>
          <li>
            <h2>希望日時と利用条件を確認し、最終同意を伝える</h2>
            <p>運営が企画を審査し、次の手続きをメールでお知らせします。新アプリの場合はアプリの案内に沿って、企画資料や必要な機材、希望順位・開催日・利用条件を確認します。旧フォームで申請済みの場合は、担当者の従来の案内に沿ってお進みください。</p>
            <p>準備開始・催事開始・催事終了・完全撤収の4時刻を確認し、合意した日時と条件への最終同意を、案内された方法でお伝えください。申請時のチェックだけでは最終同意になりません。</p>
          </li>
          <li>
            <h2>正式な確定案内で開催日と4時刻を照合する</h2>
            <p>決裁後の確定案内で、採用された希望順位・日付と4時刻が合意内容と一致するか確認してください。違いがある場合は、そのメールに返信してください。</p>
            <p>第2希望で確定した場合は、その日時をお使いください。参加者に案内するのは催事開始と催事終了の時刻です。完全撤収は、片付けと原状復帰を終え、全員が退館する期限です。</p>
          </li>
          <li>
            <h2>公式HPへの掲載を希望する場合</h2>
            <p>開催確定だけでは掲載されません。公開募集の場合は、掲載の許諾と、公開用のイベント名・団体名・紹介文・催事日時・参加条件・料金・申込方法を運営にお知らせください。招待限定の企画、個人名、連絡先、管理用リンクは掲載しません。</p>
            <p>運営が許諾と原稿を確認し、「HP掲載」を押して<Link href="/events/">公式イベント一覧</Link>への反映を確認します。変更や取り下げは運営から届いたメールに返信してください。</p>
          </li>
          <li>
            <h2>当日の受付と完全撤収を行う</h2>
            <p>当日は主催者が受付とチェックインを案内し、運営から届いたアンケートのQRコードを参加者にご案内ください。片付けと原状復帰を行い、利用枠の終了までに全員で退館します。</p>
          </li>
          <li>
            <h2>終了報告と実施資料を提出する</h2>
            <p>完全撤収後、実施日時・参加人数・成果・トラブルや今後の対応をまとめ、終了報告書と実施資料を案内された方法でお送りください。資料や写真に公開できない部分がある場合は、提出時に利用条件をお知らせください。</p>
          </li>
        </ol>

        <aside className={styles.help} aria-labelledby="host-contact">
          <h2 id="host-contact">申込みに困ったとき・申込後の変更</h2>
          <p>旧フォームで申請済みの方は、運営から案内されたメールに返信してください。新アプリから申請した方は、受付番号と登録メールで再開してください。初めて相談する方や申請アプリが開けない方は、イベント名と相談内容を問い合わせ窓口へお送りください。</p>
          <a className={styles.mail} href={`mailto:${CONTACT_EMAILS[0]}`}>{CONTACT_EMAILS[0]}</a>
        </aside>
      </main>
      <SubpageFooter />
    </div>
  );
}
