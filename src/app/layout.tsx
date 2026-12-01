import type { Metadata, Viewport } from "next";
import "./globals.css";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "Club des Clippeurs",
  description: "Publie des extraits, gagne des points et grimpe au classement.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#7c3aed",
};

// Ce "layout" entoure TOUTES les pages : on y met la barre de navigation du bas.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">
        {/* max-w-md = largeur d'un téléphone, centrée sur grand écran */}
        <main className="mx-auto min-h-screen max-w-md px-4 pt-6 pb-28">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
