import "./globals.css";
import { Inter, Outfit } from "next/font/google";
import { LanguageProvider } from "./context/LanguageContext";
import AnalyticsTracker from "./components/AnalyticsTracker";
import PixelScripts from "./components/PixelScripts";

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
    other: {
      "facebook-domain-verification": "nq9iuye9c4rxjv3s1ev6awc05wom58",
    },
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }) {
  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "0Machine",
    operatingSystem: "Web, iOS, Android, macOS, Windows",
    applicationCategory: "DesignApplication, BusinessApplication",
    description:
      "Connected operating system for laser and CNC workshops combining project, inventory, preset, costing, quote, and production management with AI vector generation, parametric 3D CAD, sheet nesting, and a commercial design library.",
    url: "https://www.0machine.com",
    offers: [
      {
        "@type": "Offer",
        name: "Free Forever",
        price: "0",
        priceCurrency: "USD",
      },
      {
        "@type": "Offer",
        name: "Starter",
        price: "7.90",
        priceCurrency: "USD",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "7.90",
          priceCurrency: "USD",
          unitText: "MONTH",
        },
      },
      {
        "@type": "Offer",
        name: "Workshop Pro",
        price: "14.90",
        priceCurrency: "USD",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "14.90",
          priceCurrency: "USD",
          unitText: "MONTH",
        },
      },
    ],
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "0Machine",
    url: "https://www.0machine.com",
    logo: "https://www.0machine.com/logo.webp",
    sameAs: ["https://app.0machine.com"],
  };

  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`}>
      <head>
        <meta name="facebook-domain-verification" content="nq9iuye9c4rxjv3s1ev6awc05wom58" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body className="antialiased">
        <LanguageProvider>
          <AnalyticsTracker />
          <PixelScripts />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
