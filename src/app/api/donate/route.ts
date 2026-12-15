import { NextRequest, NextResponse } from "next/server"
import { isCheckoutSessionId } from "@/lib/finance/checkout-result"
import {
  createDonationCheckout,
  getDonationCheckoutSessionStatus,
} from "@/lib/finance/checkout"

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id")

  const headers = {
    "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow",
  }
  if (!isCheckoutSessionId(sessionId)) {
    return NextResponse.json(
      { error: "Session Stripe invalide." },
      { status: 400, headers },
    )
  }

  let status
  try {
    status = await getDonationCheckoutSessionStatus(sessionId)
  } catch {
    return NextResponse.json(
      { error: "La vérification est temporairement indisponible." },
      { status: 503, headers },
    )
  }

  if (!status) {
    return NextResponse.json(
      { error: "Session Stripe introuvable." },
      { status: 404, headers },
    )
  }

  return NextResponse.json(status, { headers })
}

export async function POST(request: NextRequest) {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "La requete de don est invalide." },
      { status: 400 },
    )
  }

  try {
    const result = await createDonationCheckout(
      typeof body === "object" && body !== null ? body : {},
      request,
    )

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      )
    }

    return NextResponse.json({
      url: result.url,
      checkoutId: result.checkoutId,
      amountLabel: result.amountLabel,
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Impossible de creer la session de paiement."

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
