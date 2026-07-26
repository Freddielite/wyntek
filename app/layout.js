import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Wyntek Technologies | Websites, Networking & Security Solutions",
    template: "%s | Wyntek Technologies",
  },
  description:
    "Wyntek Technologies builds websites and digital infrastructure for businesses that want to grow, stay connected, and remain secure. Business & crypto websites, UI/UX, computer networking, network security and firewalls in Nigeria.",
  keywords: [
    "web design Nigeria", "website developer Lagos", "computer networking Nigeria",
    "network security", "firewall setup", "business website", "crypto website", "UI/UX design",
  ],
  openGraph: {
    title: "Wyntek Technologies",
    description:
      "Websites, networking, and security solutions for businesses that want to grow, stay connected, and remain secure.",
    url: SITE_URL,
    siteName: "Wyntek Technologies",
    locale: "en_NG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Wyntek Technologies",
    description:
      "Websites, networking, and security solutions for businesses that want to grow, stay connected, and remain secure.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js')",
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
