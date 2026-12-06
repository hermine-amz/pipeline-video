import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Inter_Tight } from "next/font/google";
import "./globals.css";

const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"] });
const inter = Inter_Tight({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const plex = IBM_Plex_Mono({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://pipeline-video-mu.vercel.app"),
  title: "Studio voix off · voix off, sous-titres et changeur de voix",
  description:
    "Colle ton texte, choisis une voix : tu récupères la voix off et des sous-titres synchronisés au mot près, dans la forme de ton choix. Et un changeur de voix pour tes audios.",
  openGraph: { title: "Studio voix off", description: "Voix off, sous-titres synchronisés et changeur de voix.", images: ["/apercu.jpg"] },
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%23141414'/><path d='M12 9l11 7-11 7z' fill='%23FF5A1F'/></svg>",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${instrument.variable} ${inter.variable} ${plex.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
