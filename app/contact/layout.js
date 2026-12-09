export const metadata = {
  title: "Contact 0Machine Support & Engineering Team | 0Machine",
  description:
    "Reach the 0Machine support and engineering team for workshop onboarding, enterprise licensing, billing assistance, CAD tool questions, or feature requests.",
  alternates: {
    canonical: "https://www.0machine.com/contact",
  },
  openGraph: {
    title: "Contact 0Machine Support & Engineering Team | 0Machine",
    description:
      "Get in touch with 0Machine for laser workshop onboarding, subscription support, or technical CAD inquiries.",
    url: "https://www.0machine.com/contact",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "Contact 0Machine Support & Engineering",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact 0Machine Support & Engineering",
    description:
      "Reach the 0Machine team for workshop support, billing help, or custom fabrication inquiries.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
};

export default function ContactLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        "@id": "https://www.0machine.com/contact#webpage",
        name: "Contact 0Machine",
        url: "https://www.0machine.com/contact",
        isPartOf: { "@id": "https://www.0machine.com/#website" },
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
            name: "Contact",
            item: "https://www.0machine.com/contact",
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
