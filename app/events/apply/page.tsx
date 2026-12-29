import type { Metadata } from "next";
import Link from "next/link";
import { withBasePath } from "../../base-path";
import { CONTACT_EMAILS } from "../../site-links";
import { SubpageFooter, SubpageHeader } from "../../subpage-chrome";
import styles from "./apply.module.css";
import ApplicationConsent from "./application-consent";

export const metadata: Metadata = {
  title: "イベント開催の申込み｜Garraway F",
  description: "Garraway Fでイベントを開く方へ。申込みから終了報告までの6ステップをご案内します。",
  alternates: { canonical: "https://garrawayf.com/events/apply/" },
};

const applicationPortal = "https://garrawayf-event-application.delpiero.chatgpt.site/";

export default function EventApplicationPage() {
  return (
    <main className="subpage" id="top">
      <SubpageHeader />
      <section className={styles.hero} aria-labelledby="event-application-title">
        <div className={styles.intro}>
          <p className={styles.kicker}>イベント主催者の方へ</p>
          <h1 id="event-application-title">イベントを、<br />一緒につくる。</h1>
          <p className={styles.lead}>Garraway Fは、単なる会場貸しではありません。社会課題に挑む人と仲間が出会い、小さな実践につなげる共創の場です。理念に共感し、運営と一緒にイベントをつくる方を歓迎します。</p>
          <p className={styles.key}>日程は未定でも申請できます。</p>
          <p className={styles.safety}>申込みは開催確定ではありません。審査・日程調整・同意書確認の後、女将の決裁と正式な確定案内をお待ちください。</p>
          <ApplicationConsent applicationPortal={applicationPortal} />
          <a id="application-resume" className={styles.resume} href={applicationPortal} rel="noreferrer">申請を再開する</a>
          <p className={styles.firstAction}>初めての方・続きから進む方は同じ申請アプリです。再開する方は、公式アプリが開いたら「申請を再開する」を選択してください。</p>
          <div className={styles.quickLinks}>
            <a href="#application-hours">利用時間を確認</a>
            <a href="#application-manual">詳しいマニュアル</a>
          </div>
        </div>
        <figure className={styles.photo}>
          <img src={withBasePath("/images/floor-living-lab.webp")} alt="Garraway Fのリビングラボ" width={585} height={438} />
          <figcaption>人・問い・仲間が出会う、まちのリビングラボ。</figcaption>
        </figure>
      </section>

      <section className={styles.flow} aria-labelledby="application-steps">
        <div className={styles.flowIntro}>
          <h2 id="application-steps">開催までの流れ</h2>
          <p>主催者が行うことを、3つの流れと正式な6工程でご案内します。</p>
        </div>
        <ol className={styles.groups}>
          <li><b aria-hidden="true">1</b><div><h3>希望を伝える</h3><p>日程は未定でも申請できます。正式な審査申請までに日程を入力します。</p></div></li>
          <li><b aria-hidden="true">2</b><div><h3>一緒に調整する</h3><p>審査・日程調整・同意書確認。女将の決裁と正式案内で開催確定。</p></div></li>
          <li><b aria-hidden="true">3</b><div><h3>開催し、報告する</h3><p>準備・開催・完全撤収、終わったら同じ案件で終了報告。</p></div></li>
        </ol>
        <details className={styles.fullsteps}>
          <summary>正式な6工程を見る</summary>
        <ol className={styles.steps} aria-label="申込みから終了報告までの6ステップ">
          <li>
            <span className={styles.number} aria-hidden="true">01</span>
            <div>
              <p className={styles.phase}>申請・希望日程</p>
              <h3>希望日程を伝えて申し込む</h3>
              <p>最初に第1希望・必要に応じて第2希望の日時を選ぶか、日程がまだ決まっていない場合は未定を選びます。続けてメールで本人確認し、イベント名・概要を入力して申し込めます。希望日時はまだ確定ではありません。</p>
              <details className={styles.detail}>
                <summary>希望日時の選び方・申請の再開</summary>
                <p>施設利用は通常10:00〜20:00（完全撤収まで）。準備・撤収は各1時間が基本のため、通常のイベントは11:00以降に開始、19:00までに終了します。10:00より前・20:00を超える利用には、通常とは別の特別承認が必要です。希望に添えないこともあります。準備・撤収を短縮したい場合は理由を伝えてください。画面では「20:00までに完全撤収できる」「20:00を超えるため特別な承認を希望」「運営と相談して決めたい」から選びます。</p>
                <ol className={styles.miniSteps}>
                  <li>「希望日程を選ぶ」または「日程がまだ決まっていない」を選択。決まっている方は第1希望（必須）・第2希望（任意）を入力。日付は直接入力もできます。過去の日付や年末年始休業（2026年12月26日〜2027年1月5日）の注意が表示されたら希望日を確認。「確認が必要な項目」が出たらその項目を押して修正し、「メール確認へ」を押す。次にメールアドレスを入れ「確認コードを送る」を押す。</li>
                  <li>届いた6桁のコード（10分有効）・責任者名・イベント名（120文字以内）・概要（200文字以内）を入力。引き継がれた希望日程または未定の表示を確認する。</li>
                  <li>「本人確認して申請する」を押して7桁の受付番号（例：2612001）を保存。</li>
                  <li>アプリで目的・参加者などを確認し、必要な詳細を入力して審査申請。日程未定でも概要受付は可能ですが、正式審査申請には日程が必要です。日程が決まったら同じ受付で入力してください。</li>
                </ol>
                <p>途中でやめる場合は「下書き保存」。続きは入口の「申請を再開する」から同じ案件を開いてください。同じ認証済み端末では、有効な登録があれば30日以内の再認証を省略できます。</p>
                <p>必要な場合は受付番号と登録メールを入力し、メールの再開リンク（10分・1回限り）または6桁コードで本人確認。旧形式の番号（例：GF-12AB-34CD）は「旧形式の番号を入力」から。</p>
              </details>
            </div>
          </li>
          <li>
            <span className={styles.number} aria-hidden="true">02</span>
            <div>
              <p className={styles.phase}>審査・日程調整</p>
              <h3>審査・日程を調整する</h3>
              <p>運営が会場の空きとイベント内容を確認します。連絡を受けたら、候補日時の調整や必要な資料・機材について回答してください。</p>
              <details className={styles.detail}>
                <summary>日時・資料を確認する</summary>
                <p>資料の提出期限が表示されたら、その日までに提出してください。PDF、JPG/JPEG、PNG、WebP、PPTX、DOCXの添付は1ファイル5MiB以内。大きな資料は閲覧可能なHTTPS共有リンクをお知らせください。</p>
              </details>
            </div>
          </li>
          <li>
            <span className={styles.number} aria-hidden="true">03</span>
            <div>
              <p className={styles.phase}>同意書確認</p>
              <h3>同意書を確認して同意する</h3>
              <p>日時と利用条件が決まったら、主催者同意書の内容を読み、署名・同意日を入力します。</p>
              <details className={styles.detail}>
                <summary>同意する内容</summary>
                <p>準備開始・催事開始・催事終了・完全撤収の4時刻と、主催者同意書30項目の全文を確認してください。申請時のチェックとは別の手続きです。</p>
              </details>
            </div>
          </li>
          <li className={styles.confirmCard}>
            <span className={styles.number} aria-hidden="true">04</span>
            <div>
              <p className={styles.phase}>開催確定</p>
              <h3>開催確定の連絡を確認する</h3>
              <p><strong>ここで開催が確定します。</strong>運営からの正式な確定案内で、開催日と時間を確認してください。</p>
              <details className={styles.detail}>
                <summary>開催が確定するタイミング</summary>
                <p>運営責任者（女将）の開催決裁後、運営から正式な確定案内が届いた時点で確定します。第2希望で確定した場合は、その日時をご利用ください。案内された日時が異なる場合は運営へご連絡ください。</p>
                <p>参加者に案内するのはイベントの開始・終了時刻です。完全撤収とは、片付けと原状復帰を終え、全員が退館することです。</p>
              </details>
            </div>
          </li>
          <li>
            <span className={styles.number} aria-hidden="true">05</span>
            <div>
              <p className={styles.phase}>開催準備・実施</p>
              <h3>準備・開催する</h3>
              <p>必要な場合はリハーサル日程を選び、告知用の資料を提出。当日は受付・チェックイン・片付けを行います。</p>
              <details className={styles.detail}>
                <summary>リハーサル・HP・SNS告知・当日</summary>
                <p>正式確定後にリハーサル日時を登録します。本番日時は変更されません。</p>
                <p>開催確定だけでは掲載されません。公開募集の場合はHP掲載の許諾と、イベント名・団体名・紹介文・日時・参加条件・料金・申込方法を運営へ伝えてください。運営が許諾と原稿を確認して<Link href="/events/">公式イベント一覧</Link>に掲載します。</p>
                <p>SNS告知はHPとは別の許諾が必要です。告知を希望する場合は告知文・画像・申込URLまたは募集方法を提出してください。アプリからSNSへ自動投稿されるわけではありません。招待限定の企画、個人名、連絡先や管理用リンクは公開しません。</p>
                <p>当日は参加者にチェックインとアンケートQRコードをご案内ください。利用時間内に片付け・原状復帰・全員の退館をお願いします。</p>
              </details>
            </div>
          </li>
          <li>
            <span className={styles.number} aria-hidden="true">06</span>
            <div>
              <p className={styles.phase}>終了報告・完了</p>
              <h3>終了報告を出す</h3>
              <p>終了後、参加人数・実施内容・写真などを同じ案件から提出します。これをもって主催者の手続きは完了です。</p>
              <details className={styles.detail}>
                <summary>終了報告に必要なもの</summary>
                <p>完全撤収後、実施日時、参加人数、成果、トラブルや今後の対応を記入し、写真・実施資料を添付してください。大きな資料は閲覧可能なHTTPS共有リンクで提出できます。写真・資料に公開できない部分があるときは利用条件もお知らせください。</p>
                <p>旧フォームの方は従来の案内に沿って終了報告書・実施資料を提出してください。</p>
              </details>
            </div>
          </li>
        </ol>
        </details>
        <p className={styles.caution}>※ 申込みだけでは開催は確定しません。ステップ04の正式な確定案内をお待ちください。</p>
      </section>

      <section className={styles.hours} id="application-hours" aria-labelledby="application-hours-title">
        <h2 id="application-hours-title">利用時間</h2>
        <p className={styles.time}><strong>10:00–20:00</strong><span>完全撤収まで</span></p>
        <p>準備・撤収は原則各1時間。通常は11:00以降に開始、19:00までに終了します。</p>
        <p><strong>10:00より前、20:00を超える利用は通常とは別の特別承認が必要</strong>です。希望に添えない場合もあります。準備・撤収を短縮する場合は理由を伝えてください。</p>
        <p className={styles.firstAction}>年末年始休館：12/26〜1/5、1/6再開。</p>
      </section>

      <section className={styles.after} id="application-manual" aria-labelledby="organizer-help">
        <div>
          <h2>必要なときだけ、詳しく</h2>
          <p>操作方法・資料提出・HP掲載・SNS・当日の注意・正式同意書はマニュアルで確認できます。</p>
          <p>手元で見ながら進める場合は、マニュアルのPDF版をご利用ください。</p>
          <a className={styles.guide} href={withBasePath("/manuals/garrawayf-event-application.pdf")} target="_blank" rel="noopener noreferrer">イベント申請マニュアル（PDF） <span aria-hidden="true">↗</span></a>
        </div>
        <aside className={styles.support}>
          <h2 id="organizer-help">申込みに困ったとき</h2>
          <p><strong>旧フォームで提出済みの方は再申請不要</strong>です。変更・確認は担当者からのメールに返信してください。</p>
          <p>新アプリで提出済みの場合は「申請を再開する」から同じ案件へ。確認メールが届かない場合は迷惑メールフォルダもご確認ください。重複申請は不要です。</p>
          <p><strong>「処理結果の確認を一時停止しました」</strong>と表示されたら、画面に表示された待ち時間の後に「処理状況を再確認」を押してください。同じ申請を再送しないでください。</p>
          <p><strong>「運営による確認が必要です」</strong>と表示されたら、新しく申請せず、画面の案内に従って運営へご連絡ください。「正式受付を確認中」「受付番号未確定」の場合も、再送・再申請せず、アプリの「Garraway Fへ問い合わせ（別タブ）」からお問い合わせ種別「その他」を選び、お名前・イベント名・申請した日時をお知らせください。確認コードは送らないでください。</p>
          <p>アプリが開けない場合やご相談はこちらへ。</p>
          <a href={`mailto:${CONTACT_EMAILS[0]}`}>{CONTACT_EMAILS[0]}</a>
        </aside>
      </section>
      <SubpageFooter />
    </main>
  );
}
