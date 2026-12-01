"use client";
import { useActionState, useState } from "react";
import { useT } from "@/components/I18nProvider";
import { emailAuth, phoneAuth } from "@/app/actions/auth";
import { BotTrap } from "@/components/BotTrap";
import { GoogleG } from "@/components/GoogleG";

export function SignInForms({ next, googleEnabled, phoneEnabled }: { next: string; googleEnabled: boolean; phoneEnabled: boolean }) {
  const t = useT();
  const [tab, setTab] = useState<"email" | "phone">("email");
  const [emailState, emailAction, emailPending] = useActionState(emailAuth, null);
  const [phoneState, phoneAction, phonePending] = useActionState(phoneAuth, null);

  return (
    <div className="space-y-6">
      <a
        href={`/api/auth/google?next=${encodeURIComponent(next)}`}
        aria-disabled={!googleEnabled}
        className={`flex w-full items-center justify-center gap-3 border-[3px] border-ink bg-white py-4 font-sans text-lg font-semibold shadow-[4px_4px_0_#111] transition hover:-translate-y-0.5 hover:bg-ink/5 ${googleEnabled ? "" : "pointer-events-none opacity-40"}`}
      >
        <GoogleG />
        {t("continueGoogle")}
      </a>
      {!googleEnabled && <p className="-mt-4 text-center font-mono text-[10px] uppercase tracking-widest text-ink/40">{t("googleNotSetUp")}</p>}

      <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-ink/40"><span className="h-px flex-1 bg-ink/20" />{t("or")}<span className="h-px flex-1 bg-ink/20" /></div>

      {phoneEnabled && (
      <div className="grid grid-cols-2 border-b-2 border-ink">
        {(["email", "phone"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`py-2 font-mono text-xs uppercase tracking-widest ${tab === k ? "bg-ink text-white" : "hover:bg-ink/5"}`}>
            {k === "email" ? t("email") : t("phone")}
          </button>
        ))}
      </div>
      )}

      {tab === "email" || !phoneEnabled ? (
        <form action={emailAction} className="relative space-y-3">
          <input type="hidden" name="next" value={next} />
          <BotTrap />
          <input name="email" type="email" required autoComplete="email" placeholder={t("email")} className="input" />
          <input name="password" type="password" required minLength={8} autoComplete="current-password" placeholder={t("passwordPlaceholder")} className="input" />
          <label className="flex items-center gap-2 text-sm text-ink/70"><input type="checkbox" name="newsletter" defaultChecked /> {t("newsletterOptIn")}</label>
          {emailState?.error && <p className="text-sm text-accent">{emailState.error}</p>}
          <button disabled={emailPending} className="btn-dark w-full">{emailPending ? "…" : t("continue")}</button>
          <p className="text-center text-xs text-ink/50">{t("newHere")}</p>
        </form>
      ) : (
        <form action={phoneAction} className="space-y-3">
          <input type="hidden" name="next" value={next} />
          {phoneState?.step === "code" ? (
            <>
              <input type="hidden" name="phone" value={phoneState.phone} />
              <p className="text-sm">{t("enterCodeSentTo")} <strong>{phoneState.phone}</strong></p>
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus placeholder="123456" className="input text-center font-mono text-2xl tracking-[0.5em]" />
              {phoneState.devHint && <p className="font-mono text-[11px] text-terminal-amber">{phoneState.devHint}</p>}
            </>
          ) : (
            <input name="phone" type="tel" required autoComplete="tel" placeholder="+1 555 123 4567" className="input" />
          )}
          {phoneState?.error && <p className="text-sm text-accent">{phoneState.error}</p>}
          <button disabled={phonePending} className="btn-dark w-full">{phonePending ? "…" : phoneState?.step === "code" ? t("verifySignIn") : t("textMeCode")}</button>
        </form>
      )}
    </div>
  );
}
