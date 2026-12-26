export const metadata = {
  title: "Admin Console | 0Machine",
  description: "Restricted administrative console for 0Machine operations.",
  manifest: "/admin-manifest.json",
  appleWebApp: {
    capable: true,
    title: "0Machine Admin",
    statusBarStyle: "black-translucent",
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
  themeColor: "#09090B",
  viewportFit: "cover",
};

export default function AdminLayout({ children }) {
  return children;
}
