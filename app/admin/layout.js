export const metadata = {
  title: "Admin Console | 0Machine",
  description: "Restricted administrative console for 0Machine operations.",
  manifest: "/admin-manifest.json?v=2",
  appleWebApp: {
    capable: true,
    title: "0Machine Admin",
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
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export const viewport = {
  themeColor: "#0F0F10",
  viewportFit: "cover",
};

export default function AdminLayout({ children }) {
  return children;
}
