import BlogHubClient from "./BlogHubClient";

export const metadata = {
  title: "Laser Cutting & CNC Workshop Knowledge Hub | 0Machine Blog",
  description:
    "Engineering guides on laser job pricing, kerf calibration, LightBurn speed/power test grids, living hinge radii, sheet nesting optimization, and CNC workshop profitability.",
  alternates: {
    canonical: "https://www.0machine.com/blog",
  },
  openGraph: {
    title: "Laser Cutting & CNC Workshop Knowledge Hub | 0Machine Blog",
    description:
      "Practical guides on laser job pricing, kerf tolerances, material calibration, sheet nesting, and profitable CNC workshop operations.",
    url: "https://www.0machine.com/blog",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "0Machine Laser & CNC Workshop Knowledge Hub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Laser Cutting & CNC Workshop Knowledge Hub | 0Machine",
    description:
      "Technical tutorials on laser job costing, kerf fit, LightBurn speed/power grids, and sheet nesting.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
};

export default function BlogPage() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": "https://www.0machine.com/blog#blog",
        name: "0Machine Laser & CNC Knowledge Hub",
        url: "https://www.0machine.com/blog",
        description:
          "Engineering guides, pricing calculators, kerf tutorials, and operational playbooks for laser cutting and CNC workshops.",
        publisher: { "@id": "https://www.0machine.com/#organization" },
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
            name: "Knowledge Hub",
            item: "https://www.0machine.com/blog",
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
      <BlogHubClient />
    </>
  );
}
