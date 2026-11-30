import { offerHref, type Offer } from "@/lib/offers";

type Labels = { kicker: string; title: string; from: string; see: string; quote: string };

/** "Put this to work": up to three Tech Team Strategy services matched to the story by its advisor agent. */
export function StoryOffers({ offers, whys, slug, labels, preview }: { offers: Offer[]; whys: string[]; slug: string; labels: Labels; preview?: boolean }) {
  if (!offers.length) return null;
  return (
    <section id="put-to-work" className="mt-12 scroll-mt-24 border-[3px] border-ink bg-white p-6 shadow-[6px_6px_0_#111]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="kicker">{labels.kicker}</p>
        {preview && <span className="bg-terminal-amber px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest">Admin preview · hidden from readers</span>}
      </div>
      <p className="hed mt-2 text-3xl">{labels.title}</p>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-ink/50">{labels.from}</p>
      <ul className={`mt-6 grid gap-4 ${offers.length > 1 ? "sm:grid-cols-2" : ""} ${offers.length > 2 ? "lg:grid-cols-3" : ""}`}>
        {offers.map((o, i) => (
          <li key={o.id} className="flex flex-col border-2 border-ink p-4">
            <p className="font-display text-lg font-extrabold leading-tight">{o.name}</p>
            <p className="mt-1 font-mono text-sm font-bold">{o.priceText}</p>
            {o.consultOnly && <p className="font-mono text-[10px] uppercase tracking-widest text-ink/50">{labels.quote}</p>}
            {whys[i] && <p className="mt-3 flex-1 font-serif text-base text-ink/75">{whys[i]}</p>}
            <a href={offerHref(o, slug)} target="_blank" rel="noopener" className="btn-dark mt-4 self-start">{labels.see} →</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
