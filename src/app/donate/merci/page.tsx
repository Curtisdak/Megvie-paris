import type { Metadata } from "next"
import { DonationConfirmation } from "@/components/donation/donation-confirmation"
import { isCheckoutSessionId } from "@/lib/finance/checkout-result"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Confirmation de votre don",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function DonationThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[]; status?: string }>
}) {
  const params = await searchParams
  return (
    <div className="app-page">
      <DonationConfirmation
        sessionId={
          isCheckoutSessionId(params.session_id) ? params.session_id : null
        }
        canceled={params.status === "cancel"}
      />
    </div>
  )
}
