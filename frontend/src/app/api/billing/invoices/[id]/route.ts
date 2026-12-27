import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { escapeHtml } from "@/lib/server/security";
import { loadServerDb } from "@/lib/server/store";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = loadServerDb();
  const inv = db.invoices.find((i) => i.id === id || i.invoice_number === id);
  if (!inv) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }
  if (auth.user.role !== "admin" && inv.user_id !== auth.user.id) {
    return NextResponse.json(
      { error: "Forbidden: cannot view another account's invoice." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  if (searchParams.get("format") === "html") {
    const safeInvNum = escapeHtml(inv.invoice_number);
    const safeOrderId = escapeHtml(inv.order_id);
    const safeCustomer = escapeHtml(inv.customer_name);
    const safeType = escapeHtml(inv.customer_type);
    const safeStatus = escapeHtml(inv.status.toUpperCase());
    const safeLineItem = escapeHtml(inv.line_item);
    const safeDate = escapeHtml(inv.issued_at.slice(0, 10));

    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Invoice ${safeInvNum}</title>
<style>body{font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;color:#1f3038;padding:24px}h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border-bottom:1px solid #d5dfe3;text-align:left}.badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#ecf0f2;font-size:12px;font-weight:600}</style>
</head><body>
<h1>Career Ecosystem Tax Invoice</h1>
<p><span class="badge">${inv.is_sandbox ? "SANDBOX / NON-TAX TEST RECEIPT" : "VERIFIED INVOICE"}</span> &nbsp; Status: <strong>${safeStatus}</strong></p>
<p><strong>Invoice #:</strong> ${safeInvNum}<br><strong>Order Ref:</strong> ${safeOrderId}<br><strong>Billed To:</strong> ${safeCustomer} (${safeType})<br><strong>Issued:</strong> ${safeDate}</p>
<table>
  <thead><tr><th>Description</th><th style="text-align:right">Amount (INR)</th></tr></thead>
  <tbody>
    <tr><td>${safeLineItem}</td><td style="text-align:right">₹${inv.subtotal_inr.toLocaleString("en-IN")}</td></tr>
    <tr><td>GST (${inv.gst_rate_pct}%)</td><td style="text-align:right">₹${inv.gst_inr.toLocaleString("en-IN")}</td></tr>
    <tr><th>Total</th><th style="text-align:right">₹${inv.total_inr.toLocaleString("en-IN")}</th></tr>
  </tbody>
</table>
<p style="margin-top:24px;font-size:12px;color:#5d6b72">Career Ecosystem stores only payment provider reference IDs and never stores raw card, CVV, or bank credentials.</p>
</body></html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `inline; filename="${safeInvNum}.html"`,
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.json({ invoice: inv });
}
