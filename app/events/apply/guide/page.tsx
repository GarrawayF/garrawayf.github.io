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

        <ol className={styles.steps} aria-label="申請から完了までの6工程">
          <li>
            <h2>01 申請・入力</h2>
            <p>最初に登録メールへ確認コードを送り、待つ間に責任者名・イベント名・概要を入力します。申請年月＋連番3桁の7桁受付番号を保存し、詳細入力へ進みます。概要は200文字以内です。目的・参加者・日時などを入力し、標準設定（準備・受付・撤収など）を確認。違う場合だけ変更し、確認事項の原文を読んで正式に審査申請します。</p>
            <p>画面の「ホーム」「戻る」で手続きを移動でき、同じ案件の入力を維持します。受付番号と登録メールで再開できます。同じ認証済み端末は30日間コード不要、別端末や期限切れはメールの再開リンク（必要なら予備コード）を使用します。確認メールが届かない場合は迷惑メールも確認してください。旧フォームで申請済みの方は再申請不要です。これまでどおり、変更や確認は運営からのメールに返信してください。</p>
          </li>
          <li>
            <h2>02 審査・日時調整</h2>
            <p>新アプリの場合は進捗と次にすることを確認し、運営からの本番・リハーサル候補、企画資料や必要な機材、希望順位・開催日・利用条件をアプリで確認・回答します。連絡や資料提出も同じ案件から行えます。直接添付はPDF、JPG/JPEG、PNG、WebP、PPTX、DOCX、1ファイル5MiB以内です。大きな資料は閲覧可能なHTTPS共有URLを利用できます。旧フォームで申請済みの場合は、担当者の従来の案内に沿ってお進みください。</p>
          </li>
          <li>
            <h2>03 最終同意</h2>
            <p>準備開始・催事開始・催事終了・完全撤収の4時刻と、開催条件・主催者同意書30項目の全文を確認し、署名・同意日を入力してアプリで最終同意を提出してください。申請時のチェックだけでは最終同意になりません。旧案件は従来の案内に従ってください。</p>
          </li>
          <li>
            <h2>04 開催決裁・確定</h2>
            <p>決裁後の確定案内で、採用された希望順位・日付と4時刻が合意内容と一致するか確認してください。違いがある場合は、運営へお知らせください。</p>
            <p>第2希望で確定した場合は、その日時をお使いください。参加者に案内するのは催事開始と催事終了の時刻です。完全撤収は、片付けと原状復帰を終え、全員が退館する期限です。</p>
          </li>
          <li>
            <h2>05 開催準備・実施</h2>
            <p>開催確定だけでは掲載されません。公開募集の場合は、掲載の許諾と、公開用のイベント名・団体名・紹介文・催事日時・参加条件・料金・申込方法を運営にお知らせください。招待限定の企画、個人名、連絡先、管理用リンクは掲載しません。</p>
            <p>運営が許諾と原稿を確認し、「HP掲載」を押して<Link href="/events/">公式イベント一覧</Link>への反映を確認します。変更や取り下げは運営へお知らせください。</p>
            <p>当日は主催者が受付とチェックインを案内し、運営から届いたアンケートのQRコードを参加者にご案内ください。片付けと原状復帰を行い、利用枠の終了までに全員で退館します。</p>
          </li>
          <li>
            <h2>06 終了報告・完了</h2>
            <p>完全撤収後、同じ案件のアプリで実施日時・参加人数・成果・トラブルや今後の対応などを入力し、写真・実施資料を直接添付または登録済み資料から提出してください。大きな資料は閲覧可能なHTTPS共有URLでも提出できます。資料や写真に公開できない部分がある場合は、提出時に利用条件をお知らせください。</p>
            <p><strong>終了報告を提出したら、主催者の手続きは完了です。</strong>運営が受領を確認します。旧フォームで申請済みの方は従来の案内に沿って終了報告書・実施資料をお送りください。</p>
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
