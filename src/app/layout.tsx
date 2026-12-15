import type { Metadata, Viewport } from "next"
import { ThemedClerkProvider } from "@/components/auth/themed-clerk-provider"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { PwaProvider } from "@/components/pwa/pwa-provider"
import { AppChrome } from "@/components/navigation/app-chrome"
import { PageTransition } from "@/components/navigation/page-transition"
import { MotionProvider } from "@/components/ui/motion-provider"
import { siteUrl, siteName } from "@/lib/site"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: siteName,
  title: {
    default: "MegVie Paris",
    template: "%s - MegVie Paris",
  },
  description:
    "Église MegVie Paris : cultes, vie de la communauté, dons et verset du jour.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MegVie",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    title: "MegVie Paris",
    description:
      "Cultes, communauté, dons et verset du jour avec MegVie Paris.",
    siteName: "MegVie Paris",
    type: "website",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider defaultTheme="system">
          <ThemedClerkProvider>
            <MotionProvider>
              <a className="skip-link" href="#app-content">
                Aller au contenu
              </a>
              <PwaProvider />
              <AppChrome />
              <PageTransition>{children}</PageTransition>
              <Toaster position="top-center" expand richColors />
            </MotionProvider>
          </ThemedClerkProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
