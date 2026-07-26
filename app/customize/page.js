"use client";

import { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Palette, Loader2, ShoppingCart, Send, Check, ArrowLeft, Sparkles, Lock, RefreshCw,
} from "lucide-react";
import { redactConfigForPreview } from "@/lib/preview-redact";

/* Client-side mirror of lib/templates.js defaults (used to seed the form;
   the preview itself is a server-rendered screenshot -- see the useEffect
   below that calls /api/preview-screenshot -- so no template HTML/CSS/JS
   is ever sent to the browser. */
const RENDER_STAGES = ["Applying your colors…", "Loading fonts…", "Building the layout…", "Almost done…"];

const TEMPLATE_META = {
  ecommerce: {
    label: "Online Store",
    defaultConfig: {
      siteName: "My Store",
      tagline: "Quality products, delivered to your door.",
      siteType: "ecommerce",
      colors: { primary: "#F76B1C", accent: "#E8175D", background: "#FFFFFF", text: "#14171F" },
      font: "sans",
      layout: "grid",
      features: { cart: true, wishlist: false, reviews: true, whatsappOrder: true },
      contact: { whatsapp: "", email: "", instagram: "" },
    },
  },
  ecommercePro: {
    label: "Online Store Pro",
    defaultConfig: {
      siteName: "My Store",
      tagline: "Quality products, delivered to your door.",
      siteType: "ecommerce",
      colors: { primary: "#F76B1C", accent: "#E8175D", background: "#FFFFFF", text: "#14171F" },
      font: "sans",
      layout: "grid",
      features: {
        cart: true, wishlist: true, reviews: true, whatsappOrder: true,
        categories: true, filters: true, variants: true, stockBadges: true,
      },
      categories: ["All", "Footwear", "Bags", "Electronics", "Accessories"],
      contact: { whatsapp: "", email: "", instagram: "" },
    },
  },
  ecommerceElite: {
    label: "Online Store Elite",
    defaultConfig: {
      siteName: "My Store",
      tagline: "Quality products, delivered to your door.",
      siteType: "ecommerce",
      colors: { primary: "#E8342A", accent: "#FFC839", background: "#0F1115", text: "#F2F1ED" },
      font: "sans",
      layout: "grid",
      fxRate: 1600,
      badge: "",
      features: {
        cart: true, wishlist: true, reviews: true, whatsappOrder: true,
        categories: true, filters: true, variants: true, stockBadges: true,
        currencyToggle: true, customerAccounts: true, cartRecovery: true,
        deliveryEstimator: true, couponCodes: true, verifiedSellers: true,
      },
      categories: ["All", "Footwear", "Bags", "Electronics", "Accessories", "Trending"],
      coupons: { WELCOME10: 10, FREESHIP: 0 },
      deliveryZones: {
        "Lagos": "1–2 days", "Abuja": "2–3 days", "Port Harcourt": "2–3 days",
        "Ibadan": "2–4 days", "Kano": "3–5 days", "Other (Nigeria-wide)": "3–6 days",
      },
      cartRecoveryEndpoint: "",
      contact: { whatsapp: "", email: "", instagram: "" },
      currency: "NGN",
    },
  },
  realestate: {
    label: "Real Estate",
    defaultConfig: {
      siteName: "Prestige Homes",
      tagline: "Find a place you'll love to call home.",
      listingFocus: "both",
      colors: { primary: "#0F5132", accent: "#D4AF37", background: "#F7F5F0", text: "#161512" },
      font: "serif",
      layout: "grid",
      features: { search: true, savedListings: true, mortgageCalc: true, testimonials: true, whatsappInquiry: true },
      agent: { name: "", title: "Principal Agent", bio: "", photo: "" },
      contact: { whatsapp: "", email: "", phone: "", address: "", instagram: "" },
    },
  },
  realestatePro: {
    label: "Real Estate Pro",
    defaultConfig: {
      siteName: "Prestige Homes",
      tagline: "Find a place you'll love to call home.",
      listingFocus: "both",
      colors: { primary: "#0F5132", accent: "#D4AF37", background: "#F7F5F0", text: "#161512" },
      font: "editorial",
      layout: "showcase",
      stats: [
        { value: "500+", label: "Properties sold" },
        { value: "12", label: "Years in business" },
        { value: "98%", label: "Client satisfaction" },
      ],
      features: {
        search: true, advancedFilters: true, savedListings: true, mortgageCalc: true,
        testimonials: true, whatsappInquiry: true, gallery: true, mapView: true,
        compareListings: true, darkMode: true,
      },
      agent: { name: "", title: "Principal Agent", bio: "", photo: "" },
      contact: { whatsapp: "", email: "", phone: "", address: "", instagram: "" },
    },
  },
  realestateElite: {
    label: "Real Estate Elite",
    defaultConfig: {
      siteName: "Prestige Homes Elite",
      tagline: "Discreet representation for exceptional properties.",
      listingFocus: "both",
      colors: { primary: "#171512", accent: "#C7A252", background: "#0B0A08", text: "#161512" },
      font: "noir",
      layout: "showcase",
      heroImage: "",
      fxRate: 1600,
      stats: [
        { value: "1.2B+", label: "In properties closed" },
        { value: "18", label: "Years in business" },
        { value: "100%", label: "Client confidentiality" },
        { value: "40+", label: "Off-market listings" },
      ],
      features: {
        search: true, advancedFilters: true, savedListings: true, mortgageCalc: true,
        testimonials: true, whatsappInquiry: true, gallery: true, mapView: true,
        compareListings: true, darkMode: true, exclusiveCollection: true, virtualTours: true,
        amenityTags: true, neighborhoodGuide: true, teamShowcase: true, currencyToggle: true,
        printBrochure: true, privateAccessGate: true,
      },
      team: [
        { name: "", title: "Principal Broker", bio: "", photo: "" },
      ],
      contact: { whatsapp: "", email: "", phone: "", address: "", instagram: "" },
      accessRequestEndpoint: "",
    },
  },
  logistics: {
    label: "Logistics / Courier",
    defaultConfig: {
      siteName: "SwiftDrop Courier",
      tagline: "Same-day delivery across the city. Track every step.",
      siteType: "logistics",
      colors: { primary: "#0B3D91", accent: "#FF7A00", background: "#F4F7FB", text: "#0F1B2D" },
      font: "sans",
      hero: { headline: "Send it now. Track it live.", sub: "Fast, reliable courier delivery across Lagos and beyond. Book a pickup in minutes and follow your package every step of the way." },
      features: { tracking: true, quoteWhatsApp: true, coverage: true, services: true, reviews: true },
      coverage: ["Lagos Island", "Lekki / Ajah", "Ikeja", "Surulere", "Yaba", "Victoria Island", "Ikorodu", "Nationwide (interstate)"],
      contact: { whatsapp: "", email: "", phone: "", address: "" },
    },
  },
  logisticsPro: {
    label: "Logistics / Courier Pro",
    defaultConfig: {
      siteName: "SwiftDrop Courier",
      tagline: "Same-day delivery across the city. Track, quote, and book online.",
      siteType: "logisticsPro",
      colors: { primary: "#0B3D91", accent: "#FF7A00", background: "#F4F7FB", text: "#0F1B2D" },
      font: "sans",
      hero: { headline: "Send it now. Track it live.", sub: "Estimate your cost, book a pickup, and follow your package every step of the way." },
      features: { tracking: true, rateEstimator: true, booking: true, quoteWhatsApp: true, coverage: true, services: true, reviews: true },
      rates: { baseFee: 1500, perKm: 120, sizeMultiplier: { small: 1, medium: 1.4, large: 2 }, note: "Estimates only. Final price confirmed at pickup." },
      coverage: ["Lagos Island", "Lekki / Ajah", "Ikeja", "Surulere", "Yaba", "Victoria Island", "Ikorodu", "Nationwide (interstate)"],
      contact: { whatsapp: "", email: "", phone: "", address: "" },
    },
  },
  logisticsElite: {
    label: "Logistics / Courier Elite",
    defaultConfig: {
      siteName: "SwiftDrop Express",
      tagline: "Real-time courier logistics with live tracking.",
      siteType: "logisticsElite",
      colors: { primary: "#0B3D91", accent: "#FF7A00", background: "#F4F7FB", text: "#0F1B2D" },
      font: "sans",
      hero: { headline: "Track every delivery in real time.", sub: "A live logistics platform: auto-generated tracking IDs, real-time status updates, and an owner dashboard that actually runs your operation." },
      features: { tracking: true, liveApi: true, rateEstimator: true, booking: true, quoteWhatsApp: true, coverage: true, services: true, reviews: true, stats: true },
      rates: { baseFee: 1500, perKm: 120, sizeMultiplier: { small: 1, medium: 1.4, large: 2 }, note: "Estimates only. Final price confirmed at pickup." },
      stats: [
        { value: "12k+", label: "Deliveries completed" },
        { value: "99.2%", label: "On-time rate" },
        { value: "36", label: "States covered" },
        { value: "24/7", label: "Live tracking" },
      ],
      coverage: ["Lagos Island", "Lekki / Ajah", "Ikeja", "Surulere", "Yaba", "Victoria Island", "Ikorodu", "Nationwide (interstate)"],
      contact: { whatsapp: "", email: "", phone: "", address: "" },
      apiBase: "",
    },
  },
};
const DEFAULT_TEMPLATE_KEY = "ecommerce";

const inputClasses =
  "w-full rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20";
const labelClasses =
  "font-mono-label mb-1.5 block text-[10px] font-medium tracking-wide text-muted-600";

function ColorFields({ config, set }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        ["colors.primary", "PRIMARY COLOR", config.colors.primary],
        ["colors.accent", "ACCENT COLOR", config.colors.accent],
      ].map(([path, label, value]) => (
        <div key={path}>
          <span className={labelClasses}>{label}</span>
          <div className="flex items-center gap-2">
            <input type="color" value={value} aria-label={label}
              onChange={(e) => set(path, e.target.value)}
              className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-white/80" />
            <span className="font-mono-label text-xs text-muted-600">{value}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function EcommerceControls({ config, set, textField, commitPreview }) {
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-type" className={labelClasses}>SITE TYPE</label>
          <select id="c-type" value={config.siteType}
            onChange={(e) => set("siteType", e.target.value)} className={inputClasses}>
            <option value="ecommerce">Online store</option>
            <option value="landing">Business landing</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>PRODUCT LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT STYLE</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="sans">Modern (sans-serif)</option>
          <option value="serif">Classic (serif)</option>
          <option value="rounded">Friendly (rounded)</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["cart", "Shopping cart"],
            ["wishlist", "Wishlist hearts"],
            ["reviews", "Customer reviews"],
            ["whatsappOrder", "Order on WhatsApp"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR ORDERS, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function CategoriesField({ config, set }) {
  return (
    <div>
      <label htmlFor="c-categories" className={labelClasses}>CATEGORIES (COMMA SEPARATED)</label>
      <input
        id="c-categories"
        value={(config.categories || []).join(", ")}
        onChange={(e) =>
          set(
            "categories",
            e.target.value.split(",").map((c) => c.trim()).filter(Boolean)
          )
        }
        placeholder="All, Footwear, Bags, Electronics, Accessories"
        className={inputClasses}
      />
    </div>
  );
}

function EcommerceProControls({ config, set, textField, commitPreview }) {
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-type" className={labelClasses}>SITE TYPE</label>
          <select id="c-type" value={config.siteType}
            onChange={(e) => set("siteType", e.target.value)} className={inputClasses}>
            <option value="ecommerce">Online store</option>
            <option value="landing">Business landing</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>PRODUCT LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT STYLE</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="sans">Modern (sans-serif)</option>
          <option value="serif">Classic (serif)</option>
          <option value="rounded">Friendly (rounded)</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <CategoriesField config={config} set={set} />
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["cart", "Shopping cart"],
            ["wishlist", "Wishlist hearts"],
            ["reviews", "Customer reviews"],
            ["whatsappOrder", "Order on WhatsApp"],
            ["categories", "Category filters"],
            ["filters", "Sort by price"],
            ["variants", "Size & color variant picker"],
            ["stockBadges", "Live inventory / stock badges"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR ORDERS, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function EcommerceEliteControls({ config, set, textField, commitPreview }) {
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-type" className={labelClasses}>SITE TYPE</label>
          <select id="c-type" value={config.siteType}
            onChange={(e) => set("siteType", e.target.value)} className={inputClasses}>
            <option value="ecommerce">Online store</option>
            <option value="landing">Business landing</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>PRODUCT LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT STYLE</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="sans">Modern (sans-serif)</option>
          <option value="serif">Classic (serif)</option>
          <option value="rounded">Friendly (rounded)</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <CategoriesField config={config} set={set} />
      <div>
        <label htmlFor="c-fx" className={labelClasses}>NGN PER 1 USD (FOR THE CURRENCY TOGGLE)</label>
        <input id="c-fx" type="number" min={100} max={5000} value={config.fxRate}
          {...textField("fxRate", (v) => Number(v) || 1600)} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-cart-endpoint" className={labelClasses}>CART-RECOVERY ENDPOINT (OPTIONAL)</label>
        <input id="c-cart-endpoint" value={config.cartRecoveryEndpoint || ""} placeholder="https://your-site.vercel.app/api/cart-recovery"
          {...textField("cartRecoveryEndpoint")} className={inputClasses} />
        <p className="mt-1 text-xs text-muted-600">Where exit-intent cart alerts are sent. Leave blank to fall back to WhatsApp/email automatically.</p>
      </div>
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["cart", "Shopping cart"],
            ["wishlist", "Wishlist hearts"],
            ["reviews", "Customer reviews"],
            ["whatsappOrder", "Order on WhatsApp"],
            ["categories", "Category filters"],
            ["filters", "Sort by price"],
            ["variants", "Size & color variant picker"],
            ["stockBadges", "Live inventory / stock badges"],
            ["currencyToggle", "Live NGN ⇄ USD toggle"],
            ["customerAccounts", "On-device customer accounts"],
            ["cartRecovery", "Exit-intent cart recovery"],
            ["verifiedSellers", "Verified seller badges"],
            ["deliveryEstimator", "Delivery time estimator"],
            ["couponCodes", "Coupon codes at checkout"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR ORDERS, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function RealEstateControls({ config, set, textField, commitPreview }) {
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE / AGENCY NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-focus" className={labelClasses}>LISTINGS</label>
          <select id="c-focus" value={config.listingFocus}
            onChange={(e) => set("listingFocus", e.target.value)} className={inputClasses}>
            <option value="both">Sale &amp; rent</option>
            <option value="sale">For sale only</option>
            <option value="rent">For rent only</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>LISTING LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT STYLE</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="sans">Modern (sans-serif)</option>
          <option value="serif">Elegant (serif)</option>
          <option value="rounded">Friendly (rounded)</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["search", "Search bar"],
            ["savedListings", "Saved listings"],
            ["mortgageCalc", "Mortgage calculator"],
            ["testimonials", "Client testimonials"],
            ["whatsappInquiry", "Inquire on WhatsApp"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-agent-name" className={labelClasses}>AGENT NAME</label>
          <input id="c-agent-name" value={config.agent.name} maxLength={60}
            {...textField("agent.name")} className={inputClasses} />
        </div>
        <div>
          <label htmlFor="c-agent-title" className={labelClasses}>AGENT TITLE</label>
          <input id="c-agent-title" value={config.agent.title} maxLength={60}
            {...textField("agent.title")} className={inputClasses} />
        </div>
      </div>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR INQUIRIES, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function RealEstateProControls({ config, set, textField, commitPreview }) {
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE / AGENCY NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-focus" className={labelClasses}>LISTINGS</label>
          <select id="c-focus" value={config.listingFocus}
            onChange={(e) => set("listingFocus", e.target.value)} className={inputClasses}>
            <option value="both">Sale &amp; rent</option>
            <option value="sale">For sale only</option>
            <option value="rent">For rent only</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>LISTING LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="showcase">Showcase (featured + grid)</option>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT PAIRING</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="modern">Modern — Inter</option>
          <option value="elegant">Elegant — Playfair Display + Lora</option>
          <option value="classic">Classic — Cormorant Garamond + Source Serif</option>
          <option value="rounded">Friendly — Quicksand + Nunito Sans</option>
          <option value="editorial">Editorial — Fraunces + Inter</option>
          <option value="minimal">Minimal — Manrope</option>
          <option value="luxury">Luxury — DM Serif Display + DM Sans</option>
          <option value="geometric">Geometric — Poppins + Work Sans</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["search", "Search bar"],
            ["advancedFilters", "Advanced filters (beds/baths/price)"],
            ["savedListings", "Saved listings"],
            ["mortgageCalc", "Mortgage calculator"],
            ["testimonials", "Client testimonials"],
            ["whatsappInquiry", "Inquire on WhatsApp"],
            ["gallery", "Photo gallery in listing view"],
            ["mapView", "Map view (OpenStreetMap)"],
            ["compareListings", "Compare listings"],
            ["darkMode", "Dark mode toggle"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-agent-name" className={labelClasses}>AGENT NAME</label>
          <input id="c-agent-name" value={config.agent.name} maxLength={60}
            {...textField("agent.name")} className={inputClasses} />
        </div>
        <div>
          <label htmlFor="c-agent-title" className={labelClasses}>AGENT TITLE</label>
          <input id="c-agent-title" value={config.agent.title} maxLength={60}
            {...textField("agent.title")} className={inputClasses} />
        </div>
      </div>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR INQUIRIES, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function RealEstateEliteControls({ config, set, textField, commitPreview }) {
  const lead = config.team?.[0] || { name: "", title: "", bio: "", photo: "" };
  function setLead(field, value) {
    const next = config.team && config.team.length ? config.team.slice() : [{ name: "", title: "", bio: "", photo: "" }];
    next[0] = { ...next[0], [field]: value };
    set("team", next);
  }
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="c-name" className={labelClasses}>SITE / AGENCY NAME</label>
        <input id="c-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-tag" className={labelClasses}>TAGLINE</label>
        <input id="c-tag" value={config.tagline} maxLength={140}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-focus" className={labelClasses}>LISTINGS</label>
          <select id="c-focus" value={config.listingFocus}
            onChange={(e) => set("listingFocus", e.target.value)} className={inputClasses}>
            <option value="both">Sale &amp; rent</option>
            <option value="sale">For sale only</option>
            <option value="rent">For rent only</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-layout" className={labelClasses}>LISTING LAYOUT</label>
          <select id="c-layout" value={config.layout}
            onChange={(e) => set("layout", e.target.value)} className={inputClasses}>
            <option value="showcase">Showcase (featured + grid)</option>
            <option value="grid">Grid</option>
            <option value="list">List</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-font" className={labelClasses}>FONT PAIRING</label>
        <select id="c-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="noir">Noir — Fraunces + Sora (Elite-exclusive)</option>
          <option value="heritage">Heritage — Libre Caslon Display + Libre Franklin</option>
          <option value="modern">Modern — Inter</option>
          <option value="elegant">Elegant — Playfair Display + Lora</option>
          <option value="classic">Classic — Cormorant Garamond + Source Serif</option>
          <option value="rounded">Friendly — Quicksand + Nunito Sans</option>
          <option value="editorial">Editorial — Fraunces + Inter</option>
          <option value="minimal">Minimal — Manrope</option>
          <option value="luxury">Luxury — DM Serif Display + DM Sans</option>
          <option value="geometric">Geometric — Poppins + Work Sans</option>
        </select>
      </div>
      <ColorFields config={config} set={set} />
      <div>
        <label htmlFor="c-hero-image" className={labelClasses}>HERO BACKGROUND IMAGE (OPTIONAL)</label>
        <input id="c-hero-image" value={config.heroImage || ""} placeholder="https://images.unsplash.com/photo-..."
          {...textField("heroImage")} className={inputClasses} />
        <p className="mt-1 text-xs text-muted-600">Paste an image URL. Leave blank for the plain dark background.</p>
      </div>
      <div>
        <label htmlFor="c-fx" className={labelClasses}>NGN PER 1 USD (FOR THE CURRENCY TOGGLE)</label>
        <input id="c-fx" type="number" min={100} max={5000} value={config.fxRate}
          {...textField("fxRate", (v) => Number(v) || 1600)} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="c-gate-endpoint" className={labelClasses}>ACCESS-REQUEST ENDPOINT (OPTIONAL)</label>
        <input id="c-gate-endpoint" value={config.accessRequestEndpoint || ""} placeholder="https://your-site.vercel.app/api/request-access"
          {...textField("accessRequestEndpoint")} className={inputClasses} />
        <p className="mt-1 text-xs text-muted-600">Where Private Collection &quot;Request Access&quot; submissions are sent. Leave blank to fall back to WhatsApp/email automatically.</p>
      </div>
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {[
            ["search", "Search bar"],
            ["advancedFilters", "Advanced filters (beds/baths/price)"],
            ["savedListings", "Saved listings"],
            ["mortgageCalc", "Mortgage calculator"],
            ["testimonials", "Client testimonials"],
            ["whatsappInquiry", "Inquire on WhatsApp"],
            ["gallery", "Photo gallery in listing view"],
            ["mapView", "Map view (OpenStreetMap)"],
            ["compareListings", "Compare listings"],
            ["darkMode", "Dark mode toggle"],
            ["exclusiveCollection", "Exclusive collection showcase"],
            ["virtualTours", "Virtual tour links"],
            ["amenityTags", "Amenity tag chips"],
            ["neighborhoodGuide", "Neighborhood guide"],
            ["teamShowcase", "Team showcase"],
            ["currencyToggle", "Live currency toggle (NGN/USD)"],
            ["printBrochure", "Printable brochure"],
            ["privateAccessGate", "Private Collection access-request gate"],
          ].map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={config.features[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-agent-name" className={labelClasses}>LEAD AGENT NAME</label>
          <input id="c-agent-name" value={lead.name} maxLength={60}
            onChange={(e) => setLead("name", e.target.value)} className={inputClasses} />
        </div>
        <div>
          <label htmlFor="c-agent-title" className={labelClasses}>LEAD AGENT TITLE</label>
          <input id="c-agent-title" value={lead.title} maxLength={60}
            onChange={(e) => setLead("title", e.target.value)} className={inputClasses} />
        </div>
      </div>
      <p className="text-[11px] text-muted-500">
        Add the rest of your team (extra agents) after purchase by editing the <code>team</code> array in config.js.
      </p>
      <div>
        <label htmlFor="c-wa" className={labelClasses}>YOUR WHATSAPP (FOR INQUIRIES, OPTIONAL)</label>
        <input id="c-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
    </div>
  );
}

function LogisticsControls({ config, set, textField, commitPreview, tier }) {
  const feats = [
    ["tracking", "Shipment tracking box"],
    ["services", "Services grid"],
    ["coverage", "Coverage areas"],
    ["reviews", "Customer reviews"],
    ["quoteWhatsApp", "Get-a-quote on WhatsApp"],
  ];
  if (tier === "pro" || tier === "elite") {
    feats.push(["rateEstimator", "Rate estimator"], ["booking", "Pickup booking form"]);
  }
  if (tier === "elite") {
    feats.push(["liveApi", "Live backend tracking"], ["stats", "Live stats band"]);
  }
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="l-name" className={labelClasses}>BUSINESS NAME</label>
        <input id="l-name" value={config.siteName} maxLength={60}
          {...textField("siteName")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="l-tag" className={labelClasses}>TAGLINE</label>
        <input id="l-tag" value={config.tagline} maxLength={160}
          {...textField("tagline")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="l-head" className={labelClasses}>HERO HEADLINE</label>
        <input id="l-head" value={config.hero?.headline || ""} maxLength={120}
          {...textField("hero.headline")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="l-sub" className={labelClasses}>HERO SUBTEXT</label>
        <input id="l-sub" value={config.hero?.sub || ""} maxLength={240}
          {...textField("hero.sub")} className={inputClasses} />
      </div>
      <div>
        <label htmlFor="l-font" className={labelClasses}>FONT</label>
        <select id="l-font" value={config.font}
          onChange={(e) => set("font", e.target.value)} className={inputClasses}>
          <option value="sans">Sans (modern)</option>
          <option value="serif">Serif (classic)</option>
          <option value="rounded">Rounded (friendly)</option>
        </select>
      </div>
      <ColorFields config={config} set={set} textField={textField} commitPreview={commitPreview} />
      <div>
        <span className={labelClasses}>FEATURES</span>
        <div className="space-y-2 rounded-xl border border-line-strong bg-white/60 p-3">
          {feats.map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between text-sm text-ink-900">
              {label}
              <input type="checkbox" checked={!!config.features?.[key]}
                onChange={(e) => set(`features.${key}`, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="l-wa" className={labelClasses}>YOUR WHATSAPP (FOR QUOTES/BOOKINGS)</label>
        <input id="l-wa" value={config.contact.whatsapp} placeholder="2348012345678"
          {...textField("contact.whatsapp", (v) => v.replace(/\D/g, ""))}
          className={inputClasses} />
      </div>
      {tier === "elite" && (
        <p className="text-[11px] text-muted-500">
          Elite includes a real backend (live tracking + owner dashboard). After purchase,
          deploy <code>api/server.js</code> on a Node host and set <code>apiBase</code> in config.js.
        </p>
      )}
    </div>
  );
}

function ManifestControls({ config, set, textField, meta }) {
  const controls = meta?.controls || [];
  const get = (p) => p.split(".").reduce((o, k) => (o == null ? o : o[k]), config);
  return (
    <div className="space-y-4">
      {controls.map((ctrl) => {
        const val = get(ctrl.path);
        if (ctrl.type === "toggle") {
          return (
            <label key={ctrl.path} className="flex cursor-pointer items-center justify-between rounded-xl border border-line-strong bg-white/60 px-3.5 py-2.5 text-sm text-ink-900">
              {ctrl.label}
              <input type="checkbox" checked={!!val}
                onChange={(e) => set(ctrl.path, e.target.checked)}
                className="h-4 w-4 accent-accent-600" />
            </label>
          );
        }
        if (ctrl.type === "color") {
          return (
            <div key={ctrl.path}>
              <span className={labelClasses}>{ctrl.label.toUpperCase()}</span>
              <div className="flex items-center gap-2">
                <input type="color" value={val || "#000000"} aria-label={ctrl.label}
                  onChange={(e) => set(ctrl.path, e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-white/80" />
                <span className="font-mono-label text-xs text-muted-600">{val}</span>
              </div>
            </div>
          );
        }
        if (ctrl.type === "select") {
          return (
            <div key={ctrl.path}>
              <label className={labelClasses}>{ctrl.label.toUpperCase()}</label>
              <select value={val ?? ""} onChange={(e) => set(ctrl.path, e.target.value)} className={inputClasses}>
                {(ctrl.options || []).map((o) => {
                  const [v, l] = Array.isArray(o) ? o : [o, o];
                  return <option key={v} value={v}>{l}</option>;
                })}
              </select>
            </div>
          );
        }
        if (ctrl.type === "textarea") {
          return (
            <div key={ctrl.path}>
              <label className={labelClasses}>{ctrl.label.toUpperCase()}</label>
              <textarea rows={3} value={val ?? ""} maxLength={ctrl.maxLength || 400}
                {...textField(ctrl.path)} className={`${inputClasses} resize-y`} />
            </div>
          );
        }
        return (
          <div key={ctrl.path}>
            <label className={labelClasses}>{ctrl.label.toUpperCase()}</label>
            <input value={val ?? ""} maxLength={ctrl.maxLength || 120}
              {...textField(ctrl.path)} className={inputClasses} />
          </div>
        );
      })}
    </div>
  );
}

function CustomizerInner() {
  const params = useSearchParams();
  const productId = params.get("product") || "";
  const [templateKey, setTemplateKey] = useState(DEFAULT_TEMPLATE_KEY);
  const [config, setConfig] = useState(TEMPLATE_META[DEFAULT_TEMPLATE_KEY].defaultConfig);
  // previewConfig is the copy the server-rendered preview actually uses. It
  // trails `config`: instant controls (toggles, dropdowns, colour pickers)
  // sync it immediately, while text fields only sync when they lose focus
  // (blur) or on Enter -- so typing never fires an expensive screenshot.
  const [previewConfig, setPreviewConfig] = useState(TEMPLATE_META[DEFAULT_TEMPLATE_KEY].defaultConfig);
  const [product, setProduct] = useState(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [email, setEmail] = useState("");
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponStatus, setCouponStatus] = useState(null); // { checking, valid, error, discountedPrice }
  const [wantsHosting, setWantsHosting] = useState(false);
  const [hostingInfo, setHostingInfo] = useState(null); // { enabled, priceNgn }
  const [request, setRequest] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  // Uploaded (self-registered) templates, keyed by their manifest key. Merged
  // with the built-in TEMPLATE_META so they behave identically in the customizer.
  const [uploadedMeta, setUploadedMeta] = useState({});

  // metaFor returns the design metadata (label, defaultConfig, and — for
  // uploaded templates — the manifest controls) for any template key.
  function metaFor(key) {
    if (TEMPLATE_META[key]) return TEMPLATE_META[key];
    if (uploadedMeta[key]) return uploadedMeta[key];
    return TEMPLATE_META[DEFAULT_TEMPLATE_KEY];
  }

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/api/products").then((r) => r.json()).catch(() => ({ products: [] })),
      fetch("/api/templates").then((r) => r.json()).catch(() => ({ templates: [] })),
    ]).then(([pd, td]) => {
      if (!alive) return;
      const upMap = {};
      (td.templates || []).forEach((t) => {
        upMap[t.key] = { label: t.label, defaultConfig: t.defaultConfig, controls: t.controls, uploaded: true };
      });
      setUploadedMeta(upMap);

      const known = (k) => !!TEMPLATE_META[k] || !!upMap[k];
      const match = (pd.products || []).find((p) => p.id === productId && p.customizable);
      const chosen = match || (pd.products || []).find((p) => p.customizable) || null;
      setProduct(chosen);
      const key = chosen && known(chosen.templateKey) ? chosen.templateKey : DEFAULT_TEMPLATE_KEY;
      const meta = TEMPLATE_META[key] || upMap[key] || TEMPLATE_META[DEFAULT_TEMPLATE_KEY];
      setTemplateKey(key);
      setConfig(meta.defaultConfig);
      setPreviewConfig(meta.defaultConfig);
    }).finally(() => alive && setLoadingProduct(false));
    return () => { alive = false; };
  }, [productId]);

  // Hosting price/availability -- fetched once, shown in the buy panel's
  // opt-in checkbox. Not gated on `product` since it doesn't depend on it.
  useEffect(() => {
    fetch("/api/hosting").then((r) => r.json()).then(setHostingInfo).catch(() => setHostingInfo(null));
  }, []);

  // Always a server-rendered screenshot -- the template's HTML/CSS/JS is
  // never sent to the browser, locked or unlocked. Only the CONFIG changes
  // between the two states: redacted demo photos/contact info while locked,
  // the visitor's real config once they unlock (still rendered as an image
  // either way -- unlocking never switches to a live/inspectable page).
  const [unlocked, setUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem("wyntek-preview-unlocked") === "1";
    } catch {
      return false;
    }
  });
  const [unlockEmail, setUnlockEmail] = useState("");
  const [unlockSubmitting, setUnlockSubmitting] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState("");
  const [previewDegraded, setPreviewDegraded] = useState(false);
  const [renderStageIdx, setRenderStageIdx] = useState(0);
  const previewAbortRef = useRef(null);
  const previewObjectUrlRef = useRef("");
  const debounceRef = useRef(null);
  const retryRef = useRef(null);
  // The panel that actually displays the screenshot is narrower than the
  // full browser window (there's a settings sidebar next to it on desktop),
  // so we measure its real display width instead of window.innerWidth --
  // otherwise the render is done at a wider layout than the space it's
  // shown in, and the image gets visibly shrunk/compressed to fit.
  const previewContainerRef = useRef(null);
  const [previewWidth, setPreviewWidth] = useState(1280);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.round(el.clientWidth);
      if (w > 0) setPreviewWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (retryRef.current) clearTimeout(retryRef.current);

    function fetchPreview(isRetry) {
      previewAbortRef.current?.abort();
      const controller = new AbortController();
      previewAbortRef.current = controller;
      if (!isRetry) {
        setPreviewLoading(true);
        setPreviewError("");
      }

      fetch("/api/preview-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateKey,
          config: unlocked ? previewConfig : redactConfigForPreview(templateKey, previewConfig),
          // The actual display width of the preview panel (see the
          // ResizeObserver above), not the whole browser window -- so a
          // wide desktop with a sidebar next to the preview doesn't get
          // rendered wider than the space it's shown in.
          width: previewWidth,
        }),
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) {
            const body = await res.json().catch(() => null);
            throw new Error(body?.error || "Couldn't load the preview. Please try again.");
          }
          const degraded = res.headers.get("X-Preview-Degraded") === "1";
          const blob = await res.blob();
          return { blob, degraded };
        })
        .then(({ blob, degraded }) => {
          const url = URL.createObjectURL(blob);
          if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current);
          previewObjectUrlRef.current = url;
          setPreviewUrl(url);
          setPreviewLoading(false);
          setPreviewDegraded(degraded);
          // Fonts/photos hadn't finished loading due to a slow connection --
          // the render itself succeeded, so try once more shortly after,
          // when they've likely finished, to get the complete version
          // instead of leaving the visitor stuck on a partial one. Only
          // once (isRetry guard), so a genuinely slow/unreachable resource
          // can't turn into a retry loop.
          if (degraded && !isRetry) {
            retryRef.current = setTimeout(() => fetchPreview(true), 1800);
          }
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            setPreviewLoading(false);
            setPreviewError(err.message || "Couldn't render preview.");
          }
        });
    }

    // previewConfig only changes on an explicit commit (instant control,
    // text-field blur/Enter, or the Preview button), so a short debounce is
    // enough to coalesce rapid toggles without adding perceptible lag.
    debounceRef.current = setTimeout(() => fetchPreview(false), 120);

    return () => {
      clearTimeout(debounceRef.current);
      clearTimeout(retryRef.current);
    };
  }, [templateKey, previewConfig, unlocked, previewWidth]);

  // True when the form has edits the preview hasn't rendered yet (text typed
  // but not yet committed via blur / Enter / the Preview button).
  const previewStale = useMemo(
    () => JSON.stringify(config) !== JSON.stringify(previewConfig),
    [config, previewConfig]
  );

  // Push the current form state into the preview. No-op when the form already
  // matches what's rendered, so blurring an unchanged field (or clicking the
  // Preview button with nothing pending) never fires a wasted render.
  function commitPreview() {
    setPreviewConfig((prev) =>
      JSON.stringify(prev) === JSON.stringify(config) ? prev : structuredClone(config)
    );
  }

  useEffect(() => {
    const id = setInterval(() => {
      setRenderStageIdx((i) => (i + 1) % RENDER_STAGES.length);
    }, 900);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      previewAbortRef.current?.abort();
      if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current);
    };
  }, []);

  async function submitUnlock(e) {
    e.preventDefault();
    setUnlockSubmitting(true);
    setUnlockError("");
    try {
      const res = await fetch("/api/preview-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: unlockEmail, productId, templateKey }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Couldn't unlock the preview.");
      setUnlocked(true);
      try { sessionStorage.setItem("wyntek-preview-unlocked", "1"); } catch { /* storage unavailable */ }
      // Reuse it for checkout too, so they're not asked for their email twice.
      setEmail((prev) => prev || unlockEmail);
    } catch (err) {
      setUnlockError(err.message || "Couldn't unlock the preview.");
    } finally {
      setUnlockSubmitting(false);
    }
  }


  async function checkCouponCode() {
    if (!product || !couponCode.trim()) {
      setCouponStatus(null);
      return;
    }
    setCouponStatus({ checking: true });
    try {
      const res = await fetch("/api/coupons/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode.trim(), productId: product.id }),
      });
      const data = await res.json().catch(() => ({}));
      setCouponStatus(data.valid
        ? { valid: true, discountedPrice: data.discountedPrice, coupon: data.coupon }
        : { valid: false, error: data.error || "That code isn't valid." });
    } catch {
      setCouponStatus({ valid: false, error: "Could not check that code. Try again." });
    }
  }

  // set() updates the form. `commit` decides whether it also refreshes the
  // preview right away: instant controls (toggles, dropdowns, colour pickers)
  // pass commit=true; text fields pass commit=false and commit on blur/Enter.
  function set(path, value, commit = true) {
    setConfig((c) => {
      const next = structuredClone(c);
      const keys = path.split(".");
      let node = next;
      while (keys.length > 1) node = node[keys.shift()];
      node[keys[0]] = value;
      if (commit) setPreviewConfig(next);
      return next;
    });
  }

  // Text-field helper: type freely (no render), refresh preview on blur/Enter.
  // Usage: <input {...textField("siteName")} value={config.siteName} />
  function textField(path, transform) {
    return {
      onChange: (e) => set(path, transform ? transform(e.target.value) : e.target.value, false),
      onBlur: () => commitPreview(),
      onKeyDown: (e) => {
        if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
          e.preventDefault();
          commitPreview();
        }
      },
    };
  }

  async function buy(e) {
    e.preventDefault();
    if (!product) return;
    setBuying(true);
    setError("");
    try {
      const saveRes = await fetch("/api/customizer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey, config }),
      });
      const saved = await saveRes.json();
      if (!saveRes.ok) throw new Error();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          email,
          configId: saved.id,
          couponCode: couponStatus?.valid ? couponCode.trim() : undefined,
          hostingPlan: wantsHosting ? "monthly" : "none",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBuying(false);
    }
  }

  async function sendRequest(e) {
    e.preventDefault();
    setSendingRequest(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: email ? `Customizer visitor (${email})` : "Customizer visitor",
          email: email || "no-email@customizer.local",
          need: "Script feature request",
          message: request,
        }),
      });
      if (res.ok) {
        setRequestSent(true);
        setRequest("");
      }
    } finally {
      setSendingRequest(false);
    }
  }

  const meta = metaFor(templateKey);

  return (
    <main className="bg-aurora-soft min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/store" className="flex items-center gap-2 text-sm font-medium text-muted-600 transition hover:text-ink-900">
            <ArrowLeft size={16} /> Back to site
          </Link>
          <div className="font-mono-label flex items-center gap-2.5 text-[11px] font-medium tracking-[0.2em] text-accent-600">
            <span className="link-light" aria-hidden="true" />
            WYNTEK / {meta.label.toUpperCase()} CUSTOMIZER
          </div>
          <div className="hidden text-sm font-bold text-ink-900 sm:block">
            {product ? `\u20a6${Number(product.price).toLocaleString("en-NG")}` : ""}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-6 lg:grid-cols-[360px_1fr]">
        {/* Controls */}
        <div className="space-y-4">
          <div className="glass rounded-2xl p-5">
            <h2 className="font-display mb-4 flex items-center gap-2 text-lg font-bold text-ink-900">
              <Sparkles size={17} className="text-accent-600" /> Design your site
            </h2>
            {templateKey === "realestateElite"
              ? <RealEstateEliteControls config={config} set={set} textField={textField} commitPreview={commitPreview} />
              : templateKey === "realestatePro"
              ? <RealEstateProControls config={config} set={set} textField={textField} commitPreview={commitPreview} />
              : templateKey === "realestate"
              ? <RealEstateControls config={config} set={set} textField={textField} commitPreview={commitPreview} />
              : templateKey === "logisticsElite"
              ? <LogisticsControls config={config} set={set} textField={textField} commitPreview={commitPreview} tier="elite" />
              : templateKey === "logisticsPro"
              ? <LogisticsControls config={config} set={set} textField={textField} commitPreview={commitPreview} tier="pro" />
              : templateKey === "logistics"
              ? <LogisticsControls config={config} set={set} textField={textField} commitPreview={commitPreview} tier="base" />
              : uploadedMeta[templateKey]
              ? <ManifestControls config={config} set={set} textField={textField} meta={uploadedMeta[templateKey]} />
              : templateKey === "ecommerceElite"
              ? <EcommerceEliteControls config={config} set={set} textField={textField} commitPreview={commitPreview} />
              : templateKey === "ecommercePro"
              ? <EcommerceProControls config={config} set={set} textField={textField} commitPreview={commitPreview} />
              : <EcommerceControls config={config} set={set} textField={textField} commitPreview={commitPreview} />}
          </div>

          {/* Buy panel */}
          <div className="glass rounded-2xl p-5">
            {loadingProduct ? (
              <div className="flex items-center gap-2 text-sm text-muted-600">
                <Loader2 size={15} className="animate-spin" /> Loading...
              </div>
            ) : product ? (
              <form onSubmit={buy}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display font-bold text-ink-900">{product.title}</h3>
                  <div className="font-display text-xl font-bold text-accent-600">
                    {couponStatus?.valid ? (
                      <>
                        <span className="mr-1.5 text-sm font-normal text-muted-500 line-through">
                          &#8358;{Number(product.price).toLocaleString("en-NG")}
                        </span>
                        &#8358;{Number(couponStatus.discountedPrice).toLocaleString("en-NG")}
                      </>
                    ) : (
                      <>&#8358;{Number(product.price).toLocaleString("en-NG")}</>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-600">
                  Pay once, download your site with these exact choices baked in. Setup guide included.
                </p>
                <label htmlFor="c-email" className={`${labelClasses} mt-4`}>YOUR EMAIL</label>
                <input id="c-email" type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className={inputClasses} />

                {product.customizable && hostingInfo?.enabled && (
                  <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-line-strong bg-white/70 p-3 text-xs text-ink-900">
                    <input
                      type="checkbox"
                      checked={wantsHosting}
                      onChange={(e) => setWantsHosting(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="font-medium">
                        Add monthly hosting — &#8358;{Number(hostingInfo.priceNgn).toLocaleString("en-NG")}/mo
                      </span>
                      <span className="mt-0.5 block text-muted-600">
                        Point-and-click admin, auto-backups, free template updates, and order alerts.
                        Billed separately after checkout — you&apos;ll get a link to set it up.
                      </span>
                    </span>
                  </label>
                )}

                <label htmlFor="c-coupon" className={`${labelClasses} mt-4`}>COUPON CODE (OPTIONAL)</label>
                <div className="flex gap-2">
                  <input id="c-coupon" type="text" value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponStatus(null); }}
                    placeholder="SAVE20" className={`${inputClasses} uppercase`} />
                  <button type="button" onClick={checkCouponCode}
                    disabled={!couponCode.trim() || couponStatus?.checking}
                    className="flex-shrink-0 rounded-full border border-line-strong bg-white/70 px-4 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60">
                    {couponStatus?.checking ? <Loader2 size={13} className="animate-spin" /> : "Apply"}
                  </button>
                </div>
                {couponStatus?.valid && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-600">Code applied — discount above.</p>
                )}
                {couponStatus?.valid === false && (
                  <p className="mt-1.5 text-xs text-red-600">{couponStatus.error}</p>
                )}

                {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={buying}
                  className="btn-gradient mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60">
                  {buying ? <Loader2 size={15} className="animate-spin" /> : <ShoppingCart size={15} />}
                  {buying ? "Starting payment..." : "Buy my design"}
                </button>
                <p className="font-mono-label mt-2.5 text-center text-[10px] text-muted-500">
                  SECURE PAYSTACK CHECKOUT
                </p>
              </form>
            ) : (
              <p className="text-sm text-muted-600">
                This template isn&apos;t on sale right now. You can still play with the preview.
              </p>
            )}
          </div>

          {/* Feature request */}
          <div className="glass rounded-2xl p-5">
            <h3 className="font-display flex items-center gap-2 font-bold text-ink-900">
              <Palette size={15} className="text-accent-600" /> Missing something?
            </h3>
            {requestSent ? (
              <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700">
                <Check size={15} /> Got it! We&apos;ll look into it and may add it as a feature.
              </p>
            ) : (
              <form onSubmit={sendRequest}>
                <p className="mt-1 text-xs text-muted-600">
                  Tell us what feature you need and we&apos;ll consider building it (or quote it as a custom add-on).
                </p>
                <textarea rows={2} required value={request}
                  onChange={(e) => setRequest(e.target.value)}
                  placeholder="e.g. I need delivery fee calculation by state"
                  className={`mt-3 resize-y ${inputClasses}`} />
                <button type="submit" disabled={sendingRequest || !request.trim()}
                  className="mt-2.5 flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60">
                  {sendingRequest ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  Send request
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Preview */}
        <div className="glass overflow-hidden rounded-2xl">
          <div className="flex items-center gap-2 border-b border-line bg-white/70 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="font-mono-label ml-3 hidden text-[10px] tracking-wide text-muted-500 sm:inline">
              {unlocked ? "PREVIEW · YOUR REAL PHOTOS & CONTACT INFO" : "PREVIEW · DEMO PHOTOS & CONTACT INFO"}
            </span>
            <button
              type="button"
              onClick={commitPreview}
              disabled={previewLoading || !previewStale}
              title={previewStale ? "Refresh the preview with your latest changes" : "Preview is up to date"}
              className={`ml-auto flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition disabled:cursor-default ${
                previewStale && !previewLoading
                  ? "btn-gradient text-white"
                  : "border border-line-strong bg-white/70 text-muted-500"
              }`}
            >
              {previewLoading ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              {previewStale && !previewLoading ? "Preview changes" : "Preview"}
            </button>
          </div>
          <div ref={previewContainerRef} className="relative h-[78vh] min-h-[560px] w-full bg-white">
            <div className="h-full w-full overflow-auto">
              {previewUrl && (
                /* eslint-disable-next-line @next/next/no-img-element -- server-rendered screenshot, not a Next static asset */
                <img src={previewUrl} alt="Preview of your website" className="w-full" />
              )}
            </div>
            {/* Overlays are a sibling of the scrolling div, not a child, so they
                stay pinned over whatever's currently in view instead of
                scrolling away with the image underneath. */}
            {previewError && !previewLoading && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/90 px-6 text-center">
                <span className="text-sm font-medium text-red-600">{previewError}</span>
                <span className="text-xs text-muted-500">This is on our end, not yours — please try again in a moment.</span>
              </div>
            )}
            {previewDegraded && previewUrl && !previewLoading && !previewError && (
              <div className="pointer-events-none absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line-strong bg-white/95 px-3.5 py-1.5 text-xs text-muted-700 shadow-sm">
                <Loader2 size={12} className="animate-spin text-accent-600" />
                Slow connection — some images/fonts are still loading. Refreshing…
              </div>
            )}
            {!previewError && (previewLoading || !previewUrl) && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 bg-white/80">
                <div className="flex w-52 flex-col gap-2">
                  <div className="h-3 w-2/3 animate-pulse rounded bg-accent-200" style={{ animationDelay: "0ms" }} />
                  <div className="h-3 w-full animate-pulse rounded bg-accent-200" style={{ animationDelay: "150ms" }} />
                  <div className="h-20 w-full animate-pulse rounded bg-accent-200/70" style={{ animationDelay: "300ms" }} />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-accent-200" style={{ animationDelay: "450ms" }} />
                </div>
                <span className="font-mono-label text-[10px] tracking-wide text-muted-500">
                  {previewUrl ? RENDER_STAGES[renderStageIdx] : "Rendering your preview…"}
                </span>
              </div>
            )}
            {!unlocked && (
              <div className="absolute inset-x-0 bottom-0 border-t border-line bg-white/95 px-5 py-3.5 backdrop-blur">
                <form onSubmit={submitUnlock} className="flex flex-wrap items-center gap-2.5">
                  <Lock size={14} className="shrink-0 text-muted-500" />
                  <p className="mr-1 text-xs text-muted-700">
                    Previewing with demo photos &amp; contact info. Enter your email to see your real ones.
                  </p>
                  <input
                    type="email"
                    required
                    value={unlockEmail}
                    onChange={(e) => setUnlockEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-w-[180px] flex-1 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs focus:border-accent-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={unlockSubmitting}
                    className="flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-ink-900/90 disabled:opacity-60"
                  >
                    {unlockSubmitting ? <Loader2 size={12} className="animate-spin" /> : null}
                    Unlock preview
                  </button>
                  {unlockError && <span className="w-full text-xs text-red-600">{unlockError}</span>}
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function CustomizePage() {
  return (
    <Suspense
      fallback={
        <main className="bg-aurora flex min-h-screen items-center justify-center">
          <Loader2 className="animate-spin text-accent-600" size={28} />
        </main>
      }
    >
      <CustomizerInner />
    </Suspense>
  );
}
