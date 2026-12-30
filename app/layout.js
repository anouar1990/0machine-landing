import "./globals.css";
import { Inter, Outfit } from "next/font/google";
import { LanguageProvider } from "./context/LanguageContext";
import AnalyticsTracker from "./components/AnalyticsTracker";
import PixelScripts from "./components/PixelScripts";
import CookieConsentBanner from "./components/CookieConsentBanner";
import LeadMagnetPopup from "./components/LeadMagnetPopup";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});

const gscVerification = process.env.NEXT_PUBLIC_GSC_VERIFICATION;

export const metadata = {
  metadataBase: new URL("https://www.0machine.com"),
  title: "0Machine — Your Entire Laser Workshop. One Operating System.",
  description:
    "Design, generate, nest, produce, and manage your laser business in one connected workspace. Workshop management, AI vector studio, parametric 3D CAD, smart nesting, and commercial design library.",
  keywords: [
    "laser workshop software",
    "laser cutting operating system",
    "CNC project management",
    "laser job cost calculator",
    "parametric 3D laser CAD",
    "laser sheet nesting",
    "text to vector laser SVG DXF",
  ],
  openGraph: {
    title: "0Machine — Your Entire Laser Workshop. One Operating System.",
    description:
      "Create designs, generate 3D models, optimize sheet material, and manage workshop production, costing, and quotes from one connected workspace.",
    url: "https://www.0machine.com",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "0Machine Laser Workshop Operating System — AI Vector, 3D CAD & Nesting",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "0Machine — Your Entire Laser Workshop. One Operating System.",
    description:
      "Design, generate, nest, produce, and manage your laser workshop from one connected workspace.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
  verification: {
    ...(gscVerification ? { google: gscVerification } : {}),
    other: {
      "facebook-domain-verification": "nq9iuye9c4rxjv3s1ev6awc05wom58",
    },
  },
  manifest: "/site.webmanifest?v=2",
  appleWebApp: {
    capable: true,
    title: "0Machine",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  const globalSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.0machine.com/#organization",
        name: "0Machine",
        legalName: "COOLDELO LABS LLC",
        url: "https://www.0machine.com",
        logo: {
          "@type": "ImageObject",
          url: "https://www.0machine.com/logo.webp",
          width: 304,
          height: 76,
        },
        sameAs: ["https://app.0machine.com"],
      },
      {
        "@type": "WebSite",
        "@id": "https://www.0machine.com/#website",
        url: "https://www.0machine.com",
        name: "0Machine",
        description:
          "Your Entire Laser Workshop. One Operating System. Design, generate, nest, produce, and manage your laser business in one connected workspace.",
        publisher: {
          "@id": "https://www.0machine.com/#organization",
        },
      },
    ],
  };

  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(new URLSearchParams(window.location.search).get("embed")==="1"){document.documentElement.dataset.embed="true";}}catch(e){}`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(globalSchema) }}
        />
        <LanguageProvider>
          <AnalyticsTracker />
          <PixelScripts />
          {children}
          <LeadMagnetPopup />
          <CookieConsentBanner />
        </LanguageProvider>
      </body>
    </html>
  );
}
