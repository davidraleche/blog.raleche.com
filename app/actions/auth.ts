"use server";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword, upsertUser, safeNext } from "@/lib/auth";
import { normalizePhone, sendOtp, smsEnabled, verifyOtp } from "@/lib/sms";
import { checkSignupBot } from "@/lib/bot-guard";

export type AuthState = { error?: string; step?: "code"; phone?: string; devHint?: string } | null;

/** One form for both sign in and sign up: unknown email = new account. */
export async function emailAuth(_: AuthState, form: FormData): Promise<AuthState> {
  const { t, locale } = await getI18n();
  const parsed = z.object({ email: z.string().email(t("invalidEmail")), password: z.string().min(8, t("passwordMin")) })
    .safeParse({ email: String(form.get("email") ?? "").trim().toLowerCase(), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  let userId: string;
  if (existing) {
    if (!existing.passwordHash) return { error: t("usesOtherSignIn") };
    if (!(await verifyPassword(password, existing.passwordHash))) return { error: t("wrongPassword") };
    userId = existing.id;
    await db.user.update({ where: { id: userId }, data: { lastSeenAt: new Date() } });
  } else {
    // New account: bots and floods are refused (signing in to an existing account is not affected).
    const bot = await checkSignupBot(form, "signup");
    if (bot) return { error: t("signupSlowDown") };
    const user = await upsertUser({ email }, { passwordHash: await hashPassword(password), name: String(form.get("name") ?? "") || undefined });
    userId = user.id;
    await db.user.update({ where: { id: userId }, data: { language: locale } });
    if (form.get("newsletter") === "on") await db.subscriber.upsert({ where: { email }, create: { email, source: "signup", language: locale }, update: { status: "subscribed", language: locale } });
  }
  await createSession(userId);
  redirect(safeNext(String(form.get("next") ?? "")));
}

/** Phone sign-in is switched off; set to true (and show the tab in SignInForms) to bring it back. */
const PHONE_SIGNIN = false;

export async function phoneAuth(_: AuthState, form: FormData): Promise<AuthState> {
  if (!PHONE_SIGNIN) return { error: "Phone sign-in is turned off. Use Google or email." };
  const { t } = await getI18n();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { error: t("invalidPhone") };
  const code = String(form.get("code") ?? "").trim();

  if (!code) {
    // In production without Twilio no text can be sent, so refuse instead of waiting for a code that never comes.
    if (!smsEnabled() && process.env.NODE_ENV === "production") return { error: "Phone sign-in isn't available yet. Use Google or email." };
    try {
      const r = await sendOtp(phone);
      return { step: "code", phone, devHint: r.dev ? t("smsDevHint") : undefined };
    } catch (e) {
      console.error(`[phone-auth] could not send code: ${(e as Error).message}`);
      return { error: (e as Error).message };
    }
  }
  if (!(await verifyOtp(phone, code))) { console.warn(`[phone-auth] wrong or expired code for ${phone.slice(0, 5)}***`); return { step: "code", phone, error: t("codeWrong") }; }
  console.log(`[phone-auth] code accepted for ${phone.slice(0, 5)}***`);
  const user = await upsertUser({ phone });
  await createSession(user.id);
  console.log(`[phone-auth] session created for user ${user.id}`);
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
