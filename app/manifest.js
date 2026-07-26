export default function manifest() {
  return {
    name: "Wyntek Dashboard",
    short_name: "Wyntek",
    description: "Leads, quotes, invoices, and projects for Wyntek Technologies.",
    start_url: "/admin",
    display: "standalone",
    background_color: "#f7fafd",
    theme_color: "#0b2440",
    icons: [
      { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
