import { NextResponse, type NextRequest } from "next/server";
import { getBillingProvider, type BillingProvider } from "@/lib/billing";
import { processBillingWebhookEvent } from "@/features/billing/webhooks";

/**
 * Handles incoming billing webhooks, verifying the signature against the raw body.
 */
export async function handleBillingWebhookRequest(
  req: NextRequest,
  providerOverride?: BillingProvider
) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing webhook signature" },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  const provider = providerOverride ?? getBillingProvider();

  let event;
  try {
    event = provider.verifyWebhook(rawBody, signature);
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 }
    );
  }

  const result = await processBillingWebhookEvent(event, provider);
  if (result.status === "failed") {
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true, status: result.status });
}

export async function POST(req: NextRequest) {
  return handleBillingWebhookRequest(req);
}
