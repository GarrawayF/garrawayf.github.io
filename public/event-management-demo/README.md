# Garraway F イベントアプリ｜デモ版

## 現在の入口

- `index.html`：GitHub Pages 内で開く申請アプリ。メール確認、下書き保存、送信、受付結果の表示に対応します。
- `resume.html`：受付番号とメール確認で、自分の申請・詳細入力・同意手続きを再開する画面です。
- `concierge.html`：GitHub Pages上で開く、共有パスワード付きの管理アプリ。外部画面への移動は不要です。
- 管理画面は既存のサーバーAPIを利用し、認証と実データの処理はGoogle側で行います。セッションは最大2時間で、このタブのメモリー内にのみ保持します。再読み込み時は再ログインが必要です。この公開リポジトリにパスワード、個人情報、実案件、管理用シートのURL・IDは保存しません。
- 2026-10-12：GitHub 上の申請・再開・管理画面を公開しました。公開ファイルの一致と匿名画面の表示を確認済みです。今回の GitHub 経由のメール確認・保存・受付・管理到着は、別途実画面で検証しています。
- デモは正式な予約・最終承認・契約ではありません。詳細入力と最終同意の画面はありますが、最終同意には別の確認コードと全条項の確認が必要です。管理者は申請者の同意を代行できません。受付後は、運営からの正式な開催案内で確定日時を確認してください。運営向け状況通知は別機能です。
- `catalog/applicant.html`：一般公開の申請者向けガイド（2026年12月6日版）。6ページのPDFで、申請、最終同意、確定日時の確認、運営による「HP掲載」と掲載後の確認、結果報告を案内します。既存のPDFリンクは同じURLで最新版を開けます。
- コンシェルジュ用カタログ：管理ログイン後の「コンシェルジュ用カタログを開く」から閲覧します。取得時にサーバーが既存セッションを毎回確認し、非公開のサーバー資産から配信します。PDFはこの公開リポジトリや静的配信には置きません。旧 `catalog/concierge.html` はログイン案内のみです。

## 共通の6工程

01 事前申し込み／02 詳細すり合わせ／03 承認／04 開催準備／05 当日／06 結果報告

## 保存しない確認画面

- `application.html`：旧入力デモ。入力の確認のみで、送信・保存は行いません。主ナビには掲載していません。
- `staff.html` と `mobile-v32.html`：公開済みイベントの開催履歴。公式イベントフィードから開催日が過ぎた情報の名称・日付・会場だけを表示。旧サンプルは含みません。非公開の管理業務は管理ログインから開きます。
- これらの確認画面には、実際の個人情報や機密情報を入力しないでください。


## GitHub applicant release (2026-10-12)

The index and resume pages now host the actual OTP, draft, receipt and applicant workflow UI on GitHub Pages. They call the narrowly allowed applicant API on the existing server, never navigate or embed Google Apps Script. Session tokens and form state remain in tab memory. Drafts and submissions use the existing private server-side storage and ownership checks.

The demo label remains. Use only fictional event/person details with a mailbox you control. Publishing the UI is not evidence of mail delivery or authenticated end-to-end success; those checks are recorded separately during release.
