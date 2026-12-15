import type { Metadata } from "next"
import { EventImageSlider } from "@/components/landing/event-image-slider"
import { HomePageClient } from "@/components/landing/home-page-client"
import { siteName, siteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"

const title = "MegVie Paris | Église au Perreux-sur-Marne"
const description =
  "Retrouvez l’église MegVie Paris au 4 rue de Chanzy, au Perreux-sur-Marne. Découvrez le culte du dimanche, les événements, la Bible et le verset du jour."

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    siteName,
    url: siteUrl,
    locale: "fr_FR",
    type: "website",
    images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: siteName }],
  },
}

const churchId = `${siteUrl}/#eglise`
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: siteName,
      url: siteUrl,
      inLanguage: "fr-FR",
      publisher: { "@id": churchId },
    },
    {
      "@type": ["ReligiousOrganization", "Church"],
      "@id": churchId,
      name: siteName,
      url: siteUrl,
      logo: `${siteUrl}/icons/icon-512x512.png`,
      address: {
        "@type": "PostalAddress",
        streetAddress: "4 rue de Chanzy",
        addressLocality: "Le Perreux-sur-Marne",
        postalCode: "94170",
        addressCountry: "FR",
      },
    },
  ],
}

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <HomePageClient featuredContent={<EventImageSlider />} />
    </>
  )
}
