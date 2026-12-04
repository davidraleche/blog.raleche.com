// What the homepage welcome guide offers after asking a visitor's name, and where each choice leads. Safe in browser code.
export const INTRO_OPTIONS = [
  { key: "ai", label: "Understand AI", dek: "What the builders say about where AI is going", href: "/tag/ai" },
  { key: "leaders", label: "Follow tech leaders", dek: "Founders and CEOs, in their own words", href: "/speakers" },
  { key: "money", label: "Make money with AI", dek: "Pay, startups, deals and revenue", href: "/search?q=money" },
  { key: "books", label: "Great books", dek: "What tech leaders read and recommend", href: "/books" },
  { key: "words", label: "AI words, explained", dek: "Agentic, evals, moat… in plain English", href: "/vocabulary" },
  { key: "today", label: "Just today's news", dek: "The newest stories", href: "/today" },
] as const;

export type IntroKey = (typeof INTRO_OPTIONS)[number]["key"];
export const introOption = (k: string | null | undefined) => INTRO_OPTIONS.find((o) => o.key === k);
