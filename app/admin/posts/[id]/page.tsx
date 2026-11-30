import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageTitle, Flash, Panel } from "@/components/admin/ui";
import { PostEditor } from "@/components/admin/PostEditor";
import { deletePost } from "../../actions";
import { loadOffers } from "@/lib/offers";
import { rematchOffers, removeOffers, setOffersLive } from "./offer-actions";

export default async function EditPost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; offers?: string }> }) {
  const [{ id }, { saved, offers: offersMsg }] = await Promise.all([params, searchParams]);
  const [post, categories] = await Promise.all([db.post.findUnique({ where: { id } }), db.category.findMany({ orderBy: { sortOrder: "asc" } })]);
  if (!post) notFound();
  const [offers, live] = await Promise.all([loadOffers(post.slug), db.setting.findUnique({ where: { key: "offersLive" } }).then((r) => r?.value === "1")]);
  return (
    <div>
      <PageTitle title="Edit post" sub={`${post.views} views · updated ${post.updatedAt.toLocaleString()}`}>
        <Link href={`/story/${post.slug}`} target="_blank" className="term-btn-ghost">View ↗</Link>
        <form action={deletePost}><input type="hidden" name="id" value={post.id} /><button className="term-btn-danger">Delete</button></form>
      </PageTitle>
      {saved && <Flash>Saved.</Flash>}
      <PostEditor post={post} categories={categories} />
      <div id="offers" className="mt-6 scroll-mt-4">
        <Panel
          title="Put this to work · services from the Tech Team Strategy advisor agent (A2A)"
          right={<span className={`font-mono text-[10px] uppercase tracking-widest ${live ? "text-terminal-up" : "text-terminal-amber"}`}>{live ? "Shown to readers" : "Admin preview only"}</span>}
        >
          {offersMsg && <Flash>{{ matched: "Matched again.", removed: "Removed from this story.", live: "Boxes are now shown to every reader.", preview: "Boxes are now shown only to you." }[offersMsg] ?? `Advisor agent: ${offersMsg}`}</Flash>}
          {!offers ? (
            <p className="font-mono text-xs text-terminal-dim">Not matched yet. New stories are matched when they are prepared.</p>
          ) : offers.services.length === 0 ? (
            <p className="font-mono text-xs text-terminal-dim">The agent found no service that fits this story, so no box is shown. Matched {new Date(offers.at).toLocaleString()}.</p>
          ) : (
            <table className="term-table"><tbody>
              {offers.services.map((o) => (
                <tr key={o.id}><td className="text-slate-100"><a href={o.url} target="_blank" className="hover:text-terminal-amber">{o.name} ↗</a><p className="text-terminal-dim">{o.why}</p></td><td className="whitespace-nowrap text-right">{o.priceText}</td></tr>
              ))}
            </tbody></table>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={rematchOffers}><input type="hidden" name="id" value={post.id} /><button className="term-btn-ghost">{offers ? "Match again" : "Match now"}</button></form>
            {offers && <form action={removeOffers}><input type="hidden" name="id" value={post.id} /><button className="term-btn-ghost">Remove from this story</button></form>}
            <form action={setOffersLive}><input type="hidden" name="id" value={post.id} /><input type="hidden" name="live" value={live ? "0" : "1"} /><button className="term-btn-ghost">{live ? "Hide all boxes from readers" : "Show boxes to readers (all stories)"}</button></form>
          </div>
        </Panel>
      </div>
    </div>
  );
}
