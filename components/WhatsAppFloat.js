import { MessageCircle } from "lucide-react";
import { getSite } from "@/lib/site";

export default async function WhatsAppFloat() {
  const site = await getSite();
  return (
    <a
      href={`https://wa.me/${site.whatsapp}?text=Hi%20Wyntek%2C%20I%27m%20interested%20in%20a%20project.`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Wyntek on WhatsApp"
      className="group fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_30px_-8px_rgba(37,211,102,0.6)] transition-transform hover:scale-110"
    >
      <span
        className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-20"
        aria-hidden="true"
      />
      <MessageCircle size={26} className="relative" />
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full bg-ink-950/85 px-3.5 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 sm:block">
        Chat on WhatsApp
      </span>
    </a>
  );
}
