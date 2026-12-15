"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  CircleCheck,
  Clock3,
  CircleAlert,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Mail,
  RotateCcw,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  checkoutConfirmationState,
  readCheckoutStatus,
  type CheckoutSessionStatus,
} from "@/lib/finance/checkout-result"

const messages = {
  checking: {
    title: "Vérification de votre paiement",
    description: "Un instant, nous récupérons la confirmation de votre don.",
  },
  confirmed: {
    title: "Merci pour votre générosité !",
    description:
      "Votre paiement a bien été confirmé. Merci de soutenir la mission MegVie Paris.",
  },
  processing: {
    title: "Confirmation en cours",
    description:
      "La confirmation de votre paiement n'est pas encore disponible. Cela peut prendre quelques instants.",
  },
  open: {
    title: "Paiement non finalisé",
    description: "Ce paiement n'a pas encore été confirmé.",
  },
  expired: {
    title: "Cette session a expiré",
    description: "Aucun paiement n'a été confirmé pour cette session.",
  },
  canceled: {
    title: "Paiement interrompu",
    description:
      "Vous avez quitté le paiement. Vous pouvez revenir aux dons quand vous le souhaitez.",
  },
  unconfirmed: {
    title: "Paiement non confirmé",
    description:
      "Ce paiement ne peut pas être confirmé. Contactez-nous si vous avez été débité.",
  },
  refunded: {
    title: "Paiement remboursé",
    description: "Un remboursement a été enregistré pour cette transaction.",
  },
  invalid: {
    title: "Confirmation indisponible",
    description:
      "La référence du paiement est absente ou introuvable. Si vous avez déjà payé, ne recommencez pas : contactez-nous pour retrouver votre don.",
  },
  error: {
    title: "Vérification momentanément indisponible",
    description:
      "Cela ne signifie pas que votre paiement a échoué. Vérifiez à nouveau ou contactez-nous avant de recommencer un paiement.",
  },
}

export function DonationConfirmation({
  sessionId,
  canceled,
}: {
  sessionId: string | null
  canceled: boolean
}) {
  const [data, setData] = useState<CheckoutSessionStatus | null>(null)
  const [failure, setFailure] = useState<"invalid" | "error" | null>(null)
  const [busy, setBusy] = useState(Boolean(sessionId))
  const [retry, setRetry] = useState(0)
  const notified = useRef(false)

  useEffect(() => {
    if (!sessionId) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0
    let confirmed = false
    async function check() {
      attempts++
      try {
        const response = await fetch(
          `/api/donate?session_id=${encodeURIComponent(sessionId!)}`,
          {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(15000),
            ]),
          },
        )
        if (controller.signal.aborted) return
        if (response.status === 404 || response.status === 400) {
          setFailure("invalid")
          return
        }
        if (!response.ok) throw new Error("Verification unavailable")
        const result = readCheckoutStatus(await response.json())
        if (!result) throw new Error("Invalid verification response")
        if (controller.signal.aborted) return
        setData(result)
        setFailure(null)
        const state = checkoutConfirmationState(result)
        confirmed = state === "confirmed"
        if (confirmed && !notified.current) {
          notified.current = true
          toast.success("Merci pour votre don !", {
            description: "Votre paiement a bien été confirmé.",
          })
        }
        if (
          attempts < 8 &&
          (state === "processing" ||
            (confirmed &&
              result.ledgerStatus !== "SUCCEEDED" &&
              result.ledgerStatus !== "PARTIALLY_REFUNDED"))
        ) {
          timer = setTimeout(check, 2500)
        }
      } catch {
        if (!controller.signal.aborted && !confirmed) setFailure("error")
      } finally {
        if (!controller.signal.aborted) setBusy(false)
      }
    }
    void check()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [sessionId, retry])

  const verifiedState = data ? checkoutConfirmationState(data) : null
  const state =
    verifiedState === "confirmed"
      ? verifiedState
      : (failure ??
        verifiedState ??
        (sessionId ? "checking" : canceled ? "canceled" : "invalid"))
  const message = messages[state]
  const isConfirmed = state === "confirmed"
  const waiting = state === "checking" || state === "processing"
  const Icon = isConfirmed ? CircleCheck : waiting ? Clock3 : CircleAlert
  const amount =
    data?.amountTotal != null && data.currency
      ? new Intl.NumberFormat("fr-FR", {
          style: "currency",
          currency: data.currency.toUpperCase(),
        }).format(data.amountTotal / 100)
      : null

  return (
    <main className="mx-auto w-full max-w-xl py-6 sm:py-12" aria-busy={busy}>
      <div
        className={`mb-6 grid size-16 place-items-center rounded-full ${isConfirmed ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : waiting ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}
      >
        <Icon className="size-8" aria-hidden />
      </div>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="space-y-3"
      >
        <p className="text-xs font-semibold uppercase text-muted-foreground">
          MegVie Paris · Votre don
        </p>
        <h1 className="text-balance text-2xl font-semibold leading-tight sm:text-3xl">
          {message.title}
        </h1>
        <p className="text-sm leading-7 text-muted-foreground">
          {message.description}
        </p>
      </div>
      {amount && (
        <dl className="mt-7 flex flex-wrap items-center justify-between gap-3 border-y border-border py-5">
          <dt className="text-sm text-muted-foreground">Montant du paiement</dt>
          <dd className="text-2xl font-semibold tabular-nums">{amount}</dd>
        </dl>
      )}
      {isConfirmed &&
        data?.ledgerStatus !== "SUCCEEDED" &&
        data?.ledgerStatus !== "PARTIALLY_REFUNDED" && (
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Votre don apparaîtra bientôt dans votre historique.
          </p>
        )}
      {data?.ledgerStatus === "PARTIALLY_REFUNDED" && (
        <p className="mt-4 text-sm text-muted-foreground">
          Un remboursement partiel a été enregistré pour ce don.
        </p>
      )}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button asChild className="min-h-12">
          <Link href="/">
            <ArrowLeft className="size-4" aria-hidden />
            Retour à l&apos;accueil
          </Link>
        </Button>
        {sessionId &&
          ![
            "refunded",
            "invalid",
            "canceled",
            "expired",
            "unconfirmed",
          ].includes(state) && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="min-h-12"
              onClick={() => {
                setBusy(true)
                setFailure(null)
                setRetry((value) => value + 1)
              }}
            >
              {busy ? (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
              ) : (
                <RotateCcw className="size-4" aria-hidden />
              )}
              Vérifier à nouveau
            </Button>
          )}
        {["canceled", "expired"].includes(state) && (
          <Button asChild variant="outline" className="min-h-12">
            <Link href="/donate">
              Retour aux dons
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        )}
      </div>
      <Link
        href="/contact"
        className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <Mail className="size-4" aria-hidden />
        Une question sur votre don ?
      </Link>
    </main>
  )
}
