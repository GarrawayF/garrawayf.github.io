"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { CONTACT_EMAILS } from "../site-links";
import styles from "./contact-event.module.css";

const contactOptions = [
  ["co-creation", "共創・プロジェクト相談"],
  ["event", "イベント開催相談"],
  ["media", "取材・視察"],
  ["other", "その他"],
] as const;

const contactGuidance = {
  "co-creation": "課題・保有アセット・最初に試したいことをご記入ください。",
  event: "イベントを主催する方は、開催の申込みへお進みください。",
  media: "媒体・目的・希望日時・掲載予定をご記入ください。",
  other: "ご相談の背景と確認したいことをご記入ください。",
};

type ContactType = (typeof contactOptions)[number][0];

const isContactType = (value: string): value is ContactType =>
  contactOptions.some(([key]) => key === value);

export default function ContactForm({ initialType = "co-creation" }: { initialType?: string }) {
  const [contactType, setContactType] = useState<ContactType>(() =>
    isContactType(initialType) ? initialType : "co-creation",
  );
  const [fallbackBody, setFallbackBody] = useState("");

  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get("type") || "";
    const timer = window.setTimeout(() => {
      if (isContactType(requestedType)) setContactType(requestedType);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (contactType === "event") return;
    const data = new FormData(event.currentTarget);
    const body = [
      `相談種別: ${contactOptions.find(([key]) => key === contactType)?.[1] || "その他"}`,
      `お名前: ${String(data.get("name") || "")}`,
      `会社・団体名: ${String(data.get("organization") || "")}`,
      `返信先メールアドレス: ${String(data.get("email") || "")}`,
      `電話番号: ${String(data.get("phone") || "")}`,
      "プライバシーポリシー: 2026年9月2日制定版を確認し、取扱いに同意",
      "",
      "ご相談内容:",
      String(data.get("inquiry") || ""),
    ].join("\n");
    const mailto = `mailto:${CONTACT_EMAILS[0]}?subject=${encodeURIComponent("Garraway Fへのお問い合わせ")}&body=${encodeURIComponent(body)}`;

    setFallbackBody(body);
    window.location.href = mailto;
  };

  return (
    <section className="contactFormSection" id="contact-form" tabIndex={-1} aria-labelledby="contact-form-title">
      <header className="contactFormHead">
        <h2 id="contact-form-title"><span className="wordUnit">問いを、</span><wbr /><span className="wordUnit">聞かせてください。</span></h2>
        <p>{contactType === "event" ? "開催の申込みと、検討段階のご相談を受け付けています。" : "メールアプリで差出人と内容を確認し、「送信」を押してください。"}</p>
      </header>

      <div className="contactFormBoard">
        <form className="contactForm" onSubmit={handleSubmit} onChange={() => setFallbackBody("")}>
          <label className="contactFormField contactFormWide">
            <span>01 / 相談内容 <b>必須</b></span>
            <select aria-describedby="contact-guidance" value={contactType} onChange={(event) => setContactType(event.target.value as ContactType)} required>
              {contactOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <small className="contactGuidance" id="contact-guidance">{contactGuidance[contactType]}</small>
          </label>

          {contactType === "event" && (
            <div className={styles.eventEntry}>
              <Link href="/events/apply/">イベント開催の申込みへ <span aria-hidden="true">→</span></Link>
            </div>
          )}
          <fieldset className={styles.fields} hidden={contactType === "event"} disabled={contactType === "event"}>
            <label className="contactFormField">
              <span>02 / お名前 <b>必須</b></span>
              <input name="name" type="text" autoComplete="name" maxLength={100} required />
            </label>

            <label className="contactFormField">
              <span>03 / 会社・団体名</span>
              <input name="organization" type="text" autoComplete="organization" maxLength={120} />
            </label>

            <label className="contactFormField">
              <span>04 / 返信先メールアドレス <b>必須</b></span>
              <input name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} required />
            </label>

            <label className="contactFormField">
              <span>05 / 電話番号</span>
              <input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} />
            </label>

            <label className="contactFormField contactFormWide">
              <span>06 / ご相談内容 <b>必須</b></span>
              <textarea
                name="inquiry"
                rows={8}
                minLength={20}
                maxLength={1000}
                placeholder="背景、実現したいこと、最初に試したいことなどをご記入ください。"
                required
              />
            </label>

            <label className="contactFormConsent contactFormWide">
              <input name="consent" type="checkbox" value="yes" required />
              <span>
                <Link href="/privacy" target="_blank" rel="noreferrer">プライバシーポリシー</Link>を確認し、問い合わせ情報の取扱いに同意します。
              </span>
            </label>

            <div className="contactFormSubmit contactFormWide">
              <button type="submit">
                <span>メールアプリを開く</span><b>→</b>
              </button>
              <p className="contactFormStatus" role="status" aria-live="polite">
                {fallbackBody ? "メールアプリで本文が最後まで入っているか確認し、「送信」を押してください。" : `宛先：${CONTACT_EMAILS[0]}`}
              </p>
              {fallbackBody && (
                <details>
                  <summary>メールアプリが開かない場合</summary>
                  <p>下の本文をコピーし、件名を「Garraway Fへのお問い合わせ」にして {CONTACT_EMAILS[0]} 宛にお送りください。</p>
                  <textarea
                    aria-label="コピー用のメール本文"
                    value={fallbackBody}
                    readOnly
                    rows={8}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </details>
              )}
            </div>
          </fieldset>
        </form>
        <aside className="contactDirectEmail">
          <span>メールで直接相談する</span>
          {CONTACT_EMAILS.map((email) => <a href={`mailto:${email}`} key={email}>{email}</a>)}
          <p>入力内容はサイトに保存されません。</p>
        </aside>
      </div>
    </section>
  );
}

