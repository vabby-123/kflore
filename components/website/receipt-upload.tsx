"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * "Confirm payment" box on the order confirmation page: the customer picks a screenshot or PDF of
 * their payment receipt and submits it. Once uploaded, the shop sees it on the order in the admin.
 */
export function ReceiptUpload({ orderId, balance, uploadedAt }: { orderId: string; balance: number; uploadedAt: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "done">(uploadedAt ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState(balance.toFixed(2));

  function choose(f: File | null) {
    setError(null);
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    if (f) setStatus("idle");
  }

  async function submit() {
    if (!file) return;
    const paid = parseFloat(amount);
    if (!Number.isFinite(paid) || paid <= 0) {
      setError("Please enter the amount you paid.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("The file is too large. Please upload one under 8 MB.");
      return;
    }
    setStatus("uploading");
    setError(null);
    const body = new FormData();
    body.set("receipt", file);
    body.set("amount", amount);
    try {
      const res = await fetch(`/api/orders/${orderId}/receipt`, { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Upload failed. Please try again.");
      setStatus(json.partial ? "idle" : "done");
      setFile(null);
      setAmount(json.partial ? Number(json.balance).toFixed(2) : amount);
      router.refresh();
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    }
  }

  return (
    <div className="flex flex-col gap-3 text-left">
      <h2 className="font-serif-display text-lg text-soft-black">Confirm payment</h2>

      {status === "done" && !file ? (
        <div className="flex items-start gap-3 border border-green-600/30 bg-green-50 p-4 text-sm text-soft-black">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-700" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span className="font-medium">Receipt received, thank you.</span>
            <span className="text-taupe">We&rsquo;ll check your payment and confirm your order shortly.</span>
            <button type="button" onClick={() => input.current?.click()} className="focus-ring w-fit text-xs text-burgundy underline underline-offset-4">
              Upload a different receipt
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-taupe">After paying, upload a screenshot or PDF of your payment receipt so we can confirm your order.</p>
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="focus-ring flex h-32 w-32 items-center justify-center overflow-hidden border border-dashed border-taupe/50 bg-white text-taupe hover:border-burgundy hover:text-burgundy"
            aria-label={file ? `Change receipt (${file.name})` : "Choose receipt file"}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
              <img src={preview} alt="Receipt preview" className="h-full w-full object-cover" />
            ) : file ? (
              <span className="px-2 text-center text-xs text-soft-black">{file.name}</span>
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs">
                <Upload className="h-5 w-5" aria-hidden="true" /> Upload receipt
              </span>
            )}
          </button>
          <label className="flex w-full max-w-[12rem] flex-col gap-1 text-xs text-taupe">
            Amount you paid (RM)
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="focus-ring h-10 border border-taupe/40 bg-white px-3 text-sm text-soft-black"
            />
          </label>
          {error && <p className="text-sm text-burgundy">{error}</p>}
          <Button
            type="button"
            onClick={submit}
            disabled={!file || status === "uploading"}
            className="w-full bg-green-700 text-white hover:bg-green-800 sm:w-fit"
          >
            {status === "uploading" ? "UPLOADING…" : "SUBMIT RECEIPT"}
          </Button>
        </>
      )}

      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onChange={(e) => choose(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
