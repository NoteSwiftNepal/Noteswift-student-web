"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Receipt } from "lucide-react";
import { getMyPayments, downloadInvoice, downloadReceipt, type Payment } from "@/api/student/payments";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/inline-error";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

// The student's successful payments, each with its breakdown, its tax invoice
// and, once it has been recorded in the accounts (R83), its PDF receipt.

const METHOD_LABELS: Record<string, string> = { fonepay: "Fonepay", "esewa-gateway": "eSewa", connectips: "connectIPS", cash: "Cash", "esewa-personal": "eSewa", "bank-transfer": "Bank transfer", other: "Other" };

const money = (n: number) => `Rs. ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Older payments have a receipt and no invoice; new ones have an invoice at once and a receipt later.
const receiptReady = (p: Payment) => !p.receiptPending;

function useReceiptDownload() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const download = async (p: Payment, kind: "receipt" | "invoice" = receiptReady(p) ? "receipt" : "invoice") => {
    setDownloadingId(`${p._id}:${kind}`);
    try {
      await (kind === "receipt" ? downloadReceipt(p) : downloadInvoice(p));
    } catch {
      toast({ title: kind === "receipt" ? "Couldn't download the receipt" : "Couldn't download the invoice", description: "Please try again.", variant: "destructive" });
    } finally {
      setDownloadingId(null);
    }
  };
  const busy = (p: Payment, kind?: "receipt" | "invoice") => (kind ? downloadingId === `${p._id}:${kind}` : !!downloadingId?.startsWith(`${p._id}:`));
  return { busy, download };
}

export default function PaymentsPage() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["my-payments"], queryFn: getMyPayments });
  const [selected, setSelected] = useState<Payment | null>(null);
  const { busy, download } = useReceiptDownload();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Payments</h1>
        <p className="text-sm text-muted-foreground">Your successful course payments and receipts.</p>
      </div>

      {isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <InlineError message="Couldn't load your payments." onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Receipt className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No payments yet</p>
            <p className="text-xs text-muted-foreground">Courses you buy will appear here with their receipts.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((p) => (
            <Card key={p._id} className="cursor-pointer transition-colors hover:border-primary" onClick={() => setSelected(p)}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-green-500/10 text-green-600">
                  <Receipt className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{p.courseTitle}</p>
                  <p className="text-xs text-muted-foreground">
                    {dateTime(p.paidAt)} · {METHOD_LABELS[p.paymentMethod] || p.paymentMethod}
                    {p.receiptNumber ? ` · ${p.receiptNumber}` : ""}
                  </p>
                  {p.receiptPending && <p className="text-xs text-muted-foreground">Receipt being prepared</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold text-foreground">{money(p.amount)}</p>
                  <p className="text-xs font-medium text-green-600">Paid</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={receiptReady(p) ? "Download receipt" : "Download tax invoice"}
                  disabled={busy(p) || (!receiptReady(p) && !p.invoiceNumber)}
                  onClick={(e) => {
                    e.stopPropagation();
                    void download(p);
                  }}
                >
                  {busy(p) ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.courseTitle}</DialogTitle>
                <DialogDescription>
                  Paid {dateTime(selected.paidAt)} with {METHOD_LABELS[selected.paymentMethod] || selected.paymentMethod}
                </DialogDescription>
              </DialogHeader>
              <PaymentBreakdown payment={selected} />
              <div className="space-y-1 text-xs text-muted-foreground">
                {selected.invoiceNumber && <p>Invoice no: {selected.invoiceNumber}</p>}
                {selected.receiptNumber && <p>Receipt no: {selected.receiptNumber}</p>}
                {selected.reference && <p className="break-all">Reference: {selected.reference}</p>}
              </div>
              {selected.invoiceNumber && (
                <Button type="button" variant={receiptReady(selected) ? "outline" : "default"} className="w-full gap-2" disabled={busy(selected, "invoice")} onClick={() => void download(selected, "invoice")}>
                  {busy(selected, "invoice") ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                  Download tax invoice
                </Button>
              )}
              {receiptReady(selected) ? (
                <Button type="button" className="w-full gap-2" disabled={busy(selected, "receipt")} onClick={() => void download(selected, "receipt")}>
                  {busy(selected, "receipt") ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                  Download PDF receipt
                </Button>
              ) : (
                <p className="text-center text-xs text-muted-foreground">Your receipt is being prepared. It will be ready here once your payment is recorded in our accounts.</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaymentBreakdown({ payment }: { payment: Payment }) {
  const p = payment.pricing;
  const row = (label: string, value: string, opts: { muted?: boolean; strong?: boolean; accent?: boolean } = {}) => (
    <div className={`flex justify-between gap-3 text-sm ${opts.strong ? "font-semibold" : ""}`}>
      <span className={opts.muted ? "text-muted-foreground" : "text-foreground"}>{label}</span>
      <span className={opts.accent ? "text-green-700" : "text-foreground"}>{value}</span>
    </div>
  );
  if (!p) return <div className="rounded-lg border p-3">{row("Total paid", money(payment.amount), { strong: true })}</div>;
  return (
    <div className="space-y-2 rounded-lg border p-3">
      {row("Subtotal", money(p.listPrice))}
      {p.courseDiscountAmount > 0 && row(`Discount (${p.courseDiscountPercent}%)`, `− ${money(p.courseDiscountAmount)}`, { accent: true })}
      {p.codeDiscountAmount > 0 && row(`Promo code ${p.discountCode ?? ""} (${p.codeDiscountPercent}%)`, `− ${money(p.codeDiscountAmount)}`, { accent: true })}
      {row("Taxable amount", money(p.taxableAmount), { muted: true })}
      {row(`VAT (${p.vatRate}%)`, money(p.vatAmount), { muted: true })}
      <div className="border-t border-border" />
      {row("Total paid", money(payment.amount), { strong: true })}
      <p className="text-xs text-muted-foreground">Prices include VAT.</p>
    </div>
  );
}
