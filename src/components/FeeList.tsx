import { fee, price, priceNote } from "@/lib/fees";

/**
 * A short list of fees, read from the register by id. A page names which fees
 * it wants; it never types a figure.
 */
export default function FeeList({ ids, anchors = false }: { ids: string[]; anchors?: boolean }) {
  return (
    <ul>
      {ids.map((id) => {
        const item = fee(id);
        const note = priceNote(item);
        return (
          // On a phone the fee sits under the name. Side by side, a fee with a second line took the
          // whole row and squeezed the name to one letter per line.
          <li key={id} id={anchors ? id : undefined} className="row scroll-mt-32 flex-col !items-start !gap-2 sm:flex-row sm:!items-center sm:!gap-4">
            <span className="min-w-0 sm:flex-1">
              <span className="row-title">
                {item.name}
                {item.featured && <span className="ml-2 align-middle text-[0.68rem] font-bold uppercase tracking-[0.16em] text-gold-600">Most chosen</span>}
              </span>
              {item.line && <span className="row-sub">{item.line}</span>}
            </span>
            <span className="sm:shrink-0 sm:text-right">
              <span className="block font-serif text-[1.55rem] leading-none">{price(item)}</span>
              {note && <span className="row-sub !mt-1.5 text-sm">{note}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
