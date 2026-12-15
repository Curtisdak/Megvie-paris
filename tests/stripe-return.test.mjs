import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { runInNewContext } from "node:vm"
import ts from "typescript"
import { tsImport } from "tsx/esm/api"

const { resolveStripeReturnOrigin } = await tsImport(
  "../src/lib/stripe/return-origin.ts",
  import.meta.url,
)
const results = await tsImport(
  "../src/lib/finance/checkout-result.ts",
  import.meta.url,
)
const { checkoutConfirmationState, isCheckoutSessionId, readCheckoutStatus } =
  results
const publicOrigin = "https://megvieparis.com"
const defaults = { liveMode: true, production: true }
test("real payments cannot return to a phone or private network", () => {
  for (const url of [
    "http://localhost:3000",
    "https://localhost.",
    "https://127.0.0.1",
    "https://192.168.1.2",
    "https://10.2.3.4",
    "https://172.20.1.2",
    "https://[::1]",
    "https://[::ffff:127.0.0.1]",
    "javascript:alert(1)",
    "broken",
  ])
    assert.equal(
      resolveStripeReturnOrigin({
        ...defaults,
        siteUrl: url,
        appUrl: url,
        requestOrigin: "http://localhost:3001",
      }),
      publicOrigin,
      url,
    )
  assert.equal(
    resolveStripeReturnOrigin({
      ...defaults,
      production: false,
      siteUrl: "http://localhost:3000",
    }),
    publicOrigin,
  )
})
test("public origins normalize paths and reject insecure or untrusted return addresses", () => {
  assert.equal(
    resolveStripeReturnOrigin({
      ...defaults,
      siteUrl: publicOrigin + "/donate?status=success",
    }),
    publicOrigin,
  )
  assert.equal(
    resolveStripeReturnOrigin({
      ...defaults,
      siteUrl: "https://user:password@other.example",
      requestOrigin: "https://attacker.example",
    }),
    publicOrigin,
  )
  assert.equal(
    resolveStripeReturnOrigin({ ...defaults, siteUrl: "http://other.example" }),
    publicOrigin,
  )
  assert.equal(
    resolveStripeReturnOrigin({
      ...defaults,
      siteUrl: "http://localhost:3000",
      appUrl: "https://www.megvieparis.com/",
    }),
    "https://www.megvieparis.com",
  )
})
test("test-mode development and previews return to the correct app instance", () => {
  const options = {
    liveMode: false,
    production: false,
    siteUrl: "http://localhost:3000",
  }
  assert.equal(
    resolveStripeReturnOrigin({
      ...options,
      requestOrigin: "http://localhost:3001",
    }),
    "http://localhost:3001",
  )
  assert.equal(
    resolveStripeReturnOrigin({
      ...options,
      requestOrigin: "http://192.168.1.20:3000",
    }),
    "http://192.168.1.20:3000",
  )
  assert.equal(
    resolveStripeReturnOrigin({
      ...options,
      previewUrl: "megvie-preview.vercel.app",
    }),
    "https://megvie-preview.vercel.app",
  )
  assert.equal(
    resolveStripeReturnOrigin({
      ...options,
      requestOrigin: "https://attacker.example",
      production: true,
    }),
    publicOrigin,
  )
})
const paid = {
  status: "complete",
  paymentStatus: "paid",
  amountTotal: 5000,
  currency: "eur",
  ledgerStatus: null,
}
test("confirmation requires verified payment evidence, not just completed checkout", () => {
  assert.equal(checkoutConfirmationState(paid), "confirmed")
  assert.equal(
    checkoutConfirmationState({ ...paid, paymentStatus: "unpaid" }),
    "processing",
  )
  assert.equal(
    checkoutConfirmationState({
      ...paid,
      paymentStatus: null,
      status: "COMPLETED",
      ledgerStatus: "SUCCEEDED",
    }),
    "confirmed",
  )
  assert.equal(
    checkoutConfirmationState({
      ...paid,
      paymentStatus: "unpaid",
      status: "open",
    }),
    "open",
  )
  assert.equal(
    checkoutConfirmationState({
      ...paid,
      paymentStatus: "unpaid",
      status: "expired",
    }),
    "expired",
  )
  assert.equal(
    checkoutConfirmationState({ ...paid, ledgerStatus: "REFUNDED" }),
    "refunded",
  )
  assert.equal(
    checkoutConfirmationState({ ...paid, ledgerStatus: "DISPUTED" }),
    "unconfirmed",
  )
  assert.equal(readCheckoutStatus(paid)?.amountTotal, 5000)
  for (const value of [
    null,
    {},
    "paid",
    { ...paid, amountTotal: -1 },
    { ...paid, currency: "BAD_CURRENCY" },
  ])
    assert.equal(readCheckoutStatus(value), null)
})
const sessionId = "cs_test_ExampleSession123456789"
test("invalid return identifiers are rejected", () => {
  assert.equal(isCheckoutSessionId(sessionId), true)
  for (const value of [
    null,
    [],
    "success",
    "cs_",
    "cs_test_bad?id=1",
    `cs_live_${"a".repeat(251)}`,
  ])
    assert.equal(isCheckoutSessionId(value), false)
})
const compiled = ts.transpileModule(
  readFileSync(
    new URL("../src/lib/finance/checkout.ts", import.meta.url),
    "utf8",
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText
function fixture(checkout, session, fail = false) {
  let calls = 0
  const loaded = { exports: {} }
  runInNewContext(compiled, {
    module: loaded,
    exports: loaded.exports,
    Promise,
    require(id) {
      if (id === "./checkout-result") return results
      if (id === "@/lib/prisma")
        return {
          prisma: { donationCheckout: { findUnique: async () => checkout } },
        }
      if (id === "@/lib/stripe/server")
        return {
          getStripeClient: () => ({
            checkout: {
              sessions: {
                retrieve: async () => {
                  calls++
                  if (fail) throw Error("offline")
                  return session
                },
              },
            },
          }),
        }
      if (id === "@/lib/finance/config") return { DONATION_CURRENCY: "eur" }
      return {}
    },
  })
  return {
    get: () => loaded.exports.getDonationCheckoutSessionStatus(sessionId),
    calls: () => calls,
  }
}
test("unknown sessions never query Stripe or expose a payment", async () => {
  const f = fixture(null, {
    ...paid,
    amount_total: 5000,
    payment_status: "paid",
  })
  assert.equal(await f.get(), null)
  assert.equal(f.calls(), 0)
})
test("a known paid session is confirmed before its webhook arrives", async () => {
  const f = fixture(
    { status: "OPEN", amountCents: 5000, currency: "eur", donations: [] },
    {
      status: "complete",
      payment_status: "paid",
      amount_total: 5000,
      currency: "eur",
    },
  )
  const data = await f.get()
  assert.equal(checkoutConfirmationState(data), "confirmed")
  assert.equal(data.ledgerStatus, null)
  assert.equal(f.calls(), 1)
})
test("Stripe outages preserve ledger evidence without inventing success", async () => {
  const confirmed = fixture(
    {
      status: "COMPLETED",
      amountCents: 5000,
      currency: "eur",
      donations: [{ status: "SUCCEEDED" }],
    },
    null,
    true,
  )
  assert.equal(checkoutConfirmationState(await confirmed.get()), "confirmed")
  const pending = fixture(
    { status: "OPEN", amountCents: 5000, currency: "eur", donations: [] },
    null,
    true,
  )
  assert.equal(checkoutConfirmationState(await pending.get()), "processing")
})
