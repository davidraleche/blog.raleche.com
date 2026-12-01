import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/messages";
import { getUser, safeNext } from "@/lib/auth";
import { SignInForms } from "./SignInForms";
import { smsEnabled } from "@/lib/sms";
import { NewsletterForm } from "@/components/NewsletterForm";

export const metadata = { title: "Sign in", robots: { index: false, follow: true }, alternates: { canonical: "/signin" } };

const ERRORS: Record<string, keyof Messages> = {
  google_not_configured: "googleNotConfigured",
  google_state: "googleState",
  google_token: "googleToken",
  google_profile: "googleProfile",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const dest = safeNext(next);
  if (await getUser()) redirect(dest);
  const { t } = await getI18n();
  return (
    <div className="mx-auto grid max-w-5xl gap-x-12 gap-y-8 px-4 py-10 md:grid-cols-2 md:grid-rows-[auto_1fr] md:py-14">
      <div>
        <p className="kicker">{t("welcome")}</p>
        <h1 className="hed mt-3 text-5xl sm:text-6xl">{t("signInTitle")}</h1>
        <p className="mt-4 font-serif text-xl text-ink/70">{t("signInText")}</p>
      </div>
      <div className="md:col-start-2 md:row-span-2 md:row-start-1">
        {error && ERRORS[error] && <p className="mb-4 border-l-4 border-accent bg-accent/5 px-4 py-3 text-sm">{t(ERRORS[error])}</p>}
        <SignInForms next={dest} googleEnabled={!!process.env.GOOGLE_CLIENT_ID} phoneEnabled={smsEnabled() || process.env.NODE_ENV !== "production"} />
        {/* Not ready for an account: the free newsletter instead, so the visit isn't lost. */}
        <div className="mt-10 border-t-2 border-ink pt-6">
          <p className="font-display text-2xl font-extrabold uppercase">{t("wheelNewsletterTitle")}</p>
          <p className="mb-4 mt-1 font-serif text-base text-ink/70">{t("wheelNewsletterDek")}</p>
          <NewsletterForm source="signin" compact />
        </div>
      </div>
      <div className="md:col-start-1 md:row-start-2">
        {/* Why join: what a free account gives, so a hesitant visitor has a reason to sign up. */}
        <div className="border-[3px] border-ink bg-terminal-amber/15 p-5 shadow-[6px_6px_0_#f5a623]">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em]">{t("signInPerksTitle")}</p>
          <ul className="mt-3 space-y-2 font-serif text-lg">
            {(["signInPerk1", "signInPerk2", "signInPerk3", "signInPerk4"] as const).map((k) => (
              <li key={k} className="flex gap-3"><span aria-hidden className="font-bold text-accent">✓</span>{t(k)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
