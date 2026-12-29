"use client";

import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import styles from "./apply.module.css";

export default function ApplicationConsent({ applicationPortal }: { applicationPortal: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const closingHistory = useRef(false);
  const accepted = useRef(false);
  const marker = "garrawayPolicyDialog";

  function hasDialogHistory() {
    return window.history.state?.[marker] === true;
  }

  function openConfirmation() {
    if (!dialog.current || dialog.current.open || closingHistory.current) return;
    // The history entry is UI-only. It contains no application or identity data.
    if (!hasDialogHistory()) window.history.pushState({ ...window.history.state, [marker]: true }, "");
    dialog.current.showModal();
    title.current?.focus({ preventScroll: true });
  }

  function restoreFocus() {
    trigger.current?.focus({ preventScroll: true });
    if (hasDialogHistory() && !closingHistory.current) {
      closingHistory.current = true;
      window.history.back();
    }
  }

  function acceptAndNavigate(event: MouseEvent<HTMLAnchorElement>) {
    // The only new-application destination is the explicit official link.
    if (!hasDialogHistory()) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      dialog.current?.close();
      return;
    }
    event.preventDefault();
    if (closingHistory.current) return;
    accepted.current = true;
    closingHistory.current = true;
    window.history.back();
  }

  function containTab(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab" || !dialog.current) return;
    const controls = Array.from(dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled),a[href]")).filter((element) => element.getClientRects().length > 0);
    const first = controls[0];
    const last = controls.at(-1);
    const active = document.activeElement as HTMLElement | null;
    if (!first || !last) return;
    if (event.shiftKey && (active === first || !active || !controls.includes(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !active || !controls.includes(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  useEffect(() => {
    const handleBack = () => {
      // Only the temporary dialog history entry triggers this behavior.
      if (window.history.state?.garrawayPolicyDialog === true) {
        const state = { ...window.history.state };
        delete state.garrawayPolicyDialog;
        window.history.replaceState(state, "");
      }
      closingHistory.current = false;
      const navigate = accepted.current;
      accepted.current = false;
      if (dialog.current?.open) dialog.current.close();
      if (navigate) window.location.assign(applicationPortal);
    };
    const clearRestoredDialog = () => {
      accepted.current = false;
      closingHistory.current = false;
      if (dialog.current?.open) dialog.current.close();
      // Going forward to a prior UI-only entry must not restore consent.
      if (window.history.state?.garrawayPolicyDialog === true) {
        const state = { ...window.history.state };
        delete state.garrawayPolicyDialog;
        window.history.replaceState(state, "");
      }
    };
    window.addEventListener("popstate", handleBack);
    window.addEventListener("pageshow", clearRestoredDialog);
    return () => {
      window.removeEventListener("popstate", handleBack);
      window.removeEventListener("pageshow", clearRestoredDialog);
    };
  }, [applicationPortal]);

  return (
    <>
      <button ref={trigger} id="screening-form" className={styles.apply} type="button" aria-haspopup="dialog" aria-controls="policy-dialog" onClick={openConfirmation}>考え方を確認して申請へ</button>
      <dialog ref={dialog} id="policy-dialog" className={styles.policyDialog} aria-labelledby="policy-title" aria-describedby="policy-copy policy-note" onClose={restoreFocus} onKeyDown={containTab}>
        <div className={styles.policyInner}>
          <div className={styles.policyTop}>
            <span>申請する前に</span>
            <button className={styles.closePolicy} type="button" aria-label="閉じる（申請案内へ戻る）" onClick={() => dialog.current?.close()}>閉じる</button>
          </div>
          <h2 ref={title} id="policy-title" tabIndex={-1}>申請前の確認</h2>
          <p id="policy-copy" className={styles.policyCopy}><strong>申請前にご確認ください</strong><br />Garraway Fの考え方を理解し、理念に共感して、運営と一緒にイベントをつくることに同意します。</p>
          <p id="policy-note" className={styles.policyNote}>理念の確認は、後日行う正式な主催者同意書（30項目）とは別です。</p>
          <p className={styles.policyNote}>申込みは開催確定ではありません。</p>
          <a id="policy-accept" className={styles.apply} href={applicationPortal} rel="noreferrer" onClick={acceptAndNavigate}>同意して申請へ</a>
          <p className={styles.policyNote}>公式アプリが開きます。</p>
        </div>
      </dialog>
      <noscript><p>新規申請にはブラウザのJavaScriptを有効にしてください。既存申請の再開は下のリンクをご利用ください。</p></noscript>
    </>
  );
}
