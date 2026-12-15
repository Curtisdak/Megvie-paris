import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { runInNewContext } from "node:vm"
import ts from "typescript"
import { tsImport } from "tsx/esm/api"

const permissions = await tsImport(
  "../src/lib/auth/permissions.ts",
  import.meta.url,
)
const { getSafeRedirectPath } = await tsImport(
  "../src/lib/auth/redirects.ts",
  import.meta.url,
)
const MembershipStatus = {
  ACTIVE: "ACTIVE",
  PENDING: "PENDING",
  SUSPENDED: "SUSPENDED",
  REJECTED: "REJECTED",
  ARCHIVED: "ARCHIVED",
}
const ChurchRole = Object.fromEntries(
  ["MEMBER", "RESPO", "FINANCE", "MASTER", "CREATOR"].map((role) => [
    role,
    role,
  ]),
)

function loadModule(path, imports, env = {}) {
  const exports = {}
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  })
  runInNewContext(outputText, {
    exports,
    require(name) {
      assert.ok(name in imports, `Unexpected dependency: ${name}`)
      return imports[name]
    },
    URL,
    process: { env },
  })
  return exports
}

function proxyFixture(signedIn) {
  let protectedCalls = 0
  const authenticate = async () => ({ userId: signedIn ? "user_test" : null })
  authenticate.protect = async () => {
    protectedCalls += 1
  }
  const { default: proxy } = loadModule("src/proxy.ts", {
    "@clerk/nextjs/server": {
      clerkMiddleware: (handler, options) => ({ handler, options }),
      createRouteMatcher: () => (request) =>
        /^\/(?:admin|bienvenue|espace-membre|api\/admin|api\/member)(?:\/|$)/.test(
          request.nextUrl.pathname,
        ),
    },
    "next/server": {
      NextResponse: {
        json: (body, init) => Response.json(body, init),
        redirect: (url) =>
          new Response(null, { status: 307, headers: { Location: url.href } }),
      },
    },
  })
  return {
    options: proxy.options,
    protectedCalls: () => protectedCalls,
    request: (path) =>
      proxy.handler(authenticate, {
        url: `https://megvieparis.com${path}`,
        nextUrl: new URL(`https://megvieparis.com${path}`),
      }),
  }
}

test("signed-out member and admin APIs return private JSON 401, never hosted login", async () => {
  for (const path of [
    "/api/member/notifications/unread",
    "/api/member/bible-state",
    "/api/admin/finance/export",
  ]) {
    const fixture = proxyFixture(false)
    const response = await fixture.request(path)
    assert.equal(response.status, 401)
    assert.equal(response.headers.get("location"), null)
    assert.equal(response.headers.get("cache-control"), "private, no-store")
    assert.equal((await response.json()).error, "Authentification requise.")
    assert.equal(fixture.protectedCalls(), 0)
  }
})

test("private page redirects keep the local destination and query string", async () => {
  const fixture = proxyFixture(false)
  const response = await fixture.request("/admin/membres?q=Jean")
  const url = new URL(response.headers.get("location"))
  assert.equal(response.status, 307)
  assert.equal(url.origin, "https://megvieparis.com")
  assert.equal(url.pathname, "/connexion")
  assert.equal(url.searchParams.get("next"), "/admin/membres?q=Jean")
  assert.equal(fixture.options.signInUrl, "/connexion")
  assert.equal(fixture.options.signUpUrl, "/inscription")
})

test("signed-in protected requests still pass Clerk protection; public webhooks stay reachable", async () => {
  const signedIn = proxyFixture(true)
  assert.equal(await signedIn.request("/admin"), undefined)
  assert.equal(signedIn.protectedCalls(), 1)
  const signedOut = proxyFixture(false)
  for (const path of [
    "/",
    "/connexion",
    "/inscription",
    "/bible",
    "/donate/merci",
    "/api/clerk/webhook",
  ]) {
    assert.equal(await signedOut.request(path), undefined)
  }
  assert.equal(signedOut.protectedCalls(), 0)
})

function userFixture(role, membershipStatus, signedIn = true) {
  const record = {
    id: "local_test",
    role,
    membershipStatus,
    onboardingComplete: true,
  }
  return loadModule("src/lib/auth/clerk-user.ts", {
    "server-only": {},
    react: { cache: (fn) => fn },
    "@clerk/nextjs/server": {
      auth: async () => ({ userId: signedIn ? "user_test" : null }),
      currentUser: async () => ({
        id: "user_test",
        primaryEmailAddress: { emailAddress: "test@example.invalid" },
      }),
    },
    "next/navigation": {
      redirect: (path) => {
        throw new Error(`REDIRECT:${path}`)
      },
    },
    "@/generated/prisma/enums": { MembershipStatus, ChurchRole },
    "@/lib/prisma": { prisma: { appUser: { upsert: async () => record } } },
    "@/lib/auth/permissions": permissions,
  })
}

test("all inactive admin roles are denied both pages and server actions", async () => {
  for (const role of ["RESPO", "FINANCE", "MASTER", "CREATOR"]) {
    for (const status of ["PENDING", "SUSPENDED", "REJECTED", "ARCHIVED"]) {
      const fixture = userFixture(role, status)
      await assert.rejects(
        fixture.requireAdminRole(),
        /REDIRECT:\/espace-membre/,
      )
      const permission =
        role === "FINANCE" ? "donations.read_all" : "events.manage"
      await assert.rejects(
        fixture.requirePermission(permission),
        /REDIRECT:\/espace-membre/,
      )
    }
  }
})

test("active admin access keeps existing role-specific permissions", async () => {
  for (const role of ["RESPO", "FINANCE", "MASTER", "CREATOR"]) {
    const fixture = userFixture(role, "ACTIVE")
    assert.equal((await fixture.requireAdminRole()).role, role)
  }
  await assert.rejects(
    userFixture("MEMBER", "ACTIVE").requireAdminRole(),
    /REDIRECT:/,
  )
  await assert.rejects(
    userFixture("RESPO", "ACTIVE").requirePermission("roles.manage"),
    /REDIRECT:/,
  )
  assert.equal(
    (await userFixture("CREATOR", "ACTIVE").requirePermission("roles.manage"))
      .role,
    "CREATOR",
  )
  await assert.rejects(
    userFixture("MEMBER", "ACTIVE", false).ensureCurrentAppUser("/admin"),
    /REDIRECT:\/connexion\?next=%2Fadmin/,
  )
})

function webhookFixture({ configured = true, valid = true, event } = {}) {
  const updates = []
  const handler = loadModule(
    "src/app/api/clerk/webhook/route.ts",
    {
      "next/server": {
        NextResponse: { json: (body, init) => Response.json(body, init) },
      },
      "@clerk/nextjs/webhooks": {
        verifyWebhook: async () => {
          if (!valid) throw new Error("Untrusted signature")
          return event ?? { type: "session.created", data: {} }
        },
      },
      "@/generated/prisma/enums": { MembershipStatus },
      "@/lib/prisma": {
        prisma: {
          appUser: {
            upsert: async (args) => {
              updates.push(args)
            },
            updateMany: async (args) => {
              updates.push(args)
            },
          },
        },
      },
    },
    configured ? { CLERK_WEBHOOK_SIGNING_SECRET: "test-only-placeholder" } : {},
  )
  return { ...handler, updates }
}

test("webhooks fail closed on missing configuration or invalid signatures", async () => {
  for (const [options, expectedStatus] of [
    [{ configured: false }, 503],
    [{ valid: false }, 400],
  ]) {
    const fixture = webhookFixture(options)
    assert.equal((await fixture.POST({})).status, expectedStatus)
    assert.equal(fixture.updates.length, 0)
  }
})

test("identity updates never reactivate archived users or accept authorization metadata", async () => {
  const fixture = webhookFixture({
    event: {
      type: "user.updated",
      data: {
        id: "user_test",
        primary_email_address_id: "email_test",
        email_addresses: [
          { id: "email_test", email_address: "TEST@example.invalid" },
        ],
        public_metadata: { role: "CREATOR", membershipStatus: "ACTIVE" },
      },
    },
  })
  assert.equal((await fixture.POST({})).status, 200)
  const update = fixture.updates[0].update
  assert.equal(update.email, "test@example.invalid")
  for (const key of ["archivedAt", "role", "membershipStatus"])
    assert.equal(key in update, false)
})

test("verified user deletion archives membership without deleting member or financial records", async () => {
  const fixture = webhookFixture({
    event: { type: "user.deleted", data: { id: "user_test" } },
  })
  assert.equal((await fixture.POST({})).status, 200)
  assert.equal(fixture.updates[0].data.membershipStatus, "ARCHIVED")
  assert.equal(fixture.updates[0].where.clerkUserId, "user_test")
})

test("post-login redirects reject external origins and preserve local Bible and member links", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "",
    null,
  ]) {
    assert.equal(getSafeRedirectPath(value), "/espace-membre")
  }
  assert.equal(
    getSafeRedirectPath("/bible?book=jean&chapter=3#verse-16"),
    "/bible?book=jean&chapter=3#verse-16",
  )
})

test("Clerk UI uses French, theme-aware appearance, and local routes even when env URL settings are absent", () => {
  const provider = readFileSync(
    "src/components/auth/themed-clerk-provider.tsx",
    "utf8",
  )
  for (const text of [
    "localization={frFR}",
    'resolvedTheme === "dark"',
    'signInUrl="/connexion"',
    'signUpUrl="/inscription"',
    'signInFallbackRedirectUrl="/apres-connexion"',
    'afterSignOutUrl="/"',
  ])
    assert.ok(provider.includes(text), text)
  assert.doesNotMatch(provider, /CLERK_SECRET_KEY|WEBHOOK_SIGNING_SECRET/)
})
