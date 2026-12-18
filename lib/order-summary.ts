/**
 * Small helpers shared by the confirmation page, the order emails and the admin order page.
 * Pure functions only (no database), so they run anywhere.
 */

/** The order number customers and staff see: the 7-digit order number (falls back to the id's first 8 characters). */
export function orderReference(order: { id: string; orderNumber?: number | null }): string {
  return order.orderNumber ? String(order.orderNumber) : order.id.slice(0, 8).toUpperCase();
}

/**
 * Splits an order's total into items, discount and delivery charge. The order stores only the
 * total payable (`subtotal`) and the discount, so the delivery charge is total − items + discount.
 */
export function orderTotals(
  order: { subtotal: string; discountAmount?: string | null },
  items: { price: string; quantity: number }[]
) {
  const itemsTotal = items.reduce((sum, i) => sum + parseFloat(i.price) * i.quantity, 0);
  const discount = parseFloat(order.discountAmount ?? "0") || 0;
  const total = parseFloat(order.subtotal);
  const deliveryFee = Math.max(0, Math.round((total - itemsTotal + discount) * 100) / 100);
  return { itemsTotal, discount, deliveryFee, total };
}

/** "Kajang (43000)" from the stored "Kajang (43000) · delivery RM 50.00". */
export function deliveryAreaName(deliveryArea: string | null | undefined): string | null {
  return deliveryArea ? deliveryArea.split(" · ")[0] : null;
}

export function isPickup(order: { fulfillment?: string | null }): boolean {
  return order.fulfillment === "pickup";
}
