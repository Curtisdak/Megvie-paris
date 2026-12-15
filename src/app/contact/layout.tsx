import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Contact et horaires du culte",
  description:
    "Retrouvez les horaires et l’adresse du culte au Perreux-sur-Marne ou envoyez un message à l’équipe de MegVie Paris.",
  alternates: { canonical: "/contact" },
}

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children
}
