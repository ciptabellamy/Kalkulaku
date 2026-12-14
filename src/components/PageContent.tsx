import { PAGES, type PageInfo } from "@/lib/routes";
import type { CreditType } from "@/lib/tabs";

interface PageContentProps {
  page: PageInfo;
  onSelect: (id: CreditType) => void;
}

export default function PageContent({ page, onSelect }: PageContentProps) {
  const others = PAGES.filter((p) => p.id !== page.id);

  return (
    <article className="mt-10 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
      {page.sections.map((section) => (
        <section key={section.heading} className="mt-7 first:mt-0">
          <h2 className="text-xl font-bold tracking-tight text-slate-950">{section.heading}</h2>
          {section.paragraphs.map((text) => (
            <p key={text} className="mt-2 text-sm leading-7 text-slate-600 sm:text-base">
              {text}
            </p>
          ))}
        </section>
      ))}

      {page.guides && page.guides.length > 0 && (
        <nav aria-label="Panduan terkait" className="mt-8 border-t border-slate-100 pt-6">
          <h2 className="text-base font-bold text-slate-900">Panduan terkait</h2>
          <ul className="mt-3 space-y-2">
            {page.guides.map((g) => (
              <li key={g.href}>
                <a href={g.href} className="text-sm font-semibold text-sky-600 underline-offset-2 hover:underline">
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <nav aria-label="Kalkulator lainnya" className="mt-8 border-t border-slate-100 pt-6">
        <h2 className="text-base font-bold text-slate-900">Kalkulator lainnya</h2>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {others.map((p) => (
            <li key={p.id}>
              <a
                href={p.path}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  event.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  onSelect(p.id);
                }}
                className="inline-flex rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
              >
                {p.navLabel}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
