import { SectionHeading } from "@/components/shared/section-heading";
import { CheckoutForm } from "@/components/website/checkout-form";
import { getContactContent } from "@/lib/db/queries";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({ title: "Checkout", description: "Complete your KFLORÉ order.", path: "/checkout" });

export default async function CheckoutPage() {
  const contact = await getContactContent();
  const whatsappNumber = contact.whatsapp || process.env.WHATSAPP_NUMBER || "601160515983";

  return (
    <div className="container-kflore page-section flex flex-col gap-10">
      <SectionHeading eyebrow="CHECKOUT" title="Complete your order" align="left" />
      <CheckoutForm whatsappNumber={whatsappNumber} pickup={{ shopName: contact.businessName || "KFLORÉ", address: contact.address }} />
    </div>
  );
}
