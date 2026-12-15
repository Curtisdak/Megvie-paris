export type CheckoutSessionStatus = {
  status: string | null
  paymentStatus: string | null
  amountTotal: number | null
  currency: string | null
  ledgerStatus: string | null
}

export function isCheckoutSessionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^cs_(?:live_|test_)?[a-zA-Z0-9]{8,250}$/.test(value)
  )
}

export function checkoutConfirmationState(data: CheckoutSessionStatus) {
  if (data.ledgerStatus === "REFUNDED") return "refunded"
  if (["FAILED", "CANCELLED", "DISPUTED"].includes(data.ledgerStatus ?? ""))
    return "unconfirmed"
  if (
    data.paymentStatus === "paid" ||
    data.ledgerStatus === "SUCCEEDED" ||
    data.ledgerStatus === "PARTIALLY_REFUNDED"
  )
    return "confirmed"
  if (data.status?.toLowerCase() === "expired") return "expired"
  if (data.status?.toLowerCase() === "open") return "open"
  return "processing"
}

export function readCheckoutStatus(
  value: unknown,
): CheckoutSessionStatus | null {
  if (!value || typeof value !== "object") return null
  const data = value as Record<string, unknown>
  for (const field of ["status", "paymentStatus", "currency", "ledgerStatus"]) {
    if (
      data[field] !== null &&
      (typeof data[field] !== "string" || (data[field] as string).length > 40)
    )
      return null
  }
  if (
    data.amountTotal !== null &&
    (!Number.isSafeInteger(data.amountTotal) ||
      (data.amountTotal as number) < 0)
  )
    return null
  if (data.currency !== null && !/^[a-zA-Z]{3}$/.test(data.currency as string))
    return null
  return data as CheckoutSessionStatus
}
