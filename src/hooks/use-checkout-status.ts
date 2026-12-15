"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"

export function useCheckoutStatus() {
  const searchParams = useSearchParams()
  const router = useRouter()
  useEffect(() => {
    const sessionId = searchParams.get("session_id")
    const status =
      searchParams.get("status") ?? searchParams.get("checkout_status")
    if (!sessionId && !status) return
    const query = new URLSearchParams()
    if (sessionId) query.set("session_id", sessionId)
    else if (status === "cancel" || status === "canceled")
      query.set("status", "cancel")
    router.replace(`/donate/merci${query.size ? `?${query}` : ""}`)
  }, [router, searchParams])
}
