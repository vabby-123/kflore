"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { recordPartialPayment } from "@/lib/actions/payments-admin";

/** For when the customer paid only part of the total: record what really arrived. */
export function RecordPaymentForm({ id, total, paid }: { id: string; total: number; paid: number }) {
  const [amount, setAmount] = useState(paid > 0 ? paid.toFixed(2) : "");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          try {
            const res = await recordPartialPayment(id, parseFloat(amount));
            toast.success(res.settled ? "Fully paid: order confirmed" : `Saved. RM${res.balance.toFixed(2)} still to pay; the customer was emailed.`);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Couldn't save this payment");
          }
        });
      }}
    >
      <label className="flex flex-col gap-1 text-xs uppercase tracking-label text-taupe">
        Total received so far (RM)
        <input
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          max={total}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={`e.g. ${Math.max(1, Math.floor(total / 2))}`}
          className="focus-ring h-10 w-40 border border-taupe/40 bg-white px-3 text-sm normal-case tracking-normal text-soft-black"
          required
        />
      </label>
      <Button type="submit" size="sm" variant="secondary" disabled={pending || !amount}>
        {pending ? "Saving…" : "Save amount"}
      </Button>
    </form>
  );
}
