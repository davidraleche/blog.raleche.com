import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { VisitBeacon } from "@/components/VisitBeacon";
import { IntroAgent } from "@/components/IntroAgent";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
      <div aria-hidden className="h-16 md:hidden" />
      <VisitBeacon />
      {/* Signed-out visitors: Explore in the top bar (and phone tab bar) opens the welcome guide. */}
      {!user && <IntroAgent home={false} />}
    </>
  );
}
