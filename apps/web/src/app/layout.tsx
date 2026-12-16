import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppStateProvider } from "@/lib/app-state";
import { AppShell } from "@/components/navigation";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.frienly.xyz"),
  applicationName: "Frienly",
  title: {
    default: "Frienly — Smart Friends & Dating Without Barriers",
    template: "%s | Frienly",
  },
  description:
    "Meet genuine people nearby on Frienly. Switch between Make Friends and Find a Date with live Smart Match, AI selfie verification, and real-time chat — 100% free.",
  keywords: [
    "Frienly",
    "frienly.xyz",
    "Frienly app",
    "smart match",
    "make friends online",
    "free dating app",
    "verified chat",
    "nearby friends",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "https://www.frienly.xyz",
    siteName: "Frienly",
    title: "Frienly — Smart Friends & Dating Without Barriers",
    description:
      "Meet genuine verified people nearby. Switch between Make Friends and Find a Date with Smart Match and real-time chat for free.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Frienly — Smart Friends & Dating Without Barriers",
    description:
      "Meet genuine verified people nearby with Smart Match, AI selfie verification, and real-time chat — 100% free.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.frienly.xyz/#website",
      name: "Frienly",
      alternateName: ["frienly.xyz", "Frienly App"],
      url: "https://www.frienly.xyz",
      description:
        "Smart social matching platform for genuine friendships and dating without gender-based barriers.",
    },
    {
      "@type": "WebApplication",
      "@id": "https://www.frienly.xyz/#app",
      name: "Frienly",
      url: "https://www.frienly.xyz",
      applicationCategory: "SocialNetworkingApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FBF5FA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${inter.variable}`}>
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppStateProvider>
          <AppShell>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}
