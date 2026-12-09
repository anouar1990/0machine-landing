export const metadata = {
  title: "Free Laser Cutting Job Cost & Profit Quote Calculator | 0Machine",
  description:
    "Calculate true laser cutting and CNC production costs including sheet material yield, machine hourly wear, electricity, assist gas, setup labor, and target profit margin.",
  alternates: {
    canonical: "https://www.0machine.com/calculator",
  },
  openGraph: {
    title: "Free Laser Cutting Job Cost & Profit Quote Calculator | 0Machine",
    description:
      "Price laser cutting and engraving orders accurately with machine runtime, sheet cost, labor, overhead, and profit margin math.",
    url: "https://www.0machine.com/calculator",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/workshop-os-bench.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Laser Cutting Job Cost & Quote Calculator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Cutting Job Cost & Quote Calculator | 0Machine",
    description:
      "Calculate accurate laser cutting quotes factoring machine runtime, sheet cost, setup labor, and profit margins.",
    images: ["https://www.0machine.com/assets/nanobanana/workshop-os-bench.webp"],
  },
};

export default function CalculatorLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Laser Cutting Job Cost & Quote Calculator",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/calculator",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free laser cutting and CNC job cost, hourly machine rate, material yield, and client quote calculator.",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: "https://www.0machine.com",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Job Cost Calculator",
            item: "https://www.0machine.com/calculator",
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      {children}
    </>
  );
}
