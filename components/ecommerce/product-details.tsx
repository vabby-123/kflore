import { ChevronDown } from "lucide-react";
import { flowerNotes } from "@/lib/flower-guide";

function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group/section border-b border-taupe/20">
      <summary className="focus-ring flex cursor-pointer list-none items-center justify-between py-4 text-xs font-medium uppercase tracking-label text-soft-black [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 text-taupe transition-transform group-open/section:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-5 text-sm leading-relaxed text-soft-black/80">{children}</div>
    </details>
  );
}

const bulletList = "flex list-disc flex-col gap-1.5 pl-5";

/**
 * The expandable information under the order panel: description, flower notes, size guide, what's
 * included, care, ordering, delivery and substitutions. Native <details>, so it needs no client JavaScript.
 */
export function ProductDetails({
  description,
  attributes,
  delivery,
  flowerType,
  sizes,
}: {
  description?: string | null;
  attributes: { label: string; value?: string | null }[];
  delivery: { areas: string; orderCutOffTime?: string | null; charges?: string | null };
  flowerType?: string | null;
  /** Size names offered for this product. */
  sizes: string[];
}) {
  const shown = attributes.filter((a) => a.value);
  const notes = flowerNotes(flowerType);

  return (
    <div className="flex flex-col border-t border-taupe/20">
      <Section title="Description" open>
        {description && <p className="whitespace-pre-line">{description}</p>}
        {shown.length > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-4">
            {shown.map((a) => (
              <div key={a.label}>
                <dt className="text-xs uppercase tracking-label text-taupe">{a.label}</dt>
                <dd className="text-soft-black">{a.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      {notes.length > 0 && (
        <Section title="The flowers & their meaning">
          <dl className="flex flex-col gap-4">
            {notes.map((n) => (
              <div key={n.name}>
                <dt className="font-medium text-soft-black">{n.name}</dt>
                <dd>{n.meaning}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {sizes.length > 1 && (
        <Section title="Size guide">
          <dl className="grid grid-cols-[3rem_1fr] gap-y-2">
            {sizes.includes("R") && (
              <>
                <dt className="font-medium text-soft-black">R</dt>
                <dd>Our classic size, as a thoughtful gift for birthdays, thank-yous and everyday moments.</dd>
              </>
            )}
            {sizes.includes("M") && (
              <>
                <dt className="font-medium text-soft-black">M</dt>
                <dd>Fuller, with more blooms, for anniversaries, proposals and when you want a bigger impression.</dd>
              </>
            )}
          </dl>
          <p className="mt-3 text-xs text-taupe">Not sure which to pick? Message us on WhatsApp and we&rsquo;ll help you choose.</p>
        </Section>
      )}

      <Section title="What's included">
        <ul className={bulletList}>
          <li>Fresh flowers, hand-arranged by our florists on the day of delivery</li>
          <li>Wrapping or presentation in the style pictured</li>
          <li>Your personal message card, if you add one</li>
        </ul>
      </Section>

      <Section title="Flower care">
        <ul className={bulletList}>
          <li>Trim the stems at an angle and place in clean water as soon as you can</li>
          <li>For box arrangements, add a little water to the centre each day</li>
          <li>Keep away from direct sun, heat and fans; a cool spot helps them last</li>
          <li>Change the water every one to two days and remove wilted blooms</li>
          {notes.map((n) => (
            <li key={n.name}>
              <span className="font-medium text-soft-black">{n.name}:</span> {n.care}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="How to order">
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          <li>Choose your size, delivery date and preferred time</li>
          <li>Add your delivery area and a message for the card</li>
          <li>Add to cart, then enter your details and the recipient&rsquo;s details at checkout</li>
          <li>Pay by DuitNow QR, TNG eWallet or bank transfer</li>
          <li>Send us your payment receipt on WhatsApp so we can confirm your order</li>
        </ol>
      </Section>

      <Section title="Delivery information">
        <ul className={bulletList}>
          <li>Delivery area: {delivery.areas}</li>
          <li>For same-day delivery, kindly order by 1:00PM</li>
          <li>Delivery times: morning 10am – 12pm, afternoon 2pm – 5pm, evening 6pm – 8pm (no morning slot for same-day orders)</li>
          <li>Sending a surprise? Tick the surprise delivery option at checkout</li>
          {delivery.orderCutOffTime && <li>Order cut-off: {delivery.orderCutOffTime}</li>}
          {delivery.charges && <li>Delivery charges: {delivery.charges}</li>}
          <li>Choose your date and preferred time above; we confirm timing on WhatsApp</li>
        </ul>
      </Section>

      <Section title="Freshness & substitutions">
        <p>
          Flowers are seasonal and each arrangement is made by hand, so yours may differ slightly from the photo. If a bloom isn&rsquo;t
          available, we use one of similar style, colour and value, and contact you first about any significant change.
        </p>
      </Section>
    </div>
  );
}
