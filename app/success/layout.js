export const metadata = {
  title: "Subscription Confirmed | 0Machine",
  description: "Your 0Machine workshop subscription confirmation.",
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

export default function SuccessLayout({ children }) {
  return children;
}
