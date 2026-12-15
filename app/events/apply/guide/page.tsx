import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAILS } from "../../../site-links";
import { SubpageFooter, SubpageHeader } from "../../../subpage-chrome";
import styles from "./guide.module.css";

export const metadata: Metadata = {
  title: "イベント主催者ガイド｜正式申込から開催後の報告まで｜Garraway F",
  description: "Garraway Fでイベントを開く主催者向けに、事前審査フォーム、開催確定の連絡、当日の運営、終了報告の手順をご案内します。",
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
          <p>最初に事前審査フォームを送信し、その後は運営担当者とメールで日程・利用条件を確認します。開催が決まるのは、主催者に<strong>正式な確定案内</strong>が届いたときです。</p>
          <Link className={styles.action} href="/events/apply/">正式な事前審査の申込入口へ <span aria-hidden="true">→</span></Link>
        </header>

        <ol className={styles.steps} aria-label="正式申込から終了報告までの手順">
          <li>
            <h2>事前審査フォームを送る</h2>
            <p>責任者の氏名・所属・当日連絡できる携帯番号・メールアドレス、イベント名（仮称可）、第1・第2希望日時、人数の上限、参加対象を用意してください。</p>
            <p>概要は200文字以内です。Garraway Fで開きたい理由、一緒に取り組みたいこと、参加する人にどんな変化が生まれるかを記入し、確認事項を読んで署名と日付を入力します。</p>
            <p>送信後に内容を変更したいときや返信が届かないときは、フォームを送り直さず、イベント名と送信日を添えて運営にご連絡ください。受付番号の案内が届いた場合は、その番号もお知らせください。</p>
          </li>
          <li>
            <h2>詳細を詰め、利用条件に同意する</h2>
            <p>運営がメールで案内するヒアリングシートと同意書をお使いください。イベント概要資料・必要な機材を共有し、準備開始、本編の開始・終了、原状復帰を終えて全員が退館する時刻を確認します。書類は案内された方法で運営に返してください。</p>
          </li>
          <li>
            <h2>確定案内で日程を確認する</h2>
            <p>事前審査フォームの送信や書類の提出だけでは日程は未確定です。責任者の最終判断後、運営から正式な確定案内が届きます。採用された候補日と、準備開始・本番の開始と終了・完全撤収の時刻は、そのメール本文で確認できます。</p>
            <p>第2希望が確定した場合は、その日時でご準備ください。参加者には本番の終了時刻を案内し、片付けや退館を終える完全撤収の時刻と区別してください。</p>
            <p>確定案内に確認リンクがある場合は、発行から24時間以内に開くと、採用された候補と確定時刻を確認できます。個別のリンクは転送せず、期限が切れたときや、内容が合意と異なるときは、同じメールに返信してください。</p>
          </li>
          <li>
            <h2>告知と当日の運営を準備する</h2>
            <p>開催確定の段階では、公式HPに自動掲載されません。告知を希望する場合は、公開してよいイベント名・主催名・紹介文・本番の開始と終了時刻を運営に伝えます。必要に応じて公開用画像、参加条件・料金、参加者向けの申込先も共有してください。個人の連絡先や管理用リンクは除いてください。</p>
            <p>運営が原稿と掲載の許可を確認し、<Link href="/events/">公式イベント一覧</Link>に掲載します。主催者が「HP掲載」を操作する必要はありません。変更や取り下げは運営から届いたメールに返信してください。</p>
            <p>当日は主催者が受付とチェックインを案内し、運営から届いたアンケートのQRコードを参加者にご案内ください。片付けと原状復帰を行い、利用枠の終了までに全員で退館します。</p>
          </li>
          <li>
            <h2>終了報告と実施資料を提出する</h2>
            <p>開催後は、運営から案内された方法で終了報告書と実施内容が分かる資料をお送りください。資料や写真に公開できない部分がある場合は、提出時に利用条件をお知らせください。</p>
          </li>
        </ol>

        <aside className={styles.help} aria-labelledby="host-contact">
          <h2 id="host-contact">フォームを使いにくいとき・申込後の変更</h2>
          <p>すでに運営から案内が届いている方は、そのメールに返信してください。初めて相談する方やフォームが開けない方は、イベント名と相談内容を添えて問い合わせ窓口へお送りください。</p>
          <a className={styles.mail} href={`mailto:${CONTACT_EMAILS[0]}`}>{CONTACT_EMAILS[0]}</a>
        </aside>
        <p className={styles.training}>操作練習用アプリの受付番号・確認コードは、正式な事前審査フォームでは使用しません。</p>
      </main>
      <SubpageFooter />
    </div>
  );
}
