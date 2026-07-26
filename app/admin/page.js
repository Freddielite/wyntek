"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";

// Mirrors the keys registered in lib/templates.js — kept as a plain
// client-side list since that lib touches the filesystem.
const CUSTOMIZER_TEMPLATES = [
  { key: "ecommerce", label: "Online Store" },
  { key: "ecommercePro", label: "Online Store Pro" },
  { key: "ecommerceElite", label: "Online Store Elite" },
  { key: "realestate", label: "Real Estate" },
  { key: "realestatePro", label: "Real Estate Pro" },
  { key: "realestateElite", label: "Real Estate Elite" },
];
import {
  Plus, Pencil, Trash2, X, LogOut, ExternalLink, UploadCloud, Loader2,
  AlertTriangle, FolderKanban, Inbox, Mail, MailOpen, Globe, Check, Quote, Download,
  FileText, LayoutDashboard, Search, CalendarClock, Sheet, FileSignature, Copy, ArrowRight,
  Settings, ImagePlus, ShoppingBag, PackageOpen, Users, Tag, TrendingUp,
  Wallet, BarChart3, Zap, ReceiptText, Sparkles, Eye,
} from "lucide-react";

const EMPTY = { tag: "", title: "", desc: "", stats: "", link: "", image: "" };

const STATUS_META = {
  new: { label: "NEW", chip: "border-accent-500/40 bg-accent-100 text-accent-600" },
  contacted: { label: "CONTACTED", chip: "border-amber-300 bg-amber-50 text-amber-700" },
  won: { label: "WON", chip: "border-emerald-300 bg-emerald-50 text-emerald-700" },
  lost: { label: "LOST", chip: "border-line-strong bg-white/70 text-muted-500" },
};
const STATUS_ORDER = ["new", "contacted", "won", "lost"];

// Mirrors FEATURE_REQUEST_NEED / FEATURE_STATUSES in lib/leads.js (kept as
// a plain client-side string/list for the same reason CUSTOMIZER_TEMPLATES
// is above -- that module touches the filesystem).
const FEATURE_REQUEST_NEED = "Script feature request";
const FEATURE_STATUS_META = {
  pending: { label: "PENDING", chip: "border-line-strong bg-white/70 text-muted-600" },
  "building-in": { label: "BUILDING IN", chip: "border-accent-500/40 bg-accent-100 text-accent-600" },
  "custom-quote": { label: "CUSTOM QUOTE", chip: "border-amber-300 bg-amber-50 text-amber-700" },
  declined: { label: "DECLINED", chip: "border-line-strong bg-white/70 text-muted-500" },
};
const FEATURE_STATUS_ORDER = ["pending", "building-in", "custom-quote", "declined"];

const CUR = { NGN: "\u20a6", USD: "$", EUR: "\u20ac", GBP: "\u00a3" };
const EMPTY_ITEM = { desc: "", amount: "" };

function invoiceTotal(inv) {
  const sub = (inv.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
  return Math.max(0, sub - (Number(inv.discount) || 0) - (Number(inv.deposit) || 0));
}

function money(n, currency) {
  return `${CUR[currency] || ""}${Number(n).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

function today(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [defaultPassword, setDefaultPassword] = useState(false);

  const [tab, setTab] = useState("overview");
  const [projects, setProjects] = useState([]);
  const [leads, setLeads] = useState([]);
  const [previewUnlocks, setPreviewUnlocks] = useState([]);
  const [leadsView, setLeadsView] = useState("contact");
  const [testimonials, setTestimonials] = useState([]);
  const [tForm, setTForm] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [iForm, setIForm] = useState(null);
  const [site, setSite] = useState(null);
  const [siteSaved, setSiteSaved] = useState(false);
  const [shopProducts, setShopProducts] = useState([]);
  const [uploadedTemplates, setUploadedTemplates] = useState([]);
  const [uploadingTemplate, setUploadingTemplate] = useState(false);
  const allTemplateOptions = useMemo(
    () => [...CUSTOMIZER_TEMPLATES, ...uploadedTemplates.map((t) => ({ key: t.key, label: t.label + " (uploaded)" }))],
    [uploadedTemplates]
  );
  const [purchases, setPurchases] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [renewedLinks, setRenewedLinks] = useState({});
  const [renewingId, setRenewingId] = useState(null);
  const [resolutionNoteDrafts, setResolutionNoteDrafts] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [verifyResults, setVerifyResults] = useState({});
  const [recoveringId, setRecoveringId] = useState(null);
  const [recoverNeedsProduct, setRecoverNeedsProduct] = useState({});
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramTestResult, setTelegramTestResult] = useState(null);
  const [testingDigest, setTestingDigest] = useState(false);
  const [digestTestResult, setDigestTestResult] = useState(null);
  const [couponForm, setCouponForm] = useState({ code: "", type: "percent", value: "", maxUses: "", expiresAt: "" });
  const [couponFormOpen, setCouponFormOpen] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [expandedCustomer, setExpandedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [prodForm, setProdForm] = useState(null);
  const [uploadingZip, setUploadingZip] = useState(false);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [scriptEntries, setScriptEntries] = useState([]);
  const [scriptEntry, setScriptEntry] = useState("");
  const [paystackReady, setPaystackReady] = useState(true);
  const [backingUp, setBackingUp] = useState(false);
  // Custom confirm modal, replaces window.confirm() everywhere below.
  // { message, danger, onConfirm } or null when closed.
  const [confirmDialog, setConfirmDialog] = useState(null);
  function askConfirm(message, onConfirm, danger = true) {
    setConfirmDialog({ message, onConfirm, danger });
  }
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState("");
  const [txPage, setTxPage] = useState(1);
  const [txPageCount, setTxPageCount] = useState(null);
  const [txStatusFilter, setTxStatusFilter] = useState("");
  const [txLoaded, setTxLoaded] = useState(false);
  const [refundDrafts, setRefundDrafts] = useState({});
  const [refundingRef, setRefundingRef] = useState(null);
  const [refundResults, setRefundResults] = useState({});

  const [sites, setSites] = useState([]);
  const [sitesLoading, setSitesLoading] = useState(false);
  const [sitesError, setSitesError] = useState("");
  const [sitesLoaded, setSitesLoaded] = useState(false);
  const [sitePage, setSitePage] = useState(1);
  const [sitePageSize] = useState(20);
  const [siteTotal, setSiteTotal] = useState(0);
  const [siteTotalPages, setSiteTotalPages] = useState(1);
  const [siteActionBusy, setSiteActionBusy] = useState(null); // siteId currently mid-action
  const [hostingStats, setHostingStats] = useState(null);
  const [hostingPriceInput, setHostingPriceInput] = useState("");
  const [savingHostingPrice, setSavingHostingPrice] = useState(false);
  const [hostingPurchaseBusy, setHostingPurchaseBusy] = useState(null); // purchase id currently mid-action
  const [subscriberSearch, setSubscriberSearch] = useState("");
  const [hostingPriceSaved, setHostingPriceSaved] = useState(false);
  const [revealedPasswords, setRevealedPasswords] = useState({}); // siteId -> freshly reset password
  const [siteSearch, setSiteSearch] = useState("");
  const [copiedLinkId, setCopiedLinkId] = useState(null);

  async function copyDownloadLink(id, token) {
    if (!token) return;
    const link = `${window.location.origin}/download/${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLinkId(id);
      setTimeout(() => setCopiedLinkId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      // clipboard may be unavailable -- nothing else to fall back to here,
      // unlike the dispute resend flow this has no email-send alternative
    }
  }

  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [openLead, setOpenLead] = useState(null);
  const [filter, setFilter] = useState("all");
  const [leadSearch, setLeadSearch] = useState("");
  const [invSearch, setInvSearch] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const unread = useMemo(() => leads.filter((l) => !l.read).length, [leads]);
  const newCount = useMemo(() => leads.filter((l) => l.status === "new").length, [leads]);
  const openDisputes = useMemo(() => disputes.filter((d) => d.status === "open").length, [disputes]);
  // Feature requests get their own triage view (see featureGroups above)
  // rather than sitting scattered through the general sales pipeline.
  const contactLeads = useMemo(() => leads.filter((l) => l.need !== FEATURE_REQUEST_NEED), [leads]);
  const filteredLeads = useMemo(() => {
    let list = filter === "all" ? contactLeads : contactLeads.filter((l) => l.status === filter);
    const q = leadSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((l) =>
        [l.name, l.email, l.need, l.message, l.notes].join(" ").toLowerCase().includes(q)
      );
    }
    return list;
  }, [leads, filter, leadSearch]);

  // Feature requests already land in the general leads pipeline (tagged via
  // `need`), pulled out here into their own grouped view so the same ask
  // from multiple buyers is visible as one cluster instead of scattered
  // through the general lead list -- that's the actual signal for "build
  // this into the template" vs. "quote it as one-off custom work".
  const featureLeads = useMemo(
    () => leads.filter((l) => l.need === FEATURE_REQUEST_NEED),
    [leads]
  );
  const featureGroups = useMemo(() => {
    const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
    const groups = new Map();
    featureLeads.forEach((l) => {
      const key = norm(l.message);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(l);
    });
    return Array.from(groups.values())
      .map((items) => ({ items: items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) }))
      .sort((a, b) => b.items.length - a.items.length || new Date(b.items[0].createdAt) - new Date(a.items[0].createdAt));
  }, [featureLeads]);

  const realInvoices = useMemo(() => invoices.filter((i) => i.kind !== "quote"), [invoices]);
  const quotes = useMemo(() => invoices.filter((i) => i.kind === "quote"), [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return realInvoices;
    return realInvoices.filter((i) =>
      [i.number, i.client, i.email].join(" ").toLowerCase().includes(q)
    );
  }, [realInvoices, invSearch]);

  const dueLeads = useMemo(() => {
    const t = today();
    return leads.filter(
      (l) => l.need !== FEATURE_REQUEST_NEED && l.followUp && l.followUp <= t && l.status !== "won" && l.status !== "lost"
    );
  }, [leads]);

  // Financials per currency
  const finance = useMemo(() => {
    const month = new Date().toISOString().slice(0, 7);
    const rev = {}, revMonth = {}, owed = {};
    for (const inv of invoices) {
      if (inv.kind === "quote") continue;
      const sub = (inv.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
      const earned = Math.max(0, sub - (Number(inv.discount) || 0));
      const bal = invoiceTotal(inv);
      if (inv.status === "paid") {
        rev[inv.currency] = (rev[inv.currency] || 0) + earned;
        if ((inv.date || "").startsWith(month)) {
          revMonth[inv.currency] = (revMonth[inv.currency] || 0) + earned;
        }
      } else {
        owed[inv.currency] = (owed[inv.currency] || 0) + bal;
      }
    }
    // Script sales are always paid-in-full and always NGN
    for (const pu of purchases) {
      const amt = Number(pu.amount) || 0;
      rev.NGN = (rev.NGN || 0) + amt;
      if ((pu.createdAt || "").startsWith(month)) {
        revMonth.NGN = (revMonth.NGN || 0) + amt;
      }
    }
    return { rev, revMonth, owed };
  }, [invoices, purchases]);

  // Last 6 months of combined revenue (paid invoices in NGN + all script
  // sales), for the Overview chart. Non-NGN invoices are excluded from the
  // chart to keep a single consistent currency — they still count in the
  // "Revenue this month"/"All time" figures above.
  const revenueByMonth = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString("en-US", { month: "short" }), total: 0 });
    }
    const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
    for (const inv of invoices) {
      if (inv.kind === "quote" || inv.status !== "paid" || inv.currency !== "NGN") continue;
      const key = (inv.date || "").slice(0, 7);
      if (byKey[key]) {
        const sub = (inv.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
        byKey[key].total += Math.max(0, sub - (Number(inv.discount) || 0));
      }
    }
    for (const pu of purchases) {
      const key = (pu.createdAt || "").slice(0, 7);
      if (byKey[key]) byKey[key].total += Number(pu.amount) || 0;
    }
    return months;
  }, [invoices, purchases]);

  // One row per unique buyer email, combining their purchases/disputes/leads.
  const customers = useMemo(() => {
    const byEmail = {};
    function bucket(email) {
      const key = String(email || "").trim().toLowerCase();
      if (!key) return null;
      if (!byEmail[key]) {
        byEmail[key] = { email: key, purchases: [], disputes: [], leads: [], totalSpent: 0, lastActivity: "" };
      }
      return byEmail[key];
    }
    for (const pu of purchases) {
      const b = bucket(pu.email);
      if (!b) continue;
      b.purchases.push(pu);
      b.totalSpent += Number(pu.amount) || 0;
      if (pu.createdAt > b.lastActivity) b.lastActivity = pu.createdAt;
    }
    for (const d of disputes) {
      const b = bucket(d.email);
      if (!b) continue;
      b.disputes.push(d);
      if (d.createdAt > b.lastActivity) b.lastActivity = d.createdAt;
    }
    for (const l of leads) {
      const b = bucket(l.email);
      if (!b) continue;
      b.leads.push(l);
      if (l.createdAt > b.lastActivity) b.lastActivity = l.createdAt;
    }
    return Object.values(byEmail).sort((a, b) => b.totalSpent - a.totalSpent || b.lastActivity.localeCompare(a.lastActivity));
  }, [purchases, disputes, leads]);

  const recentActivity = useMemo(() => {
    const acts = [
      ...leads.map((l) => ({ t: l.createdAt, label: `Lead: ${l.name}`, sub: l.need || l.email, tab: "leads" })),
      ...invoices.map((i) => ({
        t: i.createdAt,
        label: `${i.kind === "quote" ? "Quote" : "Invoice"} ${i.number}: ${i.client}`,
        sub: `${money(invoiceTotal(i), i.currency)} · ${i.status}`,
        tab: i.kind === "quote" ? "quotes" : "invoices",
      })),
      ...purchases.map((pu) => {
        const prod = shopProducts.find((p) => p.id === pu.productId);
        return {
          t: pu.createdAt,
          label: `Sale: ${prod?.title || "Deleted script"}`,
          sub: `${money(pu.amount, "NGN")} · ${pu.email}`,
          tab: "shop",
        };
      }),
      ...disputes.map((d) => ({
        t: d.createdAt,
        label: `Dispute: ${d.productTitle}`,
        sub: `${d.reason} · ${d.email}`,
        tab: "disputes",
      })),
    ];
    return acts.filter((a) => a.t).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 8);
  }, [leads, invoices, purchases, shopProducts, disputes]);

  const unpaidCount = useMemo(
    () => invoices.filter((i) => i.status === "unpaid").length,
    [invoices]
  );

  // Average order value across paid NGN invoices + script sales, for the
  // Overview stat card.
  const avgOrderValue = useMemo(() => {
    let total = 0, count = 0;
    for (const inv of invoices) {
      if (inv.kind === "quote" || inv.status !== "paid" || inv.currency !== "NGN") continue;
      const sub = (inv.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
      total += Math.max(0, sub - (Number(inv.discount) || 0));
      count += 1;
    }
    for (const pu of purchases) {
      total += Number(pu.amount) || 0;
      count += 1;
    }
    return count > 0 ? total / count : 0;
  }, [invoices, purchases]);

  // Best-selling scripts by revenue, for the Overview "Top scripts" panel.
  const topScripts = useMemo(() => {
    const byProduct = {};
    for (const pu of purchases) {
      const key = pu.productId;
      if (!byProduct[key]) byProduct[key] = { productId: key, count: 0, revenue: 0 };
      byProduct[key].count += 1;
      byProduct[key].revenue += Number(pu.amount) || 0;
    }
    return Object.values(byProduct)
      .map((p) => ({ ...p, title: shopProducts.find((sp) => sp.id === p.productId)?.title || "Deleted script" }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);
  }, [purchases, shopProducts]);

  function moneyList(map) {
    const entries = Object.entries(map);
    if (entries.length === 0) return money(0, "NGN");
    return entries.map(([c, v]) => money(v, c)).join(" + ");
  }

  /* ---------- data ---------- */

  async function loadAll(pass, silent = false) {
    if (!silent) setLoading(true);
    const [pRes, lRes, tRes, iRes, sRes, shRes, puRes, dRes, cRes, pdRes] = await Promise.all([
      fetch("/api/projects"),
      fetch("/api/leads", { headers: { "x-admin-password": pass } }),
      fetch("/api/testimonials"),
      fetch("/api/invoices", { headers: { "x-admin-password": pass } }),
      fetch("/api/site"),
      fetch("/api/products", { headers: { "x-admin-password": pass } }),
      fetch("/api/purchases", { headers: { "x-admin-password": pass } }),
      fetch("/api/disputes", { headers: { "x-admin-password": pass } }),
      fetch("/api/coupons", { headers: { "x-admin-password": pass } }),
      fetch("/api/preview-unlock", { headers: { "x-admin-password": pass } }),
    ]);
    const pData = await pRes.json();
    setProjects(pData.projects || []);
    setDefaultPassword(!!pData.defaultPassword);
    if (lRes.ok) {
      const lData = await lRes.json();
      setLeads(lData.leads || []);
    }
    if (tRes.ok) {
      const tData = await tRes.json();
      setTestimonials(tData.testimonials || []);
    }
    if (iRes.ok) {
      const iData = await iRes.json();
      setInvoices(iData.invoices || []);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setSite((prev) => prev ?? sData.site);
    }
    if (shRes.ok) {
      const shData = await shRes.json();
      setShopProducts(shData.products || []);
      setPaystackReady(!!shData.paystackConfigured);
    }
    if (puRes.ok) {
      const puData = await puRes.json();
      setPurchases(puData.purchases || []);
    }
    if (dRes.ok) {
      const dData = await dRes.json();
      setDisputes(dData.disputes || []);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setCoupons(cData.coupons || []);
    }
    if (pdRes.ok) {
      const pdData = await pdRes.json();
      setPreviewUnlocks(pdData.unlocks || []);
    }
    fetch("/api/templates")
      .then((r) => r.json())
      .then((d) => setUploadedTemplates(d.templates || []))
      .catch(() => {});
    setLoading(false);
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("wyntek-admin-pass");
    if (saved) {
      setPassword(saved);
      setAuthed(true);
      loadAll(saved);
    }
  }, []);

  // Background refresh: poll while the tab is visible, refetch on focus
  useEffect(() => {
    if (!authed || !password) return;
    const refresh = () => {
      if (!document.hidden) loadAll(password, true);
    };
    const id = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [authed, password]);

  // Show waiting-lead count in the browser tab title
  useEffect(() => {
    document.title = newCount > 0 ? `(${newCount}) Wyntek Admin` : "Wyntek Admin";
  }, [newCount]);

  // Live Paystack data, not something worth pulling on every page load --
  // fetch the first time the Transactions tab is actually opened.
  useEffect(() => {
    if (tab === "transactions" && !txLoaded && paystackReady) {
      loadTransactions(1, txStatusFilter);
    }
  }, [tab, txLoaded, paystackReady]);

  // Sites (and hosting/subscription status within it) change from outside
  // this dashboard entirely -- a buyer subscribing, a webhook locking a
  // site -- so re-fetch every time this tab is opened rather than only
  // once per admin session. Cheap enough (one paginated request) that
  // there's no real cost to it, and it's the difference between "this
  // reflects what's actually happening" and a stale snapshot from
  // whenever the dashboard was first opened.
  useEffect(() => {
    if (tab === "sites") {
      loadSites({ page: sitesLoaded ? sitePage : 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Keep the price input in sync with the saved setting -- but only when
  // it hasn't been touched yet (an empty string means "never edited this
  // session"), so a background refresh from loadAll() can't clobber
  // something the admin is mid-typing.
  useEffect(() => {
    if (site && hostingPriceInput === "") {
      setHostingPriceInput(String(site.hostingPriceNgn ?? ""));
    }
  }, [site]);

  // Search is now server-side (it runs over every site, not just the
  // current page), so typing needs to trigger a reload -- debounced so
  // every keystroke doesn't fire its own request, and reset back to page 1
  // since a new search term can easily have fewer pages than the old one.
  useEffect(() => {
    if (tab !== "sites" || !sitesLoaded) return;
    const t = setTimeout(() => {
      loadSites({ page: 1 });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteSearch]);

  /* ---------- auth ---------- */

  async function login(e) {
    e.preventDefault();
    if (!password.trim()) return;
    setError("");
    setLoggingIn(true);
    try {
      const cleaned = password.trim();
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "x-admin-password": cleaned },
      });
      if (!res.ok) {
        if (res.status === 401) {
          const data = await res.json().catch(() => ({}));
          setError(
            data.customPassword
              ? "Wrong password. This server has a custom password set in .env.local, so the default wyntek-admin will NOT work. Use the one from that file, or delete the file and restart to go back to the default."
              : "Wrong password. This server expects the default: wyntek-admin (all lowercase, with the hyphen)."
          );
        } else {
          setError(`Server error (${res.status}). Check the terminal running the site.`);
        }
        return;
      }
      sessionStorage.setItem("wyntek-admin-pass", cleaned);
      setAuthed(true);
      loadAll(password);
    } catch {
      setError("Could not reach the server. Is the site running (npm run dev)?");
    } finally {
      setLoggingIn(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("wyntek-admin-pass");
    setAuthed(false);
    setPassword("");
  }

  function handleUnauthorized() {
    setError("Session rejected. Log in again with the correct password.");
    logout();
  }

  /* ---------- projects ---------- */

  async function uploadImage(file) {
    setUploading(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "x-admin-password": password },
      body: fd,
    });
    setUploading(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Upload failed");
    setForm((f) => ({ ...f, image: data.path }));
  }

  async function saveProject(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      tag: form.tag,
      title: form.title,
      desc: form.desc,
      link: form.link,
      image: form.image,
      stats: form.stats.split(",").map((s) => s.trim()).filter(Boolean),
    };
    const res = await fetch(form.id ? `/api/projects/${form.id}` : "/api/projects", {
      method: form.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Save failed");
    setForm(null);
    loadAll(password);
  }

  async function removeProject(id) {
    askConfirm("Delete this project? This can't be undone.", async () => {
      const res = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) loadAll(password);
    });
  }

  /* ---------- leads ---------- */

  async function patchLead(id, patch) {
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(patch),
    });
    if (res.status === 401) {
      handleUnauthorized();
      return false;
    }
    if (res.ok) {
      setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
      setOpenLead((o) => (o && o.id === id ? { ...o, ...patch } : o));
      return true;
    }
    return false;
  }

  function setLeadRead(lead, read) {
    return patchLead(lead.id, { read });
  }

  async function saveNotes() {
    setSavingNotes(true);
    await patchLead(openLead.id, { notes: notesDraft });
    setSavingNotes(false);
  }

  async function removeLead(id) {
    askConfirm("Delete this lead?", async () => {
      const res = await fetch(`/api/leads/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) {
        setLeads((ls) => ls.filter((l) => l.id !== id));
        setOpenLead(null);
      }
    });
  }

  async function saveTestimonial(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch(
      tForm.id ? `/api/testimonials/${tForm.id}` : "/api/testimonials",
      {
        method: tForm.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ name: tForm.name, role: tForm.role, quote: tForm.quote }),
      }
    );
    setSaving(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Save failed");
    setTForm(null);
    loadAll(password);
  }

  async function removeTestimonial(id) {
    askConfirm("Delete this testimonial?", async () => {
      const res = await fetch(`/api/testimonials/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) loadAll(password);
    });
  }

  async function downloadCsv(kind) {
    setError("");
    try {
      const res = await fetch(`/api/export/${kind}`, { headers: { "x-admin-password": password } });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return setError("Export failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wyntek-${kind}-${today()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Export failed.");
    }
  }

  async function downloadBackup() {
    setBackingUp(true);
    setError("");
    try {
      const res = await fetch("/api/backup", { headers: { "x-admin-password": password } });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return setError("Backup failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wyntek-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Backup failed.");
    } finally {
      setBackingUp(false);
    }
  }

  function nextNumber(kind) {
    const year = new Date().getFullYear();
    if (kind === "quote") {
      return `WYN-Q-${year}-${String(quotes.length + 1).padStart(3, "0")}`;
    }
    return `WYN-${year}-${String(realInvoices.length + 1).padStart(3, "0")}`;
  }

  function newInvoiceForm(fromLead = null, kind = "invoice") {
    if (fromLead && !fromLead.id) fromLead = null; // ignore click events passed by onClick
    if (fromLead) {
      setOpenLead(null);
      setTab(kind === "quote" ? "quotes" : "invoices");
    }
    setIForm({
      kind,
      leadId: fromLead ? fromLead.id : "",
      quoteId: "",
      number: nextNumber(kind),
      client: fromLead ? fromLead.name : "",
      email: fromLead ? fromLead.email : "",
      phone: "",
      date: today(),
      dueDate: today(14),
      currency: "NGN",
      items: [fromLead && fromLead.need ? { desc: fromLead.need, amount: "" } : { ...EMPTY_ITEM }],
      discount: "",
      deposit: "",
      paymentDetails: invoices.find((i) => i.paymentDetails)?.paymentDetails || "",
      notes: "",
      status: kind === "quote" ? "sent" : "unpaid",
    });
  }

  function duplicateDoc(inv) {
    setIForm({
      kind: inv.kind || "invoice",
      leadId: "",
      quoteId: "",
      number: nextNumber(inv.kind || "invoice"),
      client: inv.client,
      email: inv.email,
      phone: inv.phone,
      date: today(),
      dueDate: today(14),
      currency: inv.currency,
      items: inv.items.map((it) => ({ desc: it.desc, amount: String(it.amount) })),
      discount: inv.discount ? String(inv.discount) : "",
      deposit: inv.deposit ? String(inv.deposit) : "",
      paymentDetails: inv.paymentDetails,
      notes: inv.notes,
      status: inv.kind === "quote" ? "sent" : "unpaid",
    });
  }

  async function convertQuote(quote) {
    setError("");
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({
        kind: "invoice",
        leadId: quote.leadId,
        quoteId: quote.id,
        number: nextNumber("invoice"),
        client: quote.client,
        email: quote.email,
        phone: quote.phone,
        date: today(),
        dueDate: today(14),
        currency: quote.currency,
        items: quote.items,
        discount: quote.discount,
        deposit: quote.deposit,
        paymentDetails: quote.paymentDetails,
        notes: quote.notes,
        status: "unpaid",
      }),
    });
    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) return setError("Could not convert the quote.");
    await fetch(`/api/invoices/${quote.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ status: "accepted" }),
    });
    setTab("invoices");
    loadAll(password);
  }

  async function saveInvoice(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...iForm,
      kind: iForm.kind || "invoice",
      items: iForm.items
        .filter((it) => it.desc.trim())
        .map((it) => ({ desc: it.desc, amount: Number(it.amount) || 0 })),
      discount: Number(iForm.discount) || 0,
      deposit: Number(iForm.deposit) || 0,
    };
    const res = await fetch(iForm.id ? `/api/invoices/${iForm.id}` : "/api/invoices", {
      method: iForm.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Save failed");
    setIForm(null);
    loadAll(password);
  }

  async function removeInvoice(id) {
    askConfirm("Delete this invoice?", async () => {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) loadAll(password);
    });
  }

  async function toggleInvoicePaid(inv) {
    const status = inv.status === "paid" ? "unpaid" : "paid";
    const res = await fetch(`/api/invoices/${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ status }),
    });
    if (res.status === 401) return handleUnauthorized();
    if (res.ok) setInvoices((list) => list.map((i) => (i.id === inv.id ? { ...i, status } : i)));
  }

  async function downloadInvoice(inv) {
    setError("");
    try {
      const res = await fetch(`/api/invoices/${inv.id}/html`, {
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return setError("Could not generate the invoice.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inv.kind === "quote" ? "quote" : "invoice"}-${inv.number.replace(/[^a-zA-Z0-9-_]/g, "_")}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not generate the invoice.");
    }
  }

  async function saveSite(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSiteSaved(false);
    const res = await fetch("/api/site", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(site),
    });
    setSaving(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Save failed");
    setSite(data.site);
    setSiteSaved(true);
    setTimeout(() => setSiteSaved(false), 3500);
  }

  async function uploadWorkspacePhoto(file) {
    setUploading(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "x-admin-password": password },
      body: fd,
    });
    setUploading(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Upload failed");
    setSite((s2) => ({ ...s2, workspacePhoto: data.path }));
  }

  async function saveShopProduct(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...prodForm,
      price: Number(prodForm.price) || 0,
      highlights: prodForm.highlights.split(",").map((h) => h.trim()).filter(Boolean),
    };
    const res = await fetch(prodForm.id ? `/api/products/${prodForm.id}` : "/api/products", {
      method: prodForm.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Save failed");
    setProdForm(null);
    loadAll(password);
  }

  async function removeShopProduct(id) {
    askConfirm("Delete this script? Buyers with existing links will lose access.", async () => {
      const res = await fetch(`/api/products/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) loadAll(password);
    });
  }

  /* ---------- disputes ---------- */

  async function toggleDisputeStatus(dispute) {
    const status = dispute.status === "open" ? "resolved" : "open";
    const body = { status };
    if (status === "resolved") {
      body.resolutionNote = resolutionNoteDrafts[dispute.id] || "";
    }
    const res = await fetch(`/api/disputes/${dispute.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(body),
    });
    if (res.status === 401) return handleUnauthorized();
    if (res.ok) {
      setDisputes((list) =>
        list.map((d) => (d.id === dispute.id ? { ...d, status, ...(status === "resolved" ? { resolutionNote: body.resolutionNote } : {}) } : d))
      );
    }
  }

  async function sendDisputeReply(dispute) {
    const text = (replyDrafts[dispute.id] || "").trim();
    if (!text) return;
    setSendingReplyId(dispute.id);
    try {
      const res = await fetch(`/api/disputes/${dispute.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ text }),
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDisputes((list) => list.map((d) => (d.id === dispute.id ? data.dispute : d)));
        setReplyDrafts((m) => ({ ...m, [dispute.id]: "" }));
      }
    } finally {
      setSendingReplyId(null);
    }
  }

  async function testTelegram() {
    setTestingTelegram(true);
    setTelegramTestResult(null);
    try {
      const res = await fetch("/api/notify-test", {
        method: "POST",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      setTelegramTestResult(data);
    } catch {
      setTelegramTestResult({ sent: false, reason: "Could not reach the server." });
    } finally {
      setTestingTelegram(false);
    }
  }

  // Checks a dispute's claimed reference against Paystack's own records —
  // this is the actual proof-of-payment, not the buyer's word for it.
  async function verifyDisputePayment(dispute) {
    setVerifyingId(dispute.id);
    try {
      const res = await fetch(`/api/disputes/${dispute.id}/verify-payment`, {
        method: "POST",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      setVerifyResults((m) => ({ ...m, [dispute.id]: data }));
    } finally {
      setVerifyingId(null);
    }
  }

  // Once Paystack confirms the payment was real and no purchase exists yet,
  // creates the missing purchase record and emails the buyer their link.
  async function recoverDispute(dispute, productId) {
    setRecoveringId(dispute.id);
    try {
      const res = await fetch(`/api/disputes/${dispute.id}/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify(productId ? { productId } : {}),
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (data.needsProduct) {
        setRecoverNeedsProduct((m) => ({ ...m, [dispute.id]: data.products }));
        return;
      }
      if (!res.ok) {
        setVerifyResults((m) => ({ ...m, [dispute.id]: { ...(m[dispute.id] || {}), recoverError: data.error } }));
        return;
      }
      setRecoverNeedsProduct((m) => {
        const next = { ...m };
        delete next[dispute.id];
        return next;
      });
      loadAll(password, true);
    } finally {
      setRecoveringId(null);
    }
  }

  // Pulls straight from Paystack (not our local purchases.json) -- loaded
  // on demand the first time the Transactions tab is opened, since it's a
  // live API call rather than something worth fetching on every page load.
  async function loadTransactions(page = 1, status = txStatusFilter) {
    setTxLoading(true);
    setTxError("");
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      const res = await fetch(`/api/paystack/transactions?${params.toString()}`, {
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTxError(data.error || "Could not load transactions.");
        return;
      }
      setTransactions(data.transactions || []);
      setTxPage(data.page || page);
      setTxPageCount(data.pageCount ?? null);
      setTxLoaded(true);
    } catch {
      setTxError("Could not reach the server.");
    } finally {
      setTxLoading(false);
    }
  }

  // Issues the actual refund via Paystack, then reflects it in the local
  // transactions list immediately (rather than waiting on a re-fetch) so
  // the button state updates without a round trip.
  async function refundTransactionAction(tx) {
    setRefundingRef(tx.reference);
    try {
      const draftAmount = refundDrafts[tx.reference];
      const body = { reference: tx.reference };
      if (draftAmount) body.amount = draftAmount;
      const res = await fetch("/api/paystack/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify(body),
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRefundResults((m) => ({ ...m, [tx.reference]: { error: data.error || "Refund failed." } }));
        return;
      }
      setRefundResults((m) => ({ ...m, [tx.reference]: { success: true, amount: data.refund.amount } }));
      setTransactions((list) =>
        list.map((t) => (t.reference === tx.reference ? { ...t, status: "refunded" } : t))
      );
    } catch {
      setRefundResults((m) => ({ ...m, [tx.reference]: { error: "Could not reach the server." } }));
    } finally {
      setRefundingRef(null);
    }
  }

  /* ---------- Sites ---------- */

  async function loadSites({ page } = {}) {
    const targetPage = page || sitePage;
    setSitesLoading(true);
    setSitesError("");
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(sitePageSize),
      });
      if (siteSearch.trim()) params.set("q", siteSearch.trim());
      const res = await fetch(`/api/sites?${params.toString()}`, {
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSitesError(data.error || "Could not load sites.");
        return;
      }
      setSites(data.sites || []);
      setSitePage(data.page || 1);
      setSiteTotal(data.total || 0);
      setSiteTotalPages(data.totalPages || 1);
      setHostingStats(data.hostingStats || null);
      setSitesLoaded(true);
    } catch {
      setSitesError("Could not reach the server.");
    } finally {
      setSitesLoading(false);
    }
  }

  async function resetSitePassword(siteId) {
    askConfirm(
      "Reset this site's admin password? Their current password stops working immediately.",
      async () => {
        setSiteActionBusy(siteId);
        try {
          const res = await fetch(`/api/sites/${siteId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", "x-admin-password": password },
            body: JSON.stringify({ action: "resetPassword" }),
          });
          if (res.status === 401) return handleUnauthorized();
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return setSitesError(data.error || "Couldn't reset the password.");
          setRevealedPasswords((m) => ({ ...m, [siteId]: data.password }));
        } finally {
          setSiteActionBusy(null);
        }
      },
      false
    );
  }

  const SITE_STATUS_MESSAGES = {
    locked: "Lock this site? Their admin login and edits stop working immediately — their live storefront keeps running as-is for their customers.",
    revoked: "Revoke this site? Their entire live storefront goes dark for every visitor immediately, not just the admin. Reserve this for chargebacks/abuse.",
    active: null, // reactivating is restorative, no confirmation needed
  };

  async function setSiteStatusAction(siteId, status) {
    const run = async () => {
      setSiteActionBusy(siteId);
      try {
        const res = await fetch(`/api/sites/${siteId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-admin-password": password },
          body: JSON.stringify({ action: "setStatus", status }),
        });
        if (res.status === 401) return handleUnauthorized();
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setSitesError(data.error || "Couldn't update this site's status.");
        setSites((list) => list.map((s) => (s.id === siteId ? { ...s, status: data.status } : s)));
      } finally {
        setSiteActionBusy(null);
      }
    };
    const message = SITE_STATUS_MESSAGES[status];
    if (message) askConfirm(message, run);
    else run();
  }

  const HOSTING_OVERRIDE_MESSAGES = {
    active: "Mark hosting as active for this site? Their admin unlocks immediately (use this after confirming a payment that came in outside Paystack, or to comp them free hosting).",
    past_due: "Mark hosting as past due? This starts their grace period countdown, same as a real failed charge would — their site stays unlocked until the grace period runs out.",
    canceled: "Cancel hosting for this site? Their admin locks immediately — the storefront itself keeps running, only the backend/admin locks.",
  };

  async function hostingOverrideAction(siteId, hostingStatus) {
    const run = async () => {
      setSiteActionBusy(siteId);
      try {
        const res = await fetch(`/api/sites/${siteId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-admin-password": password },
          body: JSON.stringify({ action: "hostingOverride", hostingStatus }),
        });
        if (res.status === 401) return handleUnauthorized();
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setSitesError(data.error || "Couldn't update hosting status.");
        setSites((list) =>
          list.map((s) =>
            s.id === siteId
              ? {
                  ...s,
                  hostingStatus: data.hostingStatus,
                  status: data.hostingStatus === "active" ? "active" : data.hostingStatus === "canceled" ? "locked" : s.status,
                }
              : s
          )
        );
        loadSites({ page: sitePage }); // refresh the overview counts too
      } finally {
        setSiteActionBusy(null);
      }
    };
    askConfirm(HOSTING_OVERRIDE_MESSAGES[hostingStatus] || "Update hosting status for this site?", run);
  }

  // Manages hosting for a PURCHASE, not a site -- a buyer who never opted
  // into hosting at checkout may have no siteId yet at all, so this can't
  // be routed through the siteId-keyed endpoint above (see
  // adminAddHosting in lib/hosting.js, which provisions the site itself
  // when needed).
  async function addHostingForPurchase(purchaseId, email) {
    askConfirm(
      `Add ${email || "this buyer"} to hosting? This grants live-admin access immediately (comped, not a real recurring charge) and provisions their site if it doesn't exist yet.`,
      async () => {
        setHostingPurchaseBusy(purchaseId);
        try {
          const res = await fetch(`/api/purchases/${purchaseId}/hosting`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", "x-admin-password": password },
            body: JSON.stringify({ action: "add" }),
          });
          if (res.status === 401) return handleUnauthorized();
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return setSitesError(data.error || "Couldn't add hosting for this purchase.");
          setPurchases((list) =>
            list.map((p) =>
              p.id === purchaseId
                ? { ...p, hostingPlan: "monthly", hostingStatus: "active", siteId: data.siteId || p.siteId }
                : p
            )
          );
          loadSites({ page: sitePage });
        } finally {
          setHostingPurchaseBusy(null);
        }
      },
      false
    );
  }

  async function removeHostingForPurchase(purchaseId, email) {
    askConfirm(`Remove hosting for ${email || "this buyer"}? Their site's admin access locks immediately.`, async () => {
      setHostingPurchaseBusy(purchaseId);
      try {
        const res = await fetch(`/api/purchases/${purchaseId}/hosting`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-admin-password": password },
          body: JSON.stringify({ action: "remove" }),
        });
        if (res.status === 401) return handleUnauthorized();
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setSitesError(data.error || "Couldn't remove hosting for this purchase.");
        setPurchases((list) => list.map((p) => (p.id === purchaseId ? { ...p, hostingStatus: "canceled" } : p)));
        loadSites({ page: sitePage });
      } finally {
        setHostingPurchaseBusy(null);
      }
    });
  }

  async function saveHostingPrice() {
    const value = Math.max(0, Math.round(Number(hostingPriceInput) || 0));
    setSavingHostingPrice(true);
    setError("");
    setHostingPriceSaved(false);
    try {
      const res = await fetch("/api/site", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ ...site, hostingPriceNgn: value }),
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setSitesError(data.error || "Couldn't save the hosting price.");
      setSite(data.site);
      setHostingPriceInput(String(data.site?.hostingPriceNgn ?? value));
      setHostingPriceSaved(true);
      setTimeout(() => setHostingPriceSaved(false), 3500);
    } finally {
      setSavingHostingPrice(false);
    }
  }

  // Resets the buyer's download count/expiry and emails them the fresh link
  // automatically (via Resend) — for "my link broke/expired" disputes.
  async function renewDisputeLink(dispute) {
    setRenewingId(dispute.id);
    // Clear any previous result immediately so the old banner doesn't linger
    // while the new request is in flight — makes the click feel like it did something.
    setRenewedLinks((m) => {
      const next = { ...m };
      delete next[dispute.id];
      return next;
    });
    try {
      const res = await fetch(`/api/purchases/${dispute.purchaseId}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ sendEmail: true, productTitle: dispute.productTitle }),
      });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const link = `${window.location.origin}/download/${dispute.token}`;

      if (data.emailResult?.sent) {
        setRenewedLinks((m) => ({ ...m, [dispute.id]: { link, emailed: true } }));
      } else {
        // Email sending isn't set up (or failed) — fall back to clipboard so
        // you can still send it yourself via the "Email buyer" button.
        try {
          await navigator.clipboard.writeText(link);
        } catch {
          // clipboard may be unavailable; the link is still shown inline
        }
        setRenewedLinks((m) => ({
          ...m,
          [dispute.id]: { link, emailed: false, reason: data.emailResult?.reason },
        }));
      }
    } finally {
      setRenewingId(null);
    }
  }

  async function removeDispute(id) {
    askConfirm("Delete this dispute?", async () => {
      const res = await fetch(`/api/disputes/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) setDisputes((list) => list.filter((d) => d.id !== id));
    });
  }

  /* ---------- coupons ---------- */

  async function addCouponSubmit(couponInput) {
    const res = await fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify(couponInput),
    });
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.error || "Could not create that coupon." };
    setCoupons((list) => [data.coupon, ...list]);
    return { ok: true };
  }

  async function toggleCouponActive(coupon) {
    const res = await fetch(`/api/coupons/${coupon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ active: !coupon.active }),
    });
    if (res.status === 401) return handleUnauthorized();
    if (res.ok) setCoupons((list) => list.map((c) => (c.id === coupon.id ? { ...c, active: !c.active } : c)));
  }

  async function removeCoupon(id) {
    askConfirm("Delete this coupon code?", async () => {
      const res = await fetch(`/api/coupons/${id}`, {
        method: "DELETE",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      if (res.ok) setCoupons((list) => list.filter((c) => c.id !== id));
    });
  }

  async function submitCouponForm(e) {
    e.preventDefault();
    setSavingCoupon(true);
    setCouponError("");
    const result = await addCouponSubmit(couponForm);
    setSavingCoupon(false);
    if (result?.error) {
      setCouponError(result.error);
      return;
    }
    setCouponForm({ code: "", type: "percent", value: "", maxUses: "", expiresAt: "" });
    setCouponFormOpen(false);
  }

  /* ---------- daily digest ---------- */

  async function testDigest() {
    setTestingDigest(true);
    setDigestTestResult(null);
    try {
      const res = await fetch("/api/cron/digest", {
        method: "POST",
        headers: { "x-admin-password": password },
      });
      if (res.status === 401) return handleUnauthorized();
      const data = await res.json().catch(() => ({}));
      setDigestTestResult(data);
    } catch {
      setDigestTestResult({ sent: false, reason: "Could not reach the server." });
    } finally {
      setTestingDigest(false);
    }
  }

  async function uploadProductImage(file) {
    setUploading(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "x-admin-password": password },
      body: fd,
    });
    setUploading(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Upload failed");
    setProdForm((f) => ({ ...f, image: data.path }));
  }

  // Auto-capture a preview image by screenshotting the selected template's
  // default homepage (customizable products only).
  async function generateProductImage() {
    const templateKey = prodForm?.templateKey || "ecommerce";
    setGeneratingImg(true);
    setError("");
    const res = await fetch("/api/preview-screenshot/save", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ templateKey }),
    });
    setGeneratingImg(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Couldn't generate the image.");
    setProdForm((f) => ({ ...f, image: data.path }));
  }

  async function uploadProductZip(file) {
    setUploadingZip(true);
    setError("");
    setScriptEntries([]);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload-product", {
      method: "POST",
      headers: { "x-admin-password": password },
      body: fd,
    });
    setUploadingZip(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Upload failed");
    setProdForm((f) => ({ ...f, file: data.file }));
    // Fetch the list of HTML pages inside so the admin can pick one to shoot.
    fetchScriptEntries(data.file);
  }

  async function fetchScriptEntries(fileName) {
    setScriptEntries([]);
    setScriptEntry("");
    try {
      const res = await fetch("/api/upload-product/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ file: fileName }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const entries = data.entries || [];
      setScriptEntries(entries);
      if (entries.length) setScriptEntry(entries[0]); // best-guess homepage first
    } catch {
      /* non-fatal: manual upload still available */
    }
  }

  async function uploadTemplate(file) {
    setUploadingTemplate(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/templates/register", {
      method: "POST",
      headers: { "x-admin-password": password },
      body: fd,
    });
    setUploadingTemplate(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Template upload failed");
    // refresh the uploaded templates list so it appears in the dropdown
    fetch("/api/templates").then((r) => r.json()).then((d) => setUploadedTemplates(d.templates || [])).catch(() => {});
  }

  // Optional marketing copy (title/description/price/highlights) that a
  // template.json can ship under "listing", so the author doesn't have to
  // retype it into "Add script" by hand. `force` re-applies over fields the
  // admin already typed into; without it, only blank fields get filled so we
  // never clobber something they've customized.
  function uploadedListingFor(key) {
    return uploadedTemplates.find((t) => t.key === key)?.listing || null;
  }
  function applyTemplateListing(key, { force = false } = {}) {
    const listing = uploadedListingFor(key);
    if (!listing) return;
    setProdForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev };
      if (listing.title && (force || !next.title)) next.title = listing.title;
      if (listing.description && (force || !next.desc)) next.desc = listing.description;
      if (listing.price != null && (force || !next.price)) next.price = String(listing.price);
      if (listing.highlights?.length && (force || !next.highlights)) next.highlights = listing.highlights.join(", ");
      return next;
    });
  }

  async function deleteTemplate(key) {
    askConfirm(
      `Remove the "${key}" template? Products using it will fall back to the default until reassigned.`,
      async () => {
        const res = await fetch(`/api/templates?key=${encodeURIComponent(key)}`, {
          method: "DELETE",
          headers: { "x-admin-password": password },
        });
        if (res.status === 401) return handleUnauthorized();
        if (res.ok) {
          fetch("/api/templates").then((r) => r.json()).then((d) => setUploadedTemplates(d.templates || [])).catch(() => {});
        }
      }
    );
  }

  async function screenshotScriptPage() {
    if (!prodForm?.file || !scriptEntry) return;
    setGeneratingImg(true);
    setError("");
    const res = await fetch("/api/upload-product/screenshot", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ file: prodForm.file, entry: scriptEntry }),
    });
    setGeneratingImg(false);
    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Couldn't capture that page.");
    setProdForm((f) => ({ ...f, image: data.path }));
  }

  function viewLead(lead) {
    setOpenLead(lead);
    setNotesDraft(lead.notes || "");
    if (!lead.read) setLeadRead(lead, true);
  }

  /* ---------- styles ---------- */

  const inputBare =
    "rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20";
  const inputClasses = `w-full ${inputBare}`;
  const labelClasses =
    "font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600";

  /* ---------- login ---------- */

  if (!authed) {
    return (
      <main className="bg-aurora relative flex min-h-screen items-center justify-center overflow-hidden px-6">
        <div className="blob blob--cyan animate-drift-a -top-20 left-[15%] h-72 w-72" aria-hidden="true" />
        <div className="blob blob--indigo animate-drift-b bottom-0 right-[12%] h-80 w-80" aria-hidden="true" />
        <form onSubmit={login} className="glass relative w-full max-w-sm rounded-2xl p-8">
          <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
            <span className="link-light link-light--blink" aria-hidden="true" />
            WYNTEK / ADMIN
          </div>
          <h1 className="font-display text-2xl font-bold text-ink-900">Dashboard login</h1>
          <p className="mt-2 text-sm text-muted-600">
            Manage the projects and leads behind wyntek.com.
          </p>
          <div className="mt-6">
            <label htmlFor="pass" className={labelClasses}>PASSWORD</label>
            <input
              id="pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className={inputClasses}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
            />
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loggingIn}
            className="btn-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loggingIn && <Loader2 size={16} className="animate-spin" />}
            Log in
          </button>
        </form>
      </main>
    );
  }

  /* ---------- dashboard ---------- */

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard, count: 0 },
    { id: "projects", label: "Projects", icon: FolderKanban, count: projects.length },
    { id: "shop", label: "Scripts shop", icon: ShoppingBag, count: shopProducts.length },
    { id: "sites", label: "Sites", icon: Globe, count: siteTotal || sites.length },
    { id: "transactions", label: "Transactions", icon: Wallet, count: 0 },
    { id: "disputes", label: "Disputes", icon: AlertTriangle, count: openDisputes, countStyle: "unread" },
    { id: "customers", label: "Customers", icon: Users, count: 0 },
    { id: "leads", label: "Leads", icon: Inbox, count: newCount, countStyle: "unread" },
    { id: "testimonials", label: "Testimonials", icon: Quote, count: testimonials.length },
    {
      id: "quotes", label: "Quotes", icon: FileSignature,
      count: quotes.filter((q) => q.status === "sent").length, countStyle: "unread",
    },
    {
      id: "invoices", label: "Invoices", icon: FileText,
      count: realInvoices.filter((i) => i.status === "unpaid").length, countStyle: "unread",
    },
  ];

  return (
    <main className="flex min-h-screen bg-paper">
      {/* Sidebar */}
      <aside className="bg-ink-gradient sticky top-0 hidden h-screen w-60 flex-shrink-0 flex-col p-5 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-1">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
            <Image src="/logo.webp" alt="" width={26} height={26} className="h-6 w-6 object-contain" />
          </span>
          <div>
            <div className="font-display text-sm font-bold leading-tight text-white">WYNTEK</div>
            <div className="font-mono-label text-[9px] tracking-[0.24em] text-sky-300">DASHBOARD</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5">
          {navItems.map(({ id, label, icon: Icon, count, countStyle }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                tab === id ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon size={17} /> {label}
              </span>
              {count > 0 && (
                <span
                  className={`font-mono-label rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    countStyle === "unread"
                      ? "bg-link-green text-ink-950"
                      : "bg-white/10 text-white/70"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1.5 border-t border-white/10 pt-4">
          <button
            onClick={() => setTab("site")}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
              tab === "site" ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Settings size={17} /> Site settings
          </button>
          <button
            onClick={downloadBackup}
            disabled={backingUp}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            {backingUp ? <Loader2 size={17} className="animate-spin" /> : <Download size={17} />}
            Download backup
          </button>
          <a
            href="/"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white/60 transition hover:bg-white/5 hover:text-white"
          >
            <Globe size={17} /> View site
          </a>
          <button
            onClick={logout}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white/60 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut size={17} /> Log out
          </button>
        </div>
      </aside>

      {/* Content */}
      <div className="bg-aurora-soft min-h-screen min-w-0 flex-1 overflow-x-hidden">
        {/* Mobile top bar */}
        <div className="sticky top-0 z-40 border-b border-white/60 bg-white/70 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white shadow-sm">
                <Image src="/logo.webp" alt="" width={22} height={22} className="h-5 w-5 object-contain" />
              </span>
              <span className="font-display text-sm font-bold text-ink-900">Dashboard</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setTab("site")} className={`rounded-full border p-2 ${tab === "site" ? "border-ink-900 bg-ink-900 text-white" : "border-line-strong bg-white/70 text-ink-900"}`} title="Site settings">
                <Settings size={15} />
              </button>
              <button onClick={downloadBackup} disabled={backingUp} className="rounded-full border border-line-strong bg-white/70 p-2 text-ink-900 disabled:opacity-50" title="Download backup">
                {backingUp ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              </button>
              <a href="/" className="rounded-full border border-line-strong bg-white/70 p-2 text-ink-900" title="View site">
                <Globe size={15} />
              </a>
              <button onClick={logout} className="rounded-full border border-line-strong bg-white/70 p-2 text-ink-900" title="Log out">
                <LogOut size={15} />
              </button>
            </div>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
            {navItems.map(({ id, label, count, countStyle }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  tab === id ? "bg-ink-900 text-white" : "border border-line-strong bg-white/70 text-muted-600"
                }`}
              >
                {label}
                {count > 0 && (
                  <span
                    className={`font-mono-label rounded-full px-1.5 text-[10px] font-semibold ${
                      countStyle === "unread" ? "bg-link-green text-ink-950" : "bg-black/10"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
          {defaultPassword && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-sm text-amber-900">
              <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
              <div>
                You&apos;re using the default password (<code className="font-mono-label">wyntek-admin</code>).
                Before going live, create <code className="font-mono-label">.env.local</code> with{" "}
                <code className="font-mono-label">ADMIN_PASSWORD=your-secret</code> and restart.
              </div>
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-sm text-red-700">{error}</div>
          )}

          {/* Stat cards */}
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[
              { label: "PROJECTS LIVE", value: projects.length },
              { label: "TOTAL LEADS", value: leads.length },
              { label: "NEW LEADS", value: newCount, highlight: newCount > 0 },
              { label: "SCRIPT SALES", value: purchases.length },
            ].map((s) => (
              <div key={s.label} className="glass min-w-0 rounded-2xl p-3 sm:p-5">
                <div className="font-mono-label flex items-center gap-1.5 overflow-hidden text-[9px] tracking-[0.1em] text-muted-500 sm:gap-2 sm:tracking-[0.18em] sm:text-[10px]">
                  {s.highlight && <span className="link-light link-light--blink flex-shrink-0" aria-hidden="true" />}
                  <span className="truncate">{s.label}</span>
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-ink-900 sm:text-3xl">
                  {loading ? "–" : s.value}
                </div>
              </div>
            ))}
          </div>

          {/* ---------- OVERVIEW TAB ---------- */}
          {tab === "overview" && (
            <>
              <div className="mb-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
                <div className="glass min-w-0 rounded-2xl p-5">
                  <div className="font-mono-label truncate text-[10px] tracking-[0.18em] text-muted-500">REVENUE THIS MONTH</div>
                  <div className="font-display mt-1 truncate text-2xl font-bold text-ink-900">{moneyList(finance.revMonth)}</div>
                  <div className="font-mono-label mt-1 truncate text-[10px] text-muted-500">ALL TIME: {moneyList(finance.rev)}</div>
                </div>
                <div className="glass min-w-0 rounded-2xl p-5">
                  <div className="font-mono-label truncate text-[10px] tracking-[0.18em] text-muted-500">OUTSTANDING</div>
                  <div className="font-display mt-1 truncate text-2xl font-bold text-amber-600">{moneyList(finance.owed)}</div>
                  <div className="font-mono-label mt-1 truncate text-[10px] text-muted-500">
                    {unpaidCount} UNPAID INVOICE(S)
                  </div>
                </div>
                <div className="glass min-w-0 rounded-2xl p-5">
                  <div className="font-mono-label truncate text-[10px] tracking-[0.18em] text-muted-500">WIN RATE</div>
                  <div className="font-display mt-1 truncate text-2xl font-bold text-ink-900">
                    {(() => {
                      const won = leads.filter((l) => l.status === "won").length;
                      const lost = leads.filter((l) => l.status === "lost").length;
                      return won + lost > 0 ? `${Math.round((won / (won + lost)) * 100)}%` : "n/a";
                    })()}
                  </div>
                  <div className="font-mono-label mt-1 truncate text-[10px] text-muted-500">
                    {leads.filter((l) => l.status === "won").length} WON · {leads.filter((l) => l.status === "lost").length} LOST
                  </div>
                </div>
                <div className="glass min-w-0 rounded-2xl p-5">
                  <div className="font-mono-label truncate text-[10px] tracking-[0.18em] text-muted-500">CUSTOMERS</div>
                  <div className="font-display mt-1 truncate text-2xl font-bold text-ink-900">{customers.length}</div>
                  <div className="font-mono-label mt-1 truncate text-[10px] text-muted-500">
                    {purchases.length} SCRIPT PURCHASE(S)
                  </div>
                </div>
                <div className="glass min-w-0 rounded-2xl p-5">
                  <div className="font-mono-label truncate text-[10px] tracking-[0.18em] text-muted-500">AVG. ORDER VALUE</div>
                  <div className="font-display mt-1 truncate text-2xl font-bold text-ink-900">
                    {avgOrderValue > 0 ? money(avgOrderValue, "NGN") : "n/a"}
                  </div>
                  <div className="font-mono-label mt-1 truncate text-[10px] text-muted-500">NGN INVOICES + SCRIPT SALES</div>
                </div>
              </div>

              <div className="glass mb-5 rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <TrendingUp size={16} className="flex-shrink-0 text-accent-600" />
                    <h3 className="font-display truncate font-bold text-ink-900">Revenue, last 6 months (₦)</h3>
                  </div>
                  <span className="font-mono-label flex-shrink-0 text-[10px] text-muted-500">
                    TOTAL {money(revenueByMonth.reduce((s, m) => s + m.total, 0), "NGN")}
                  </span>
                </div>
                {revenueByMonth.every((m) => m.total === 0) ? (
                  <div className="flex h-[140px] flex-col items-center justify-center gap-2 text-center">
                    <BarChart3 size={22} className="text-muted-500" />
                    <p className="text-sm text-muted-600">No NGN revenue recorded in the last 6 months yet.</p>
                  </div>
                ) : (
                  (() => {
                    const max = Math.max(1, ...revenueByMonth.map((m) => m.total));
                    const barAreaHeight = 110; // px reserved for bars; remainder is the month label
                    const thisMonthKey = new Date().toISOString().slice(0, 7);
                    return (
                      <div className="flex min-w-0 items-stretch gap-3 sm:gap-5" style={{ height: 168 }}>
                        {revenueByMonth.map((m) => (
                          <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                            <span className="font-mono-label w-full truncate text-center text-[9px] text-muted-500">
                              {m.total > 0 ? money(m.total, "NGN") : "—"}
                            </span>
                            <div className="flex w-full items-end" style={{ height: barAreaHeight }}>
                              <div
                                className={`w-full rounded-t-lg transition-all duration-500 ${
                                  m.key === thisMonthKey ? "btn-gradient" : "bg-accent-500/25"
                                }`}
                                style={{ height: m.total > 0 ? Math.max(6, (m.total / max) * barAreaHeight) : 2 }}
                                title={money(m.total, "NGN")}
                              />
                            </div>
                            <span
                              className={`font-mono-label text-[9px] tracking-wide ${
                                m.key === thisMonthKey ? "font-semibold text-accent-600" : "text-muted-500"
                              }`}
                            >
                              {m.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()
                )}
              </div>

              {(dueLeads.length > 0 || openDisputes > 0 || unpaidCount > 0) && (
                <div className="mb-5 grid gap-3 sm:grid-cols-3">
                  {dueLeads.length > 0 && (
                    <button
                      onClick={() => setTab("leads")}
                      className="flex min-w-0 items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-left text-sm text-amber-900 transition hover:border-amber-400"
                    >
                      <CalendarClock size={18} className="flex-shrink-0" />
                      <span className="min-w-0 truncate">
                        <strong>{dueLeads.length}</strong> follow-up{dueLeads.length > 1 ? "s" : ""} due
                      </span>
                    </button>
                  )}
                  {openDisputes > 0 && (
                    <button
                      onClick={() => setTab("disputes")}
                      className="flex min-w-0 items-center gap-3 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-left text-sm text-red-700 transition hover:border-red-400"
                    >
                      <AlertTriangle size={18} className="flex-shrink-0" />
                      <span className="min-w-0 truncate">
                        <strong>{openDisputes}</strong> open dispute{openDisputes > 1 ? "s" : ""}
                      </span>
                    </button>
                  )}
                  {unpaidCount > 0 && (
                    <button
                      onClick={() => setTab("invoices")}
                      className="flex min-w-0 items-center gap-3 rounded-2xl border border-line-strong bg-white/70 p-4 text-left text-sm text-ink-900 transition hover:border-accent-500"
                    >
                      <ReceiptText size={18} className="flex-shrink-0 text-muted-500" />
                      <span className="min-w-0 truncate">
                        <strong>{unpaidCount}</strong> unpaid invoice{unpaidCount > 1 ? "s" : ""} ({moneyList(finance.owed)})
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                <div className="glass rounded-2xl p-6">
                  <h3 className="font-display mb-4 font-bold text-ink-900">Lead pipeline</h3>
                  <div className="space-y-3">
                    {STATUS_ORDER.map((st) => {
                      const count = leads.filter((l) => l.status === st).length;
                      const pct = leads.length > 0 ? Math.round((count / leads.length) * 100) : 0;
                      return (
                        <div key={st}>
                          <div className="font-mono-label mb-1 flex justify-between text-[10px] tracking-wide text-muted-600">
                            <span>{STATUS_META[st].label}</span>
                            <span>{count}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-line">
                            <div
                              className="btn-gradient h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="glass rounded-2xl p-6">
                  <h3 className="font-display mb-4 font-bold text-ink-900">Recent activity</h3>
                  {recentActivity.length === 0 ? (
                    <p className="text-sm text-muted-600">Nothing yet. Activity from leads and invoices shows up here.</p>
                  ) : (
                    <div className="space-y-1">
                      {recentActivity.map((a, i) => (
                        <button
                          key={i}
                          onClick={() => setTab(a.tab)}
                          className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-paper"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink-900">{a.label}</span>
                            <span className="font-mono-label block truncate text-[10px] text-muted-500">{a.sub}</span>
                          </span>
                          <span className="font-mono-label flex-shrink-0 text-[10px] text-muted-500">{timeAgo(a.t)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
                <div className="glass rounded-2xl p-6">
                  <h3 className="font-display mb-4 flex items-center gap-2 font-bold text-ink-900">
                    <ShoppingBag size={16} className="text-accent-600" /> Top scripts
                  </h3>
                  {topScripts.length === 0 ? (
                    <p className="text-sm text-muted-600">No script sales yet. Best sellers will rank here once orders come in.</p>
                  ) : (
                    <div className="space-y-3">
                      {topScripts.map((p, i) => (
                        <div key={p.productId} className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="font-mono-label flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-accent-100 text-[10px] font-semibold text-accent-600">
                              {i + 1}
                            </span>
                            <span className="truncate text-sm font-medium text-ink-900">{p.title}</span>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <div className="text-sm font-semibold text-ink-900">{money(p.revenue, "NGN")}</div>
                            <div className="font-mono-label text-[9px] text-muted-500">
                              {p.count} sold
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="glass rounded-2xl p-6">
                  <h3 className="font-display mb-4 flex items-center gap-2 font-bold text-ink-900">
                    <Zap size={16} className="text-accent-600" /> Quick actions
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { setTab("projects"); setForm({ ...EMPTY }); }}
                      className="flex items-center gap-2 rounded-xl border border-line-strong bg-white/70 px-4 py-3 text-left text-sm font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <Plus size={15} className="flex-shrink-0 text-accent-600" /> Add project
                    </button>
                    <button
                      onClick={() => {
                        setTab("shop");
                        setScriptEntries([]); setScriptEntry(""); setProdForm({ title: "", desc: "", price: "", image: "", file: "", highlights: "", customizable: false, templateKey: "ecommerce" });
                      }}
                      className="flex items-center gap-2 rounded-xl border border-line-strong bg-white/70 px-4 py-3 text-left text-sm font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <PackageOpen size={15} className="flex-shrink-0 text-accent-600" /> Add script
                    </button>
                    <button
                      onClick={() => newInvoiceForm(null, "invoice")}
                      className="flex items-center gap-2 rounded-xl border border-line-strong bg-white/70 px-4 py-3 text-left text-sm font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <FileText size={15} className="flex-shrink-0 text-accent-600" /> New invoice
                    </button>
                    <button
                      onClick={() => setTab("leads")}
                      className="flex items-center gap-2 rounded-xl border border-line-strong bg-white/70 px-4 py-3 text-left text-sm font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <Inbox size={15} className="flex-shrink-0 text-accent-600" /> View leads
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ---------- PROJECTS TAB ---------- */}
          {tab === "projects" && (
            <>
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-ink-900">Portfolio projects</h2>
                <button
                  onClick={() => setForm({ ...EMPTY })}
                  className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={16} /> Add project
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <div key={p.id} className="glass group overflow-hidden rounded-2xl">
                    <div className="bg-ink-gradient bg-dots-dark relative h-32">
                      {p.image ? (
                        <Image src={p.image} alt="" fill sizes="400px" className="object-cover" />
                      ) : (
                        <div className="font-mono-label flex h-full items-center justify-center text-[10px] tracking-[0.2em] text-white/50">
                          NO SCREENSHOT
                        </div>
                      )}
                      <div className="absolute right-3 top-3 flex gap-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          onClick={() => setForm({ ...p, stats: (p.stats || []).join(", ") })}
                          className="rounded-full bg-white/90 p-2 text-ink-900 shadow transition hover:bg-white"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => removeProject(p.id)}
                          className="rounded-full bg-white/90 p-2 text-red-600 shadow transition hover:bg-white"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <span className="font-mono-label absolute bottom-3 left-3 rounded-full bg-ink-950/60 px-2.5 py-1 text-[9px] tracking-[0.16em] text-white backdrop-blur">
                        {p.tag}
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="font-display flex items-center gap-2 font-bold text-ink-900">
                        <span className="truncate">{p.title}</span>
                        {p.link && (
                          <a href={p.link} target="_blank" rel="noopener noreferrer" className="flex-shrink-0 text-muted-500 hover:text-accent-600">
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                      <div className="mt-1 line-clamp-2 text-sm text-muted-600">{p.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && projects.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <FolderKanban className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No projects yet. Add your first one and it appears in the Work section of the site.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ---------- SCRIPTS SHOP TAB ---------- */}
          {tab === "shop" && (
            <>
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-ink-900">Scripts for sale</h2>
                <button
                  onClick={() => { setScriptEntries([]); setScriptEntry(""); setProdForm({ title: "", desc: "", price: "", image: "", file: "", highlights: "", customizable: false, templateKey: "ecommerce" }); }}
                  className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={16} /> Add script
                </button>
              </div>

              {!paystackReady && shopProducts.length > 0 && (
                <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-sm text-amber-900">
                  Remember: buyers can only pay once <code className="font-mono-label">PAYSTACK_SECRET_KEY</code> is
                  set in <code className="font-mono-label">.env.local</code> (and the server restarted). Until then the
                  Buy button points people to WhatsApp.
                </div>
              )}

              <div className="mb-6 rounded-2xl border border-line-strong bg-white/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-ink-900">Customizable templates</h3>
                    <p className="mt-0.5 text-sm text-muted-600">
                      Upload a template zip (with its <code className="font-mono-label">template.json</code>) to register a
                      new customizable template. It works exactly like the built-in ones.
                    </p>
                  </div>
                  <label className="btn-gradient flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white">
                    {uploadingTemplate ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                    {uploadingTemplate ? "Registering..." : "Upload template"}
                    <input type="file" accept=".zip,application/zip" className="hidden"
                      onChange={(e) => e.target.files?.[0] && uploadTemplate(e.target.files[0])} />
                  </label>
                </div>
                {uploadedTemplates.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {uploadedTemplates.map((t) => (
                      <span key={t.key} className="flex items-center gap-2 rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-ink-900">
                        {t.label}
                        <button onClick={() => deleteTemplate(t.key)} className="text-muted-500 transition hover:text-red-600" title="Remove template">
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {shopProducts.map((p) => (
                  <div key={p.id} className="glass group overflow-hidden rounded-2xl">
                    <div className="bg-ink-gradient bg-dots-dark relative h-32">
                      {p.image ? (
                        <Image src={p.image} alt="" fill sizes="400px" className="object-cover" />
                      ) : (
                        <div className="font-mono-label flex h-full items-center justify-center text-[10px] tracking-[0.2em] text-white/50">
                          NO PREVIEW
                        </div>
                      )}
                      <div className="absolute right-3 top-3 flex gap-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          onClick={() => { setScriptEntries([]); setScriptEntry(""); const pf = { ...p, price: String(p.price), highlights: (p.highlights || []).join(", ") }; setProdForm(pf); if (!p.customizable && p.file) fetchScriptEntries(p.file); }}
                          className="rounded-full bg-white/90 p-2 text-ink-900 shadow transition hover:bg-white" title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => removeShopProduct(p.id)}
                          className="rounded-full bg-white/90 p-2 text-red-600 shadow transition hover:bg-white" title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <span className="font-display absolute bottom-3 right-3 rounded-full bg-ink-950/60 px-3 py-1 text-sm font-bold text-white backdrop-blur">
                        &#8358;{Number(p.price).toLocaleString("en-NG")}
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="font-display font-bold text-ink-900">{p.title}</div>
                      <div className="mt-1 line-clamp-2 text-sm text-muted-600">{p.desc}</div>
                      <div className={`font-mono-label mt-2 text-[10px] ${p.customizable || p.file ? "text-emerald-700" : "text-red-600"}`}>
                        {p.customizable
                          ? `CUSTOMIZABLE · ${(allTemplateOptions.find((t) => t.key === p.templateKey)?.label || "Online Store").toUpperCase()} · LIVE ON SITE`
                          : p.file
                          ? "FILE UPLOADED · LIVE ON SITE"
                          : "NO FILE YET · HIDDEN FROM SITE"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && shopProducts.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <ShoppingBag className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No scripts yet. Add one with a preview image, price, and the script&apos;s .zip,
                    and a &ldquo;Scripts &amp; Templates&rdquo; section appears on the site.
                  </p>
                </div>
              )}

              <div className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display font-bold text-ink-900">Sales</h3>
                  {purchases.length > 0 && (
                    <a
                      href="/api/export/purchases"
                      className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                    >
                      <Sheet size={13} /> Export CSV
                    </a>
                  )}
                </div>
                {purchases.length === 0 ? (
                  <div className="glass rounded-2xl p-8 text-center text-sm text-muted-600">
                    No sales yet. Every completed payment shows up here with the buyer&apos;s email.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {purchases.map((pu) => {
                      const prod = shopProducts.find((p) => p.id === pu.productId);
                      return (
                        <div key={pu.id} className="glass flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl p-4">
                          <PackageOpen size={16} className="flex-shrink-0 text-accent-600" />
                          <div className="min-w-0 flex-1">
                            <div className="font-display truncate text-sm font-bold text-ink-900">
                              {prod?.title || "Deleted script"}
                            </div>
                            <div className="font-mono-label truncate text-[10px] text-muted-500">
                              {pu.email} · {timeAgo(pu.createdAt)} · {pu.downloads} download{pu.downloads === 1 ? "" : "s"}
                              {pu.couponCode && ` · coupon ${pu.couponCode}`}
                            </div>
                          </div>
                          <div className="font-display font-bold text-ink-900">
                            &#8358;{Number(pu.amount).toLocaleString("en-NG")}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display font-bold text-ink-900">Coupon codes</h3>
                  <button
                    onClick={() => setCouponFormOpen((v) => !v)}
                    className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                  >
                    <Plus size={13} /> New code
                  </button>
                </div>

                {couponFormOpen && (
                  <form onSubmit={submitCouponForm} className="glass mb-3 grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-4">
                    <input
                      required
                      value={couponForm.code}
                      onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                      placeholder="CODE (e.g. SAVE20)"
                      className="col-span-2 rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm uppercase text-ink-900 placeholder-muted-500 outline-none focus:border-accent-500 sm:col-span-1"
                    />
                    <select
                      value={couponForm.type}
                      onChange={(e) => setCouponForm((f) => ({ ...f, type: e.target.value }))}
                      className="rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm text-ink-900 outline-none focus:border-accent-500"
                    >
                      <option value="percent">% off</option>
                      <option value="fixed">₦ off</option>
                    </select>
                    <input
                      required
                      type="number"
                      min="1"
                      value={couponForm.value}
                      onChange={(e) => setCouponForm((f) => ({ ...f, value: e.target.value }))}
                      placeholder="Value"
                      className="rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm text-ink-900 placeholder-muted-500 outline-none focus:border-accent-500"
                    />
                    <input
                      type="number"
                      min="1"
                      value={couponForm.maxUses}
                      onChange={(e) => setCouponForm((f) => ({ ...f, maxUses: e.target.value }))}
                      placeholder="Max uses (optional)"
                      className="rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm text-ink-900 placeholder-muted-500 outline-none focus:border-accent-500"
                    />
                    <input
                      type="date"
                      value={couponForm.expiresAt}
                      onChange={(e) => setCouponForm((f) => ({ ...f, expiresAt: e.target.value }))}
                      className="rounded-xl border border-line-strong bg-white/80 px-3.5 py-2.5 text-sm text-ink-900 outline-none focus:border-accent-500"
                    />
                    <div className="col-span-2 flex items-center gap-2 sm:col-span-4">
                      <button
                        type="submit"
                        disabled={savingCoupon}
                        className="btn-gradient flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingCoupon && <Loader2 size={13} className="animate-spin" />}
                        Create code
                      </button>
                      {couponError && <span className="text-xs text-red-600">{couponError}</span>}
                    </div>
                  </form>
                )}

                {coupons.length === 0 ? (
                  <div className="glass rounded-2xl p-8 text-center text-sm text-muted-600">
                    No coupon codes yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {coupons.map((c) => (
                      <div key={c.id} className="glass flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl p-4">
                        <Tag size={15} className={c.active ? "text-accent-600" : "text-muted-400"} />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono-label text-sm font-bold tracking-wide text-ink-900">{c.code}</div>
                          <div className="font-mono-label text-[10px] text-muted-500">
                            {c.type === "percent" ? `${c.value}% off` : `₦${c.value.toLocaleString("en-NG")} off`}
                            {" · "}{c.uses} used{c.maxUses ? ` / ${c.maxUses} max` : ""}
                            {c.expiresAt && ` · expires ${c.expiresAt}`}
                          </div>
                        </div>
                        <button
                          onClick={() => toggleCouponActive(c)}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                            c.active
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-400"
                              : "border-line-strong bg-white/70 text-muted-600 hover:border-accent-500"
                          }`}
                        >
                          {c.active ? "Active" : "Disabled"}
                        </button>
                        <button
                          onClick={() => removeCoupon(c.id)}
                          className="rounded-full border border-line-strong bg-white/70 p-2 text-ink-900 transition hover:border-red-400 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ---------- SITES TAB ---------- */}
          {tab === "sites" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-ink-900">Sites</h2>
                  <p className="mt-0.5 text-sm text-muted-600">
                    Every live admin backend provisioned for a customizable purchase.
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
                  <input
                    value={siteSearch}
                    onChange={(e) => setSiteSearch(e.target.value)}
                    placeholder="Search email, site ID, product..."
                    className="min-w-0 flex-1 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-sm text-ink-900 outline-none focus:border-accent-500 sm:w-64 sm:flex-none"
                  />
                  <button
                    onClick={() => loadSites({ page: sitePage })}
                    disabled={sitesLoading}
                    className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-sm font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                  >
                    {sitesLoading ? <Loader2 size={14} className="animate-spin" /> : null}
                    Refresh
                  </button>
                </div>
              </div>

              {/* Hosting overview + price control */}
              <div className="glass mb-5 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display flex items-center gap-2 font-bold text-ink-900">
                    <Wallet size={16} className="text-accent-600" /> Hosting subscriptions
                  </h3>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <label htmlFor="hosting-price" className="font-mono-label text-[11px] tracking-wide text-muted-600">
                      MONTHLY PRICE (&#8358;)
                    </label>
                    <input
                      id="hosting-price"
                      type="number"
                      min="0"
                      step="100"
                      value={hostingPriceInput}
                      onChange={(e) => setHostingPriceInput(e.target.value)}
                      className="w-28 flex-shrink-0 rounded-full border border-line-strong bg-white/70 px-3 py-1.5 text-sm text-ink-900 outline-none focus:border-accent-500"
                    />
                    <button
                      onClick={saveHostingPrice}
                      disabled={savingHostingPrice || hostingPriceInput === String(site?.hostingPriceNgn ?? "")}
                      className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-4 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                    >
                      {savingHostingPrice ? <Loader2 size={13} className="animate-spin" /> : hostingPriceSaved ? <Check size={13} className="text-emerald-600" /> : null}
                      {hostingPriceSaved ? "Saved" : "Save"}
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-muted-500">
                  Changing this creates a new Paystack plan for anyone who subscribes from now on —
                  existing subscribers keep billing at the rate they signed up at.
                </p>
                {hostingStats && (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-center">
                      <div className="font-display text-xl font-bold text-emerald-700">{hostingStats.active}</div>
                      <div className="font-mono-label mt-0.5 text-[10px] tracking-wide text-emerald-700">ACTIVE</div>
                    </div>
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-center">
                      <div className="font-display text-xl font-bold text-amber-700">{hostingStats.pastDue}</div>
                      <div className="font-mono-label mt-0.5 text-[10px] tracking-wide text-amber-700">PAST DUE</div>
                    </div>
                    <div className="rounded-xl border border-line-strong bg-white/70 p-3 text-center">
                      <div className="font-display text-xl font-bold text-muted-600">{hostingStats.canceled}</div>
                      <div className="font-mono-label mt-0.5 text-[10px] tracking-wide text-muted-600">CANCELED</div>
                    </div>
                    <div className="rounded-xl border border-accent-500/40 bg-accent-100/50 p-3 text-center">
                      <div className="font-display text-xl font-bold text-accent-700">
                        &#8358;{(hostingStats.active * Number(site?.hostingPriceNgn || 0)).toLocaleString("en-NG")}
                      </div>
                      <div className="font-mono-label mt-0.5 text-[10px] tracking-wide text-accent-700">EST. MONTHLY REVENUE</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Subscriber management -- every customizable purchase, not
                  just ones already on hosting, so a buyer who skipped it
                  at checkout can still be added later. */}
              <div className="glass mb-5 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display font-bold text-ink-900">Subscribers</h3>
                  <input
                    value={subscriberSearch}
                    onChange={(e) => setSubscriberSearch(e.target.value)}
                    placeholder="Search email or product..."
                    className="rounded-full border border-line-strong bg-white/70 px-4 py-2 text-sm text-ink-900 outline-none focus:border-accent-500"
                  />
                </div>
                <div className="mt-4 space-y-2">
                  {(() => {
                    const q = subscriberSearch.trim().toLowerCase();
                    const rows = purchases
                      .filter((p) => shopProducts.find((sp) => sp.id === p.productId)?.customizable)
                      .filter((p) => {
                        if (!q) return true;
                        const prod = shopProducts.find((sp) => sp.id === p.productId);
                        return (p.email || "").toLowerCase().includes(q) || (prod?.title || "").toLowerCase().includes(q);
                      })
                      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
                    if (rows.length === 0) {
                      return <p className="text-sm text-muted-600">No customizable-product purchases yet.</p>;
                    }
                    return rows.map((p) => {
                      const prod = shopProducts.find((sp) => sp.id === p.productId);
                      const onHosting = p.hostingPlan === "monthly" && p.hostingStatus && p.hostingStatus !== "canceled";
                      const badge =
                        p.hostingStatus === "active"
                          ? { label: "ACTIVE", cls: "border-emerald-300 bg-emerald-50 text-emerald-700" }
                          : p.hostingStatus === "past_due"
                          ? { label: "PAST DUE", cls: "border-amber-300 bg-amber-50 text-amber-700" }
                          : p.hostingStatus === "pending"
                          ? { label: "PENDING", cls: "border-line-strong bg-white/70 text-muted-600" }
                          : { label: "NOT SUBSCRIBED", cls: "border-line-strong bg-white/70 text-muted-500" };
                      const busy = hostingPurchaseBusy === p.id;
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-white/60 px-4 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-medium text-ink-900">{p.email || "Unknown buyer"}</span>
                              <span className={`font-mono-label rounded-full border px-2 py-0.5 text-[9px] font-medium ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>
                            <div className="font-mono-label truncate text-[10px] text-muted-500">{prod?.title || "Deleted script"}</div>
                          </div>
                          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-shrink-0">
                            <button
                              onClick={() => copyDownloadLink(p.id, p.token)}
                              disabled={!p.token}
                              className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                            >
                              {copiedLinkId === p.id ? "Copied!" : "Copy link"}
                            </button>
                            {onHosting ? (
                              <button
                                onClick={() => removeHostingForPurchase(p.id, p.email)}
                                disabled={busy}
                                className="rounded-full border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-400 disabled:opacity-60"
                              >
                                Remove
                              </button>
                            ) : (
                              <button
                                onClick={() => addHostingForPurchase(p.id, p.email)}
                                disabled={busy}
                                className="rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:border-emerald-400 disabled:opacity-60"
                              >
                                Add
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {sitesError && (
                <div className="mb-5 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-sm text-red-700">{sitesError}</div>
              )}

              {sitesLoading && !sitesLoaded ? (
                <div className="glass flex items-center justify-center rounded-2xl p-10 text-muted-600">
                  <Loader2 size={18} className="animate-spin" />
                </div>
              ) : sites.length === 0 ? (
                <div className="glass rounded-2xl p-10 text-center text-sm text-muted-600">
                  No sites yet — one gets created automatically the first time a buyer downloads a customizable product.
                </div>
              ) : (
                <div className="space-y-3">
                  {sites.map((s) => {
                      const badge =
                        s.status === "revoked"
                          ? { label: "REVOKED", cls: "border-red-300 bg-red-50 text-red-700" }
                          : s.status === "locked"
                          ? { label: "LOCKED", cls: "border-amber-300 bg-amber-50 text-amber-700" }
                          : { label: "ACTIVE", cls: "border-emerald-300 bg-emerald-50 text-emerald-700" };
                      const busy = siteActionBusy === s.id;
                      const revealed = revealedPasswords[s.id];
                      const hostingBadge =
                        s.hostingPlan !== "monthly"
                          ? null
                          : s.hostingStatus === "active"
                          ? { label: "HOSTING ACTIVE", cls: "border-emerald-300 bg-emerald-50 text-emerald-700" }
                          : s.hostingStatus === "past_due"
                          ? { label: "HOSTING PAST DUE", cls: "border-amber-300 bg-amber-50 text-amber-700" }
                          : s.hostingStatus === "canceled"
                          ? { label: "HOSTING CANCELED", cls: "border-line-strong bg-white/70 text-muted-500" }
                          : { label: "HOSTING PENDING", cls: "border-line-strong bg-white/70 text-muted-600" };
                      return (
                        <div key={s.id} className="glass rounded-2xl p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display font-bold text-ink-900">
                                  {s.buyerEmail || "Unknown buyer"}
                                </span>
                                <span className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                {hostingBadge && (
                                  <span className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${hostingBadge.cls}`}>
                                    {hostingBadge.label}
                                  </span>
                                )}
                              </div>
                              <div className="font-mono-label mt-1 break-words text-[10px] text-muted-500">
                                {s.id} · {s.productTitle || s.templateKey} · {s.itemCount} {s.kind}
                              </div>
                              <div className="mt-1 break-words text-xs text-muted-500">
                                Created {timeAgo(s.createdAt)}
                                {" · "}
                                {s.lastLoginAt ? `Last admin login ${timeAgo(s.lastLoginAt)}` : "Never logged in"}
                              </div>
                              {s.hostingPlan === "monthly" && (
                                <div className="font-mono-label mt-1 text-[10px] text-muted-500">
                                  {s.hostingSubscriptionCode ? `SUB ${s.hostingSubscriptionCode}` : "NO SUBSCRIPTION CODE YET"}
                                  {s.hostingActivatedAt && ` · activated ${timeAgo(s.hostingActivatedAt)}`}
                                  {s.hostingLastFailedAt && ` · last failed charge ${timeAgo(s.hostingLastFailedAt)}`}
                                </div>
                              )}
                              {revealed && (
                                <div className="mt-2 flex items-center gap-2 rounded-xl border border-accent-500/40 bg-accent-100/60 px-3 py-2">
                                  <span className="font-mono-label text-xs text-ink-900">New password: {revealed}</span>
                                  <span className="text-[10px] text-muted-500">(shown once — copy it to the buyer now)</span>
                                </div>
                              )}
                            </div>
                            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-shrink-0">
                              {s.hostingPlan === "monthly" && s.hostingStatus !== "active" && (
                                <button
                                  onClick={() => hostingOverrideAction(s.id, "active")}
                                  disabled={busy}
                                  className="rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:border-emerald-400 disabled:opacity-60"
                                >
                                  Mark hosting active
                                </button>
                              )}
                              {s.hostingPlan === "monthly" && s.hostingStatus === "active" && (
                                <button
                                  onClick={() => hostingOverrideAction(s.id, "past_due")}
                                  disabled={busy}
                                  className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-700 transition hover:border-amber-400 disabled:opacity-60"
                                >
                                  Mark past due
                                </button>
                              )}
                              {s.hostingPlan === "monthly" && s.hostingStatus !== "canceled" && (
                                <button
                                  onClick={() => hostingOverrideAction(s.id, "canceled")}
                                  disabled={busy}
                                  className="rounded-full border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-400 disabled:opacity-60"
                                >
                                  Cancel hosting
                                </button>
                              )}
                              <button
                                onClick={() => copyDownloadLink(s.id, s.purchaseDownloadToken)}
                                disabled={!s.purchaseDownloadToken}
                                className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                              >
                                {copiedLinkId === s.id ? "Copied!" : "Copy link"}
                              </button>
                              <button
                                onClick={() => resetSitePassword(s.id)}
                                disabled={busy}
                                className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                              >
                                Reset password
                              </button>
                              {s.status === "active" && (
                                <button
                                  onClick={() => setSiteStatusAction(s.id, "locked")}
                                  disabled={busy}
                                  className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-700 transition hover:border-amber-400 disabled:opacity-60"
                                >
                                  Lock
                                </button>
                              )}
                              {s.status !== "active" && (
                                <button
                                  onClick={() => setSiteStatusAction(s.id, "active")}
                                  disabled={busy}
                                  className="rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:border-emerald-400 disabled:opacity-60"
                                >
                                  Reactivate
                                </button>
                              )}
                              {s.status !== "revoked" && (
                                <button
                                  onClick={() => setSiteStatusAction(s.id, "revoked")}
                                  disabled={busy}
                                  className="rounded-full border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-400 disabled:opacity-60"
                                >
                                  Revoke
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {sitesLoaded && siteTotal > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-muted-500">
                    Showing {(sitePage - 1) * sitePageSize + 1}
                    {"–"}
                    {Math.min(sitePage * sitePageSize, siteTotal)} of {siteTotal} site
                    {siteTotal === 1 ? "" : "s"}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => loadSites({ page: sitePage - 1 })}
                      disabled={sitesLoading || sitePage <= 1}
                      className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-mono-label text-[10px] text-muted-500">
                      Page {sitePage} of {siteTotalPages}
                    </span>
                    <button
                      onClick={() => loadSites({ page: sitePage + 1 })}
                      disabled={sitesLoading || sitePage >= siteTotalPages}
                      className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ---------- TRANSACTIONS TAB ---------- */}
          {tab === "transactions" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">Paystack transactions</h2>
                <div className="flex items-center gap-2">
                  <select
                    value={txStatusFilter}
                    onChange={(e) => {
                      setTxStatusFilter(e.target.value);
                      loadTransactions(1, e.target.value);
                    }}
                    className="rounded-full border border-line-strong bg-white/70 px-3 py-1.5 text-xs text-ink-900 outline-none focus:border-accent-500"
                  >
                    <option value="">All statuses</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                    <option value="abandoned">Abandoned</option>
                  </select>
                  <button
                    onClick={() => loadTransactions(txPage, txStatusFilter)}
                    disabled={txLoading}
                    className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                  >
                    {txLoading ? <Loader2 size={13} className="animate-spin" /> : null}
                    Refresh
                  </button>
                </div>
              </div>

              {!paystackReady ? (
                <p className="glass rounded-2xl p-5 text-sm text-muted-600">
                  PAYSTACK_SECRET_KEY is not set, so this can&apos;t reach Paystack yet.
                </p>
              ) : txError ? (
                <p className="glass rounded-2xl p-5 text-sm text-red-600">{txError}</p>
              ) : txLoading && transactions.length === 0 ? (
                <p className="glass flex items-center gap-2 rounded-2xl p-5 text-sm text-muted-600">
                  <Loader2 size={14} className="animate-spin" /> Loading transactions…
                </p>
              ) : transactions.length === 0 ? (
                <p className="glass rounded-2xl p-5 text-sm text-muted-600">No transactions yet.</p>
              ) : (
                <div className="space-y-3">
                  {transactions.map((tx) => {
                    const result = refundResults[tx.reference];
                    const refundable = tx.status === "success";
                    return (
                      <div key={tx.id} className="glass rounded-2xl p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-display font-bold text-ink-900">
                                {money(tx.amount, tx.currency || "NGN")}
                              </span>
                              <span
                                className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                                  tx.status === "success"
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                    : tx.status === "refunded"
                                    ? "border-sky-300 bg-sky-50 text-sky-700"
                                    : "border-amber-300 bg-amber-50 text-amber-700"
                                }`}
                              >
                                {tx.status.toUpperCase()}
                              </span>
                              {tx.productTitle && (
                                <span className="font-mono-label rounded-full border border-line-strong bg-white/70 px-2.5 py-0.5 text-[10px] text-muted-600">
                                  {tx.productTitle}
                                </span>
                              )}
                            </div>
                            <div className="font-mono-label mt-1.5 text-[10px] text-muted-500">
                              {tx.email && (
                                <a href={`mailto:${tx.email}`} className="hover:text-accent-600 hover:underline">
                                  {tx.email}
                                </a>
                              )}
                              {tx.email && " · "}
                              {tx.paidAt ? timeAgo(tx.paidAt) : timeAgo(tx.createdAt)}
                              {" · REF: "}
                              {tx.reference}
                            </div>
                          </div>

                          {refundable && (
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={refundDrafts[tx.reference] ?? ""}
                                  onChange={(e) =>
                                    setRefundDrafts((m) => ({ ...m, [tx.reference]: e.target.value }))
                                  }
                                  placeholder={`Full (${tx.amount})`}
                                  className="w-28 rounded-full border border-line-strong bg-white/70 px-3 py-1.5 text-xs text-ink-900 outline-none focus:border-accent-500"
                                />
                                <button
                                  onClick={() =>
                                    askConfirm(`Refund ${tx.email || tx.reference}? This can't be undone.`, () =>
                                      refundTransactionAction(tx)
                                    )
                                  }
                                  disabled={refundingRef === tx.reference}
                                  className="flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3.5 py-1.5 text-[11px] font-medium text-red-700 transition hover:border-red-400 disabled:opacity-60"
                                >
                                  {refundingRef === tx.reference && <Loader2 size={12} className="animate-spin" />}
                                  {refundingRef === tx.reference ? "Refunding…" : "Refund"}
                                </button>
                              </div>
                              {result?.error && <span className="text-[11px] text-red-600">{result.error}</span>}
                              {result?.success && (
                                <span className="text-[11px] text-emerald-700">
                                  Refunded {money(result.amount, tx.currency || "NGN")}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => loadTransactions(Math.max(1, txPage - 1), txStatusFilter)}
                      disabled={txLoading || txPage <= 1}
                      className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-mono-label text-[10px] text-muted-500">
                      PAGE {txPage}
                      {txPageCount ? ` / ${txPageCount}` : ""}
                    </span>
                    <button
                      onClick={() => loadTransactions(txPage + 1, txStatusFilter)}
                      disabled={txLoading || (txPageCount ? txPage >= txPageCount : transactions.length < 10)}
                      className="rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ---------- DISPUTES TAB ---------- */}
          {tab === "disputes" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">Script disputes</h2>
                <div className="flex flex-wrap items-center gap-3">
                  {disputes.length > 0 && (
                    <a
                      href="/api/export/disputes"
                      className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-3.5 py-1.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                    >
                      <Sheet size={13} /> Export CSV
                    </a>
                  )}
                  {openDisputes > 0 && (
                    <span className="font-mono-label flex items-center gap-2 text-[11px] tracking-wide text-muted-600">
                      <span className="link-light link-light--blink" aria-hidden="true" />
                      {openDisputes} OPEN
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {disputes.map((d) => (
                  <div key={d.id} className="glass rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-display font-bold text-ink-900">{d.productTitle}</span>
                          <span
                            className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                              d.status === "open"
                                ? "border-amber-300 bg-amber-50 text-amber-700"
                                : "border-emerald-300 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {d.status.toUpperCase()}
                          </span>
                          <span className="font-mono-label rounded-full border border-line-strong bg-white/70 px-2.5 py-0.5 text-[10px] text-muted-600">
                            {d.reason}
                          </span>
                        </div>
                        <div className="font-mono-label mt-1.5 text-[10px] text-muted-500">
                          <a href={`mailto:${d.email}`} className="hover:text-accent-600 hover:underline">{d.email}</a>
                          {" · "}{timeAgo(d.createdAt)}
                        </div>
                        <div className="mt-2.5 max-h-56 space-y-2 overflow-y-auto rounded-xl border border-line bg-paper p-3">
                          {(d.messages || []).map((m) => (
                            <div key={m.id} className={`flex ${m.from === "admin" ? "justify-end" : "justify-start"}`}>
                              <div
                                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                                  m.from === "admin" ? "bg-accent-500/10 text-ink-900" : "bg-white text-ink-900"
                                }`}
                              >
                                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                                <p className="font-mono-label mt-1 text-[9px] text-muted-500">
                                  {m.from === "admin" ? "You" : "Buyer"} · {timeAgo(m.createdAt)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
                          <input
                            value={replyDrafts[d.id] ?? ""}
                            onChange={(e) => setReplyDrafts((m) => ({ ...m, [d.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                sendDisputeReply(d);
                              }
                            }}
                            placeholder="Reply to buyer..."
                            title="They'll see this, and get emailed if Resend is set up"
                            className="w-full min-w-0 flex-1 rounded-xl border border-line-strong bg-white/70 px-3.5 py-2 text-xs text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500"
                          />
                          <button
                            onClick={() => sendDisputeReply(d)}
                            disabled={sendingReplyId === d.id || !(replyDrafts[d.id] || "").trim()}
                            className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                          >
                            {sendingReplyId === d.id ? <Loader2 size={13} className="animate-spin" /> : "Reply"}
                          </button>
                        </div>
                        <p className="font-mono-label mt-1 text-[9px] text-muted-500">
                          They&apos;ll see this, and get emailed if Resend is set up
                        </p>
                        {d.status === "open" ? (
                          <input
                            value={resolutionNoteDrafts[d.id] ?? ""}
                            onChange={(e) => setResolutionNoteDrafts((m) => ({ ...m, [d.id]: e.target.value }))}
                            placeholder="Resolution note (optional)"
                            title="e.g. 'Refunded via Paystack', 'Resent link'"
                            className="mt-2.5 w-full min-w-0 rounded-xl border border-line-strong bg-white/70 px-3.5 py-2 text-xs text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500"
                          />
                        ) : (
                          d.resolutionNote && (
                            <p className="font-mono-label mt-2.5 text-[10px] text-muted-500">
                              RESOLUTION: {d.resolutionNote}
                            </p>
                          )
                        )}
                        {d.reference && (
                          <div className="mt-2.5 rounded-xl border border-line-strong bg-white/60 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono-label text-[10px] text-muted-500">REF: {d.reference}</span>
                              <button
                                onClick={() => verifyDisputePayment(d)}
                                disabled={verifyingId === d.id}
                                className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-1.5 text-[11px] font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                              >
                                {verifyingId === d.id && <Loader2 size={12} className="animate-spin" />}
                                {verifyingId === d.id ? "Checking..." : "Verify with Paystack"}
                              </button>
                            </div>

                            {verifyResults[d.id] && (
                              <div className="mt-2 text-xs">
                                {verifyResults[d.id].found ? (
                                  <>
                                    <p className={verifyResults[d.id].status === "success" ? "text-emerald-700" : "text-red-600"}>
                                      Paystack shows: <strong>{String(verifyResults[d.id].status).toUpperCase()}</strong>
                                      {" · "}{money(verifyResults[d.id].amount, verifyResults[d.id].currency || "NGN")}
                                      {" · "}{verifyResults[d.id].email}
                                    </p>
                                    {verifyResults[d.id].alreadyRecorded ? (
                                      <p className="mt-1 text-muted-600">A purchase already exists for this reference.</p>
                                    ) : verifyResults[d.id].status === "success" ? (
                                      <button
                                        onClick={() => recoverDispute(d)}
                                        disabled={recoveringId === d.id}
                                        className="btn-gradient mt-2 flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                                      >
                                        {recoveringId === d.id && <Loader2 size={12} className="animate-spin" />}
                                        {recoveringId === d.id ? "Creating..." : "Create purchase & send link"}
                                      </button>
                                    ) : (
                                      <p className="mt-1 text-muted-600">Not a successful payment — nothing to recover.</p>
                                    )}
                                    {verifyResults[d.id].recoverError && (
                                      <p className="mt-1 text-red-600">{verifyResults[d.id].recoverError}</p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-red-600">{verifyResults[d.id].reason}</p>
                                )}
                              </div>
                            )}

                            {recoverNeedsProduct[d.id] && (
                              <div className="mt-2">
                                <select
                                  onChange={(e) => e.target.value && recoverDispute(d, e.target.value)}
                                  defaultValue=""
                                  className="rounded-lg border border-line-strong bg-white px-2 py-1.5 text-xs text-ink-900"
                                >
                                  <option value="" disabled>Which script was this for?</option>
                                  {recoverNeedsProduct[d.id].map((p) => (
                                    <option key={p.id} value={p.id}>{p.title}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        )}
                        {renewedLinks[d.id] && (
                          <div
                            className={`mt-2.5 rounded-xl border p-3 text-xs ${
                              renewedLinks[d.id].emailed
                                ? "border-emerald-300 bg-emerald-50/90 text-emerald-800"
                                : "border-amber-300 bg-amber-50/90 text-amber-800"
                            }`}
                          >
                            {renewedLinks[d.id].emailed ? (
                              <>Link renewed and emailed to the buyer automatically.</>
                            ) : (
                              <>
                                Link renewed, but the automatic email didn&apos;t send
                                {renewedLinks[d.id].reason ? `: ${renewedLinks[d.id].reason}` : "."}
                                {" "}Copied to your clipboard instead — use &ldquo;Email buyer&rdquo; to send it manually:{" "}
                                <a href={renewedLinks[d.id].link} target="_blank" rel="noopener noreferrer" className="underline">
                                  {renewedLinks[d.id].link}
                                </a>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-shrink-0 sm:justify-end">
                        {d.purchaseId && (
                          <button
                            onClick={() => renewDisputeLink(d)}
                            disabled={renewingId === d.id}
                            className="flex items-center gap-1.5 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                            title="Reset download count and restart the 7-day expiry for this buyer's link"
                          >
                            {renewingId === d.id && <Loader2 size={13} className="animate-spin" />}
                            {renewingId === d.id ? "Sending..." : "Resend link"}
                          </button>
                        )}
                        <a
                          href={`mailto:${d.email}?subject=Re: your ${d.productTitle} purchase`}
                          className="rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        >
                          Email buyer
                        </a>
                        <button
                          onClick={() => toggleDisputeStatus(d)}
                          className="rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        >
                          {d.status === "open" ? "Mark resolved" : "Reopen"}
                        </button>
                        <button
                          onClick={() => removeDispute(d.id)}
                          className="flex-shrink-0 rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-red-400 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && disputes.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <AlertTriangle className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No disputes yet. If a buyer reports an issue from their download page,
                    it lands here and you get a Telegram alert.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ---------- CUSTOMERS TAB ---------- */}
          {tab === "customers" && (
            <>
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">Customers</h2>
                <div className="relative w-full max-w-xs">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-500" />
                  <input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search by email..."
                    className="w-full rounded-full border border-line-strong bg-white/80 py-2 pl-9 pr-4 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {customers
                  .filter((c) => c.email.includes(customerSearch.trim().toLowerCase()))
                  .map((c) => {
                    const isOpen = expandedCustomer === c.email;
                    const openDisputeCount = c.disputes.filter((d) => d.status === "open").length;
                    return (
                      <div key={c.email} className="glass rounded-2xl p-5">
                        <button
                          onClick={() => setExpandedCustomer(isOpen ? null : c.email)}
                          className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink-900">{c.email}</div>
                            <div className="font-mono-label mt-0.5 text-[10px] text-muted-500">
                              {c.purchases.length} PURCHASE{c.purchases.length !== 1 ? "S" : ""}
                              {c.leads.length > 0 && ` · ${c.leads.length} LEAD${c.leads.length !== 1 ? "S" : ""}`}
                              {c.disputes.length > 0 && ` · ${c.disputes.length} DISPUTE${c.disputes.length !== 1 ? "S" : ""}`}
                              {" · LAST ACTIVE "}{timeAgo(c.lastActivity)}
                            </div>
                          </div>
                          <div className="flex flex-shrink-0 items-center gap-3">
                            {openDisputeCount > 0 && (
                              <span className="font-mono-label rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-medium text-amber-700">
                                {openDisputeCount} OPEN
                              </span>
                            )}
                            <span className="font-display font-bold text-ink-900">{money(c.totalSpent, "NGN")}</span>
                          </div>
                        </button>

                        {isOpen && (
                          <div className="mt-4 space-y-3 border-t border-line pt-4">
                            {c.purchases.length > 0 && (
                              <div>
                                <div className="font-mono-label mb-1.5 text-[10px] tracking-wide text-muted-500">PURCHASES</div>
                                <div className="space-y-1">
                                  {c.purchases.map((pu) => {
                                    const prod = shopProducts.find((p) => p.id === pu.productId);
                                    return (
                                      <div key={pu.id} className="flex justify-between text-sm text-ink-900">
                                        <span>{prod?.title || "Deleted script"}</span>
                                        <span className="text-muted-600">{money(pu.amount, "NGN")} · {timeAgo(pu.createdAt)}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            {c.disputes.length > 0 && (
                              <div>
                                <div className="font-mono-label mb-1.5 text-[10px] tracking-wide text-muted-500">DISPUTES</div>
                                <div className="space-y-1">
                                  {c.disputes.map((d) => (
                                    <button
                                      key={d.id}
                                      onClick={() => setTab("disputes")}
                                      className="flex w-full justify-between text-left text-sm text-ink-900 hover:text-accent-600"
                                    >
                                      <span>{d.reason}</span>
                                      <span className="text-muted-600">{d.status} · {timeAgo(d.createdAt)}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                            {c.leads.length > 0 && (
                              <div>
                                <div className="font-mono-label mb-1.5 text-[10px] tracking-wide text-muted-500">LEADS</div>
                                <div className="space-y-1">
                                  {c.leads.map((l) => (
                                    <button
                                      key={l.id}
                                      onClick={() => setTab("leads")}
                                      className="flex w-full justify-between text-left text-sm text-ink-900 hover:text-accent-600"
                                    >
                                      <span>{l.need || "General enquiry"}</span>
                                      <span className="text-muted-600">{l.status} · {timeAgo(l.createdAt)}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {!loading && customers.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <Users className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No customers yet — this fills in automatically from purchases, disputes, and leads.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ---------- LEADS TAB ---------- */}
          {tab === "leads" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">
                  {leadsView === "contact" ? "Leads inbox" : leadsView === "features" ? "Feature requests" : "Preview unlocks"}
                </h2>
                <div className="flex items-center gap-3">
                  {leadsView === "contact" && unread > 0 && (
                    <span className="font-mono-label flex items-center gap-2 text-[11px] tracking-wide text-muted-600">
                      <span className="link-light link-light--blink" aria-hidden="true" />
                      {unread} UNREAD
                    </span>
                  )}
                  {leadsView === "contact" && contactLeads.length > 0 && (
                    <button
                      onClick={() => downloadCsv("leads")}
                      className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <Sheet size={13} /> Export CSV
                    </button>
                  )}
                  {leadsView === "preview" && previewUnlocks.length > 0 && (
                    <button
                      onClick={() => downloadCsv("preview-unlocks")}
                      className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <Sheet size={13} /> Export CSV
                    </button>
                  )}
                </div>
              </div>

              <div className="mb-5 flex flex-wrap gap-2">
                <button
                  onClick={() => setLeadsView("contact")}
                  className={`font-mono-label flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                    leadsView === "contact"
                      ? "bg-ink-900 text-white"
                      : "border border-line-strong bg-white/70 text-muted-600 hover:border-accent-500"
                  }`}
                >
                  <Inbox size={12} /> CONTACT FORM {contactLeads.length > 0 && `(${contactLeads.length})`}
                </button>
                <button
                  onClick={() => setLeadsView("features")}
                  className={`font-mono-label flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                    leadsView === "features"
                      ? "bg-ink-900 text-white"
                      : "border border-line-strong bg-white/70 text-muted-600 hover:border-accent-500"
                  }`}
                >
                  <Sparkles size={12} /> FEATURE REQUESTS {featureLeads.length > 0 && `(${featureLeads.length})`}
                </button>
                <button
                  onClick={() => setLeadsView("preview")}
                  className={`font-mono-label flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                    leadsView === "preview"
                      ? "bg-ink-900 text-white"
                      : "border border-line-strong bg-white/70 text-muted-600 hover:border-accent-500"
                  }`}
                >
                  <Eye size={12} /> PREVIEW UNLOCKS {previewUnlocks.length > 0 && `(${previewUnlocks.length})`}
                </button>
              </div>

              {leadsView === "features" ? (
                <>
                  <p className="mb-4 text-xs text-muted-600">
                    Feature requests submitted from the customizer, grouped by the same ask so a
                    pattern across buyers is easy to spot. Rule of thumb: 2+ separate buyers asking
                    for the same thing → build it into the template. A one-off → quote it as paid
                    custom work.
                  </p>
                  <div className="space-y-3">
                    {featureGroups.map(({ items }) => {
                      const lead = items[0];
                      const repeatCount = items.length;
                      return (
                        <div key={lead.id} className="glass rounded-2xl p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {repeatCount > 1 && (
                                  <span className="font-mono-label rounded-full border border-accent-500/40 bg-accent-100 px-2.5 py-0.5 text-[10px] font-medium text-accent-600">
                                    ASKED BY {repeatCount}
                                  </span>
                                )}
                                <span className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${FEATURE_STATUS_META[lead.featureStatus]?.chip || FEATURE_STATUS_META.pending.chip}`}>
                                  {FEATURE_STATUS_META[lead.featureStatus]?.label || "PENDING"}
                                </span>
                                <span className="font-mono-label text-[10px] text-muted-500">{timeAgo(lead.createdAt)}</span>
                              </div>
                              <p className="mt-2 text-sm text-ink-900">{lead.message}</p>
                              <div className="mt-2 text-xs text-muted-600">
                                {items.map((l, i) => (
                                  <span key={l.id}>
                                    {i > 0 && ", "}
                                    <button onClick={() => viewLead(l)} className="underline decoration-line-strong underline-offset-2 hover:text-accent-600">
                                      {l.name}
                                    </button>
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="flex flex-shrink-0 flex-wrap gap-1.5">
                              {FEATURE_STATUS_ORDER.map((st) => (
                                <button
                                  key={st}
                                  onClick={() => items.forEach((l) => patchLead(l.id, { featureStatus: st }))}
                                  className={`font-mono-label rounded-full px-3 py-1 text-[10px] font-medium tracking-wide transition ${
                                    lead.featureStatus === st
                                      ? "bg-ink-900 text-white"
                                      : `border ${FEATURE_STATUS_META[st].chip} hover:opacity-80`
                                  }`}
                                >
                                  {FEATURE_STATUS_META[st].label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {!loading && featureGroups.length === 0 && (
                    <div className="glass rounded-2xl p-12 text-center">
                      <Sparkles className="mx-auto mb-3 text-muted-500" size={28} />
                      <p className="text-sm text-muted-600">
                        No feature requests yet. When a customizer visitor asks for something the
                        template doesn&apos;t do, it lands here.
                      </p>
                    </div>
                  )}
                </>
              ) : leadsView === "preview" ? (
                <>
                  <p className="mb-4 text-xs text-muted-600">
                    Customizer visitors who submitted their email to unlock the real live preview
                    (real photos, not demo placeholders) — a warmer signal than the general contact
                    form, since these people got far enough to want to see their actual site. This
                    is separate from buyers: it doesn&apos;t mean they purchased.
                  </p>
                  <div className="space-y-3">
                    {previewUnlocks.map((u) => {
                      const prod = shopProducts.find((p) => p.id === u.productId);
                      return (
                        <div key={u.id} className="glass rounded-2xl p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate font-display font-bold text-ink-900">{u.email}</div>
                              <div className="mt-1 text-xs text-muted-600">
                                {prod?.title || u.productId || "Unknown script"}
                                {u.templateKey ? ` · ${u.templateKey}` : ""}
                              </div>
                            </div>
                            <span className="font-mono-label flex-shrink-0 text-[10px] text-muted-500">
                              {timeAgo(u.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {!loading && previewUnlocks.length === 0 && (
                    <div className="glass rounded-2xl p-12 text-center">
                      <Eye className="mx-auto mb-3 text-muted-500" size={28} />
                      <p className="text-sm text-muted-600">
                        No preview unlocks yet. When a customizer visitor enters their email to see
                        the real live preview, it lands here.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <>
              {dueLeads.length > 0 && (
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-sm text-amber-900">
                  <CalendarClock size={17} className="mt-0.5 flex-shrink-0" />
                  <div>
                    <strong>Follow-ups due:</strong>{" "}
                    {dueLeads.map((l, i) => (
                      <span key={l.id}>
                        {i > 0 && ", "}
                        <button onClick={() => viewLead(l)} className="font-medium underline decoration-amber-400 underline-offset-2 hover:text-amber-950">
                          {l.name}
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative mb-4">
                <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-500" />
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search leads by name, email, or message..."
                  className={`${inputClasses} pl-11`}
                />
              </div>

              <div className="mb-5 flex flex-wrap gap-2">
                {["all", ...STATUS_ORDER].map((f) => {
                  const count = f === "all" ? contactLeads.length : contactLeads.filter((l) => l.status === f).length;
                  return (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`font-mono-label rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                        filter === f
                          ? "bg-ink-900 text-white"
                          : "border border-line-strong bg-white/70 text-muted-600 hover:border-accent-500"
                      }`}
                    >
                      {f === "all" ? "ALL" : STATUS_META[f].label} {count > 0 && `(${count})`}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {filteredLeads.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => viewLead(l)}
                    className={`glass block w-full rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${
                      !l.read ? "ring-1 ring-accent-500/40" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {!l.read ? (
                          <span className="link-light flex-shrink-0" aria-hidden="true" />
                        ) : (
                          <MailOpen size={14} className="flex-shrink-0 text-muted-500" />
                        )}
                        <span className={`truncate ${!l.read ? "font-display font-bold text-ink-900" : "font-medium text-muted-600"}`}>
                          {l.name}
                        </span>
                        {l.need && (
                          <span className="font-mono-label hidden flex-shrink-0 rounded-full border border-line-strong bg-white/70 px-2.5 py-0.5 text-[10px] text-muted-600 lg:inline">
                            {l.need}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-shrink-0 items-center gap-2.5">
                        {l.followUp && l.followUp <= today() && l.status !== "won" && l.status !== "lost" && (
                          <span className="font-mono-label flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-medium text-amber-700">
                            <CalendarClock size={10} /> DUE
                          </span>
                        )}
                        {invoices.some((inv) => inv.leadId === l.id) && (
                          <span className="font-mono-label hidden rounded-full border border-accent-500/40 bg-accent-100 px-2.5 py-0.5 text-[10px] font-medium text-accent-600 sm:inline">
                            INVOICED
                          </span>
                        )}
                        <span className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${STATUS_META[l.status]?.chip || STATUS_META.new.chip}`}>
                          {STATUS_META[l.status]?.label || "NEW"}
                        </span>
                        <span className="font-mono-label text-[10px] text-muted-500">{timeAgo(l.createdAt)}</span>
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 pl-7 text-sm text-muted-600">{l.message}</p>
                  </button>
                ))}
              </div>

              {!loading && filteredLeads.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <Inbox className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    {contactLeads.length === 0
                      ? "No leads yet. When someone submits the contact form on the site, it lands here."
                      : "No leads match this filter or search."}
                  </p>
                </div>
              )}
                </>
              )}
            </>
          )}
          {/* ---------- TESTIMONIALS TAB ---------- */}
          {tab === "testimonials" && (
            <>
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-ink-900">Testimonials</h2>
                <button
                  onClick={() => setTForm({ name: "", role: "", quote: "" })}
                  className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={16} /> Add testimonial
                </button>
              </div>

              <div className="space-y-3">
                {testimonials.map((t) => (
                  <div key={t.id} className="glass flex items-start gap-4 rounded-2xl p-5">
                    <Quote size={18} className="mt-1 flex-shrink-0 text-accent-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-relaxed text-ink-900">&ldquo;{t.quote}&rdquo;</p>
                      <div className="font-mono-label mt-2 text-[11px] tracking-wide text-muted-500">
                        {t.name}{t.role ? `, ${t.role}` : ""}
                      </div>
                    </div>
                    <div className="flex flex-shrink-0 gap-2">
                      <button
                        onClick={() => setTForm({ ...t })}
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => removeTestimonial(t.id)}
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-red-400 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && testimonials.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <Quote className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No testimonials yet. Add one and a &ldquo;What clients say&rdquo; section appears on the site automatically.
                  </p>
                </div>
              )}
            </>
          )}
          {/* ---------- SITE SETTINGS TAB ---------- */}
          {tab === "site" && site && (
            <form onSubmit={saveSite} className="max-w-2xl">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-ink-900">Site settings</h2>
              </div>

              {siteSaved && (
                <div className="mb-5 rounded-2xl border border-emerald-300 bg-emerald-50/90 p-4 text-sm text-emerald-800">
                  Saved. The website updates immediately.
                </div>
              )}

              <div className="glass rounded-2xl p-6">
                <h3 className="font-display mb-1 font-bold text-ink-900">Contact details</h3>
                <p className="mb-5 text-xs text-muted-600">
                  Used everywhere at once: the contact section, footer, WhatsApp buttons, and your invoices.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="s-phone" className={labelClasses}>PHONE (AS DISPLAYED)</label>
                    <input id="s-phone" required value={site.phone}
                      onChange={(e) => setSite({ ...site, phone: e.target.value })}
                      className={inputClasses} />
                  </div>
                  <div>
                    <label htmlFor="s-email" className={labelClasses}>EMAIL</label>
                    <input id="s-email" required type="email" value={site.email}
                      onChange={(e) => setSite({ ...site, email: e.target.value })}
                      className={inputClasses} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="s-wa" className={labelClasses}>WHATSAPP NUMBER (DIGITS ONLY, WITH COUNTRY CODE)</label>
                    <input id="s-wa" required value={site.whatsapp}
                      onChange={(e) => setSite({ ...site, whatsapp: e.target.value.replace(/\D/g, "") })}
                      placeholder="2348133895222" className={inputClasses} />
                  </div>
                </div>
              </div>

              <div className="glass mt-4 rounded-2xl p-6">
                <h3 className="font-display mb-1 font-bold text-ink-900">Workspace photo</h3>
                <p className="mb-5 text-xs text-muted-600">
                  The framed photo in the &ldquo;Why choose us&rdquo; section. Portrait or square images look best.
                </p>
                <div className="relative h-56 overflow-hidden rounded-xl border border-line-strong">
                  <Image src={site.workspacePhoto} alt="Workspace photo preview" fill sizes="640px" className="object-cover" />
                </div>
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-white/60 py-4 text-sm text-muted-600 transition hover:border-accent-500 hover:text-accent-600">
                  {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
                  {uploading ? "Uploading..." : "Replace photo (JPG, PNG, WEBP, max 5MB)"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                    onChange={(e) => e.target.files?.[0] && uploadWorkspacePhoto(e.target.files[0])} />
                </label>
                <div className="mt-4">
                  <label htmlFor="s-caption" className={labelClasses}>PHOTO CAPTION</label>
                  <input id="s-caption" value={site.workspaceCaption}
                    onChange={(e) => setSite({ ...site, workspaceCaption: e.target.value })}
                    placeholder="FIELD PHOTO / WYNTEK WORKSPACE" className={inputClasses} />
                </div>
              </div>

              <button type="submit" disabled={saving || uploading}
                className="btn-gradient mt-5 flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white disabled:opacity-60">
                {saving && <Loader2 size={16} className="animate-spin" />}
                Save settings
              </button>
            </form>
          )}

          {tab === "site" && site && (
            <div className="mt-4 max-w-2xl">
              <div className="glass rounded-2xl p-6">
                <h3 className="font-display mb-1 font-bold text-ink-900">Notifications</h3>
                <p className="mb-4 text-xs text-muted-600">
                  Sends a real test message using your TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID env
                  vars. If this fails, the reason is shown below — no need to dig through server logs.
                </p>
                <button
                  type="button"
                  onClick={testTelegram}
                  disabled={testingTelegram}
                  className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                >
                  {testingTelegram && <Loader2 size={15} className="animate-spin" />}
                  Send test Telegram message
                </button>
                {telegramTestResult && (
                  <div
                    className={`mt-3 rounded-xl border p-3 text-sm ${
                      telegramTestResult.sent
                        ? "border-emerald-300 bg-emerald-50/90 text-emerald-800"
                        : "border-red-300 bg-red-50/90 text-red-700"
                    }`}
                  >
                    {telegramTestResult.sent
                      ? "Sent! Check Telegram now."
                      : telegramTestResult.reason || "Failed for an unknown reason."}
                  </div>
                )}
              </div>

              <div className="glass mt-4 rounded-2xl p-6">
                <h3 className="font-display mb-1 font-bold text-ink-900">Daily digest</h3>
                <p className="mb-4 text-xs text-muted-600">
                  A once-a-day Telegram summary of overdue invoices, open disputes, and leads
                  untouched for 3+ days. This button sends it right now, for testing. To actually
                  get it daily, add a cron job on your server (e.g. Oracle Cloud) that hits:
                  <br />
                  <code className="font-mono-label mt-1 block break-all rounded-lg bg-paper px-2 py-1.5 text-[11px] text-ink-900">
                    curl &quot;{typeof window !== "undefined" ? window.location.origin : ""}/api/cron/digest?secret=YOUR_CRON_SECRET&quot;
                  </code>
                  once every morning (set <code className="font-mono-label">CRON_SECRET</code> in
                  .env.local first — any random string works).
                </p>
                <button
                  type="button"
                  onClick={testDigest}
                  disabled={testingDigest}
                  className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-accent-500 hover:text-accent-600 disabled:opacity-60"
                >
                  {testingDigest && <Loader2 size={15} className="animate-spin" />}
                  Send digest now
                </button>
                {digestTestResult && (
                  <div
                    className={`mt-3 rounded-xl border p-3 text-sm ${
                      digestTestResult.sent
                        ? "border-emerald-300 bg-emerald-50/90 text-emerald-800"
                        : "border-red-300 bg-red-50/90 text-red-700"
                    }`}
                  >
                    {digestTestResult.sent
                      ? `Sent! ${digestTestResult.hasAnything ? "Check Telegram for what needs attention." : "Everything was quiet — check Telegram to confirm."}`
                      : digestTestResult.reason || digestTestResult.error || "Failed for an unknown reason."}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- QUOTES TAB ---------- */}
          {tab === "quotes" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">Quotes</h2>
                <button
                  onClick={() => newInvoiceForm(null, "quote")}
                  className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={16} /> Create quote
                </button>
              </div>

              <div className="space-y-3">
                {quotes.map((qt) => {
                  const converted = realInvoices.find((i) => i.quoteId === qt.id);
                  return (
                    <div key={qt.id} className="glass flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl p-4 sm:p-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono-label text-[11px] tracking-wide text-accent-600">{qt.number}</span>
                          <span
                            className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                              qt.status === "accepted"
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                : qt.status === "declined"
                                ? "border-line-strong bg-white/70 text-muted-500"
                                : "border-accent-500/40 bg-accent-100 text-accent-600"
                            }`}
                          >
                            {qt.status.toUpperCase()}
                          </span>
                          {converted && (
                            <span className="font-mono-label hidden rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700 sm:inline">
                              {converted.number}
                            </span>
                          )}
                        </div>
                        <div className="font-display mt-1 truncate font-bold text-ink-900">{qt.client}</div>
                        <div className="font-mono-label mt-0.5 text-[10px] text-muted-500">
                          {qt.date} · valid until {qt.dueDate || "n/a"}
                        </div>
                      </div>
                      <div className="font-display text-lg font-bold text-ink-900">
                        {money(invoiceTotal(qt), qt.currency)}
                      </div>
                      <div className="flex flex-shrink-0 flex-wrap gap-2">
                        {qt.status !== "accepted" && (
                          <button
                            onClick={() => convertQuote(qt)}
                            className="btn-gradient flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                            title="Client said yes: turn this quote into an invoice"
                          >
                            To invoice <ArrowRight size={13} />
                          </button>
                        )}
                        <button
                          onClick={() => downloadInvoice(qt)}
                          className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                          title="Download HTML quote"
                        >
                          <Download size={14} />
                        </button>
                        <button
                          onClick={() => duplicateDoc(qt)}
                          className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                          title="Duplicate"
                        >
                          <Copy size={14} />
                        </button>
                        {qt.status === "sent" && (
                          <button
                            onClick={() =>
                              fetch(`/api/invoices/${qt.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json", "x-admin-password": password },
                                body: JSON.stringify({ status: "declined" }),
                              }).then((r) => r.ok && loadAll(password))
                            }
                            className="rounded-full border border-line-strong bg-white/70 px-3.5 py-2 text-xs font-medium text-muted-600 transition hover:border-red-400 hover:text-red-600"
                            title="Mark as declined"
                          >
                            Declined
                          </button>
                        )}
                        <button
                          onClick={() =>
                            setIForm({
                              ...qt,
                              items: qt.items.map((it) => ({ desc: it.desc, amount: String(it.amount) })),
                              discount: qt.discount ? String(qt.discount) : "",
                              deposit: qt.deposit ? String(qt.deposit) : "",
                            })
                          }
                          className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => removeInvoice(qt.id)}
                          className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-red-400 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!loading && quotes.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <FileSignature className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No quotes yet. Create one from a lead (or here), send the client the styled HTML,
                    and convert it to an invoice when they say yes.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ---------- INVOICES TAB ---------- */}
          {tab === "invoices" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink-900">Invoices</h2>
                <div className="flex items-center gap-3">
                  {invoices.length > 0 && (
                    <button
                      onClick={() => downloadCsv("invoices")}
                      className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-accent-500"
                    >
                      <Sheet size={13} /> Export CSV
                    </button>
                  )}
                  <button
                    onClick={newInvoiceForm}
                  className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    <Plus size={16} /> Create invoice
                  </button>
                </div>
              </div>

              {invoices.length > 3 && (
                <div className="relative mb-4">
                  <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-500" />
                  <input
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search invoices by number, client, or email..."
                    className={`${inputClasses} pl-11`}
                  />
                </div>
              )}

              <div className="space-y-3">
                {filteredInvoices.map((inv) => (
                  <div key={inv.id} className="glass flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-label text-[11px] tracking-wide text-accent-600">{inv.number}</span>
                        <button
                          onClick={() => toggleInvoicePaid(inv)}
                          title="Click to toggle paid status"
                          className={`font-mono-label rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition hover:opacity-80 ${
                            inv.status === "paid"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                              : "border-amber-300 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {inv.status === "paid" ? "PAID" : "UNPAID"}
                        </button>
                      </div>
                      <div className="font-display mt-1 truncate font-bold text-ink-900">{inv.client}</div>
                      <div className="font-mono-label mt-0.5 text-[10px] text-muted-500">
                        {inv.date} · due {inv.dueDate || "n/a"}
                      </div>
                    </div>
                    <div className="font-display text-lg font-bold text-ink-900">
                      {money(invoiceTotal(inv), inv.currency)}
                    </div>
                    <div className="flex flex-shrink-0 gap-2">
                      <button
                        onClick={() => downloadInvoice(inv)}
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        title="Download HTML invoice"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => duplicateDoc(inv)}
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        title="Duplicate"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        onClick={() =>
                          setIForm({
                            ...inv,
                            items: inv.items.map((it) => ({ desc: it.desc, amount: String(it.amount) })),
                            discount: inv.discount ? String(inv.discount) : "",
                            deposit: inv.deposit ? String(inv.deposit) : "",
                          })
                        }
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-accent-500 hover:text-accent-600"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => removeInvoice(inv.id)}
                        className="rounded-full border border-line-strong bg-white/70 p-2.5 text-ink-900 transition hover:border-red-400 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && invoices.length === 0 && (
                <div className="glass rounded-2xl p-12 text-center">
                  <FileText className="mx-auto mb-3 text-muted-500" size={28} />
                  <p className="text-sm text-muted-600">
                    No invoices yet. Create one, download the styled HTML, and send it to your client
                    (they can print it or save it as a PDF).
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ---------- Invoice form modal ---------- */}
      {iForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm">
          <form onSubmit={saveInvoice} className="glass max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white/95 p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-ink-900">
                {iForm.id
                  ? iForm.kind === "quote" ? "Edit quote" : "Edit invoice"
                  : iForm.kind === "quote" ? "Create quote" : "Create invoice"}
              </h2>
              <button type="button" onClick={() => setIForm(null)} className="text-muted-500 transition hover:text-ink-900">
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="i-client" className={labelClasses}>CLIENT NAME</label>
                <input id="i-client" required value={iForm.client}
                  onChange={(e) => setIForm({ ...iForm, client: e.target.value })}
                  placeholder="FashionHub Lekki" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="i-number" className={labelClasses}>{iForm.kind === "quote" ? "QUOTE NUMBER" : "INVOICE NUMBER"}</label>
                <input id="i-number" required value={iForm.number}
                  onChange={(e) => setIForm({ ...iForm, number: e.target.value })}
                  className={inputClasses} />
              </div>
              <div>
                <label htmlFor="i-email" className={labelClasses}>CLIENT EMAIL (OPTIONAL)</label>
                <input id="i-email" type="email" value={iForm.email}
                  onChange={(e) => setIForm({ ...iForm, email: e.target.value })}
                  placeholder="client@business.com" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="i-phone" className={labelClasses}>CLIENT PHONE (OPTIONAL)</label>
                <input id="i-phone" value={iForm.phone}
                  onChange={(e) => setIForm({ ...iForm, phone: e.target.value })}
                  placeholder="+234 ..." className={inputClasses} />
              </div>
              <div>
                <label htmlFor="i-date" className={labelClasses}>ISSUE DATE</label>
                <input id="i-date" type="date" required value={iForm.date}
                  onChange={(e) => setIForm({ ...iForm, date: e.target.value })}
                  className={inputClasses} />
              </div>
              <div>
                <label htmlFor="i-due" className={labelClasses}>{iForm.kind === "quote" ? "VALID UNTIL" : "DUE DATE"}</label>
                <input id="i-due" type="date" value={iForm.dueDate}
                  onChange={(e) => setIForm({ ...iForm, dueDate: e.target.value })}
                  className={inputClasses} />
              </div>
            </div>

            <div className="mt-5">
              <span className={labelClasses}>LINE ITEMS</span>
              <div className="space-y-2.5">
                {iForm.items.map((it, idx) => (
                  <div key={idx} className="flex gap-2.5">
                    <input
                      value={it.desc}
                      onChange={(e) => {
                        const items = [...iForm.items];
                        items[idx] = { ...items[idx], desc: e.target.value };
                        setIForm({ ...iForm, items });
                      }}
                      placeholder={idx === 0 ? "e.g. Business website - design & build" : "Service description"}
                      className={`min-w-0 flex-1 ${inputBare}`}
                    />
                    <input
                      type="number" min="0" step="0.01"
                      value={it.amount}
                      onChange={(e) => {
                        const items = [...iForm.items];
                        items[idx] = { ...items[idx], amount: e.target.value };
                        setIForm({ ...iForm, items });
                      }}
                      placeholder="Amount"
                      className={`w-28 flex-shrink-0 sm:w-36 ${inputBare}`}
                    />
                    {iForm.items.length > 1 && (
                      <button type="button"
                        onClick={() => setIForm({ ...iForm, items: iForm.items.filter((_, i2) => i2 !== idx) })}
                        className="flex-shrink-0 self-center text-muted-500 transition hover:text-red-600" title="Remove item">
                        <X size={17} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button"
                onClick={() => setIForm({ ...iForm, items: [...iForm.items, { ...EMPTY_ITEM }] })}
                className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-accent-600 transition hover:text-accent-500">
                <Plus size={14} /> Add item
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="i-currency" className={labelClasses}>CURRENCY</label>
                <select id="i-currency" value={iForm.currency}
                  onChange={(e) => setIForm({ ...iForm, currency: e.target.value })}
                  className={inputClasses}>
                  <option value="NGN">&#8358; Naira</option>
                  <option value="USD">$ US Dollar</option>
                  <option value="EUR">&euro; Euro</option>
                  <option value="GBP">&pound; Pound</option>
                </select>
              </div>
              <div>
                <label htmlFor="i-discount" className={labelClasses}>DISCOUNT (OPTIONAL)</label>
                <input id="i-discount" type="number" min="0" step="0.01" value={iForm.discount}
                  onChange={(e) => setIForm({ ...iForm, discount: e.target.value })}
                  placeholder="0" className={inputClasses} />
              </div>
              {iForm.kind !== "quote" && (
                <div>
                  <label htmlFor="i-deposit" className={labelClasses}>DEPOSIT PAID (OPTIONAL)</label>
                  <input id="i-deposit" type="number" min="0" step="0.01" value={iForm.deposit}
                    onChange={(e) => setIForm({ ...iForm, deposit: e.target.value })}
                    placeholder="0" className={inputClasses} />
                </div>
              )}
            </div>

            <div className="mt-5">
              <label htmlFor="i-pay" className={labelClasses}>PAYMENT DETAILS (SHOWN ON INVOICE)</label>
              <textarea id="i-pay" rows={3} value={iForm.paymentDetails}
                onChange={(e) => setIForm({ ...iForm, paymentDetails: e.target.value })}
                placeholder={"Bank: GTBank\nAccount name: Wyntek Technologies\nAccount number: 0123456789"}
                className={`resize-y ${inputClasses}`} />
            </div>

            <div className="mt-5">
              <label htmlFor="i-notes" className={labelClasses}>NOTES (OPTIONAL)</label>
              <textarea id="i-notes" rows={2} value={iForm.notes}
                onChange={(e) => setIForm({ ...iForm, notes: e.target.value })}
                placeholder="e.g. 50% deposit to begin, balance on delivery. Valid for 14 days."
                className={`resize-y ${inputClasses}`} />
            </div>

            <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
              <div>
                <div className="font-mono-label text-[10px] tracking-wide text-muted-500">
                  {iForm.kind === "quote" ? "QUOTED TOTAL" : Number(iForm.deposit) > 0 ? "BALANCE DUE" : "TOTAL DUE"}
                </div>
                <div className="font-display text-2xl font-bold text-ink-900">
                  {money(invoiceTotal(iForm), iForm.currency)}
                </div>
              </div>
              <button type="submit" disabled={saving}
                className="btn-gradient flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white disabled:opacity-60">
                {saving && <Loader2 size={16} className="animate-spin" />}
                {iForm.id ? "Save changes" : iForm.kind === "quote" ? "Create quote" : "Create invoice"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---------- Script product form modal ---------- */}
      {prodForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm">
          <form onSubmit={saveShopProduct} className="glass max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white/95 p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-ink-900">
                {prodForm.id ? "Edit script" : "Add script"}
              </h2>
              <button type="button" onClick={() => setProdForm(null)} className="text-muted-500 transition hover:text-ink-900">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="p-title" className={labelClasses}>SCRIPT NAME</label>
                <input id="p-title" required value={prodForm.title}
                  onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })}
                  placeholder="E-commerce starter (Next.js)" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="p-desc" className={labelClasses}>DESCRIPTION</label>
                <textarea id="p-desc" required rows={3} value={prodForm.desc}
                  onChange={(e) => setProdForm({ ...prodForm, desc: e.target.value })}
                  placeholder="What does it do, and what does the buyer get?" className={`resize-y ${inputClasses}`} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="p-price" className={labelClasses}>PRICE (&#8358;)</label>
                  <input id="p-price" required type="number" min="100" step="1" value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    placeholder="25000" className={inputClasses} />
                </div>
                <div>
                  <label htmlFor="p-high" className={labelClasses}>HIGHLIGHTS (COMMA-SEPARATED)</label>
                  <input id="p-high" value={prodForm.highlights}
                    onChange={(e) => setProdForm({ ...prodForm, highlights: e.target.value })}
                    placeholder="Mobile-ready, Paystack built in" className={inputClasses} />
                </div>
              </div>
              <div>
                <span className={labelClasses}>PREVIEW IMAGE</span>
                {prodForm.image ? (
                  <div className="relative h-36 overflow-hidden rounded-xl border border-line-strong">
                    <Image src={prodForm.image} alt="Preview" fill sizes="480px" className="object-cover" />
                    <button type="button" onClick={() => setProdForm({ ...prodForm, image: "" })}
                      className="absolute right-2 top-2 rounded-full bg-ink-950/70 p-1.5 text-white transition hover:bg-ink-950" title="Remove image">
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-white/60 py-5 text-sm text-muted-600 transition hover:border-accent-500 hover:text-accent-600">
                    {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
                    {uploading ? "Uploading..." : "Upload preview image"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                      onChange={(e) => e.target.files?.[0] && uploadProductImage(e.target.files[0])} />
                  </label>
                )}
                {prodForm.customizable && (
                  <button
                    type="button"
                    onClick={generateProductImage}
                    disabled={generatingImg}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-accent-500/50 bg-accent-100 py-2.5 text-sm font-semibold text-accent-600 transition hover:bg-accent-500 hover:text-white disabled:opacity-60"
                  >
                    {generatingImg ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                    {generatingImg
                      ? "Capturing homepage..."
                      : prodForm.image
                      ? "Regenerate from template"
                      : "Generate image from template"}
                  </button>
                )}
                {!prodForm.customizable && prodForm.file && scriptEntries.length > 0 && (
                  <div className="mt-2 space-y-2 rounded-xl border border-accent-500/40 bg-accent-100/60 p-3">
                    <label htmlFor="p-entry" className={labelClasses}>SCREENSHOT WHICH PAGE?</label>
                    <select id="p-entry" value={scriptEntry}
                      onChange={(e) => setScriptEntry(e.target.value)}
                      className={inputClasses}>
                      {scriptEntries.map((e) => (
                        <option key={e} value={e}>{e}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={screenshotScriptPage}
                      disabled={generatingImg || !scriptEntry}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-accent-500/50 bg-accent-100 py-2.5 text-sm font-semibold text-accent-600 transition hover:bg-accent-500 hover:text-white disabled:opacity-60"
                    >
                      {generatingImg ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      {generatingImg ? "Capturing page..." : prodForm.image ? "Re-shoot this page" : "Screenshot this page"}
                    </button>
                    <p className="font-mono-label text-[10px] text-muted-500">
                      BEST FOR STATIC HTML SCRIPTS. FRAMEWORK APPS THAT NEED A BUILD MAY LOOK BLANK — UPLOAD AN IMAGE INSTEAD.
                    </p>
                  </div>
                )}
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-white/60 p-3.5">
                <input type="checkbox" checked={!!prodForm.customizable}
                  onChange={(e) => setProdForm({ ...prodForm, customizable: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-accent-600" />
                <span className="text-sm text-ink-900">
                  <strong>Customizable template.</strong>{" "}
                  <span className="text-muted-600">
                    Buyers design it live (colors, features, layout) and download their own version.
                    No .zip needed; the file is generated per buyer.
                  </span>
                </span>
              </label>
              {prodForm.customizable && (
                <div>
                  <label htmlFor="p-template" className={labelClasses}>CUSTOMIZER TEMPLATE</label>
                  <select id="p-template" value={prodForm.templateKey || "ecommerce"}
                    onChange={(e) => {
                      const key = e.target.value;
                      setProdForm({ ...prodForm, templateKey: key });
                      applyTemplateListing(key);
                    }}
                    className={inputClasses}>
                    {allTemplateOptions.map((t) => (
                      <option key={t.key} value={t.key}>{t.label}</option>
                    ))}
                  </select>
                  <p className="font-mono-label mt-1.5 text-[10px] text-muted-500">
                    WHICH BUILT-IN TEMPLATE BUYERS DESIGN AND DOWNLOAD.
                  </p>
                  {uploadedListingFor(prodForm.templateKey) && (
                    <button
                      type="button"
                      onClick={() => applyTemplateListing(prodForm.templateKey, { force: true })}
                      className="mt-2 text-xs font-semibold text-accent-600 transition hover:underline"
                    >
                      Fill in name / description / price / highlights from template
                    </button>
                  )}
                </div>
              )}
              {!prodForm.customizable && (
              <div>
                <span className={labelClasses}>SCRIPT FILE (.ZIP, WHAT THE BUYER DOWNLOADS)</span>
                {prodForm.file ? (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-800">
                    <span className="font-mono-label truncate text-xs">{prodForm.file}</span>
                    <button type="button" onClick={() => setProdForm({ ...prodForm, file: "" })}
                      className="ml-3 flex-shrink-0 text-emerald-700 transition hover:text-red-600" title="Remove file">
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-white/60 py-5 text-sm text-muted-600 transition hover:border-accent-500 hover:text-accent-600">
                    {uploadingZip ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                    {uploadingZip ? "Uploading..." : "Upload script .zip (max 50MB)"}
                    <input type="file" accept=".zip,application/zip" className="hidden"
                      onChange={(e) => e.target.files?.[0] && uploadProductZip(e.target.files[0])} />
                  </label>
                )}
                <p className="font-mono-label mt-1.5 text-[10px] text-muted-500">
                  STORED PRIVATELY. ONLY PAID BUYERS GET A DOWNLOAD LINK.
                </p>
              </div>
              )}
            </div>
            <button type="submit" disabled={saving || uploading || uploadingZip}
              className="btn-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60">
              {saving && <Loader2 size={16} className="animate-spin" />}
              {prodForm.id ? "Save changes" : "Add script"}
            </button>
          </form>
        </div>
      )}

      {/* ---------- Testimonial form modal ---------- */}
      {tForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm">
          <form onSubmit={saveTestimonial} className="glass w-full max-w-lg rounded-2xl bg-white/95 p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-ink-900">
                {tForm.id ? "Edit testimonial" : "Add testimonial"}
              </h2>
              <button type="button" onClick={() => setTForm(null)} className="text-muted-500 transition hover:text-ink-900">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="t-name" className={labelClasses}>CLIENT NAME</label>
                <input id="t-name" required value={tForm.name}
                  onChange={(e) => setTForm({ ...tForm, name: e.target.value })}
                  placeholder="Adaeze Okafor" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="t-role" className={labelClasses}>BUSINESS / ROLE (OPTIONAL)</label>
                <input id="t-role" value={tForm.role}
                  onChange={(e) => setTForm({ ...tForm, role: e.target.value })}
                  placeholder="Owner, FashionHub Lekki" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="t-quote" className={labelClasses}>QUOTE</label>
                <textarea id="t-quote" required rows={4} value={tForm.quote}
                  onChange={(e) => setTForm({ ...tForm, quote: e.target.value })}
                  placeholder="What did they say about working with you?" className={`resize-y ${inputClasses}`} />
              </div>
            </div>
            <button type="submit" disabled={saving}
              className="btn-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60">
              {saving && <Loader2 size={16} className="animate-spin" />}
              {tForm.id ? "Save changes" : "Add to site"}
            </button>
          </form>
        </div>
      )}

      {/* ---------- Lead detail modal ---------- */}
      {openLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm" onClick={() => setOpenLead(null)}>
          <div className="glass w-full max-w-lg rounded-2xl bg-white/95 p-7" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-ink-900">{openLead.name}</h2>
                <a href={`mailto:${openLead.email}`} className="text-sm text-accent-600 hover:underline">
                  {openLead.email}
                </a>
              </div>
              <button onClick={() => setOpenLead(null)} className="text-muted-500 transition hover:text-ink-900">
                <X size={20} />
              </button>
            </div>
            <div className="font-mono-label mb-4 flex flex-wrap gap-2 text-[10px] tracking-wide text-muted-600">
              {openLead.need && (
                <span className="rounded-full border border-line-strong bg-white/70 px-2.5 py-1">{openLead.need}</span>
              )}
              <span className="rounded-full border border-line-strong bg-white/70 px-2.5 py-1">
                {new Date(openLead.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="whitespace-pre-wrap rounded-xl border border-line bg-paper p-4 text-sm leading-relaxed text-ink-900">
              {openLead.message}
            </p>

            <div className="mt-5">
              <span className="font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600">
                {openLead.need === FEATURE_REQUEST_NEED ? "TRIAGE" : "STATUS"}
              </span>
              <div className="flex flex-wrap gap-2">
                {openLead.need === FEATURE_REQUEST_NEED
                  ? FEATURE_STATUS_ORDER.map((st) => (
                      <button
                        key={st}
                        onClick={() => patchLead(openLead.id, { featureStatus: st })}
                        className={`font-mono-label rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                          openLead.featureStatus === st
                            ? "bg-ink-900 text-white"
                            : `border ${FEATURE_STATUS_META[st].chip} hover:opacity-80`
                        }`}
                      >
                        {FEATURE_STATUS_META[st].label}
                      </button>
                    ))
                  : STATUS_ORDER.map((st) => (
                      <button
                        key={st}
                        onClick={() => patchLead(openLead.id, { status: st })}
                        className={`font-mono-label rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide transition ${
                          openLead.status === st
                            ? "bg-ink-900 text-white"
                            : `border ${STATUS_META[st].chip} hover:opacity-80`
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
              </div>
            </div>

            <div className="mt-5">
              <label htmlFor="lead-followup" className="font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600">
                FOLLOW UP ON
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="lead-followup"
                  type="date"
                  value={openLead.followUp || ""}
                  onChange={(e) => patchLead(openLead.id, { followUp: e.target.value })}
                  className={inputBare}
                />
                {openLead.followUp && (
                  <button
                    onClick={() => patchLead(openLead.id, { followUp: "" })}
                    className="text-xs font-medium text-muted-500 transition hover:text-red-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5">
              <label htmlFor="lead-notes" className="font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600">
                PRIVATE NOTES
              </label>
              <textarea
                id="lead-notes"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="e.g. Quoted 450k, follow up on Friday"
                className="w-full resize-y rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20"
              />
              {notesDraft !== (openLead.notes || "") && (
                <button
                  onClick={saveNotes}
                  disabled={savingNotes}
                  className="btn-gradient mt-2 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {savingNotes && <Loader2 size={13} className="animate-spin" />}
                  Save notes
                </button>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => newInvoiceForm(openLead, "quote")}
                className="btn-gradient flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
              >
                <FileSignature size={15} /> Create quote
              </button>
              <button
                onClick={() => newInvoiceForm(openLead, "invoice")}
                className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-accent-500"
              >
                <FileText size={15} /> Create invoice
              </button>
              <a
                href={`mailto:${openLead.email}?subject=Re: your Wyntek inquiry`}
                className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-accent-500"
              >
                <Mail size={15} /> Reply by email
              </a>
              <button
                onClick={() => setLeadRead(openLead, false) || setOpenLead(null)}
                className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-accent-500"
              >
                <Check size={15} /> Mark unread
              </button>
              <button
                onClick={() => removeLead(openLead.id)}
                className="flex items-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-sm font-medium text-red-600 transition hover:border-red-400"
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Project form modal ---------- */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm">
          <form onSubmit={saveProject} className="glass max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white/95 p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-ink-900">
                {form.id ? "Edit project" : "Add project"}
              </h2>
              <button type="button" onClick={() => setForm(null)} className="text-muted-500 transition hover:text-ink-900">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="f-title" className={labelClasses}>TITLE</label>
                <input id="f-title" required value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Fashion marketplace platform" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="f-tag" className={labelClasses}>CATEGORY TAG</label>
                <input id="f-tag" required value={form.tag}
                  onChange={(e) => setForm({ ...form, tag: e.target.value })}
                  placeholder="BUSINESS WEBSITE" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="f-desc" className={labelClasses}>DESCRIPTION</label>
                <textarea id="f-desc" required rows={3} value={form.desc}
                  onChange={(e) => setForm({ ...form, desc: e.target.value })}
                  placeholder="One or two sentences about the project." className={`resize-y ${inputClasses}`} />
              </div>
              <div>
                <label htmlFor="f-stats" className={labelClasses}>HIGHLIGHTS (COMMA-SEPARATED, MAX 4)</label>
                <input id="f-stats" value={form.stats}
                  onChange={(e) => setForm({ ...form, stats: e.target.value })}
                  placeholder="Mobile-first, Full checkout flow" className={inputClasses} />
              </div>
              <div>
                <label htmlFor="f-link" className={labelClasses}>LINK (GITHUB OR LIVE DEMO, OPTIONAL)</label>
                <input id="f-link" type="url" value={form.link}
                  onChange={(e) => setForm({ ...form, link: e.target.value })}
                  placeholder="https://github.com/you/project" className={inputClasses} />
              </div>
              <div>
                <span className={labelClasses}>SCREENSHOT (OPTIONAL)</span>
                {form.image ? (
                  <div className="relative h-36 overflow-hidden rounded-xl border border-line-strong">
                    <Image src={form.image} alt="Project screenshot preview" fill sizes="480px" className="object-cover" />
                    <button type="button" onClick={() => setForm({ ...form, image: "" })}
                      className="absolute right-2 top-2 rounded-full bg-ink-950/70 p-1.5 text-white transition hover:bg-ink-950" title="Remove image">
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-white/60 py-6 text-sm text-muted-600 transition hover:border-accent-500 hover:text-accent-600">
                    {uploading ? <Loader2 size={17} className="animate-spin" /> : <UploadCloud size={17} />}
                    {uploading ? "Uploading..." : "Upload an image (JPG, PNG, WEBP, max 5MB)"}
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden"
                      onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
                  </label>
                )}
              </div>
            </div>

            <button type="submit" disabled={saving || uploading}
              className="btn-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60">
              {saving && <Loader2 size={16} className="animate-spin" />}
              {form.id ? "Save changes" : "Add to site"}
            </button>
          </form>
        </div>
      )}

      {/* ---------- Confirm dialog (replaces window.confirm) ---------- */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-sm rounded-2xl bg-white/95 p-6 text-center"
          >
            <div
              className={`mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full ${
                confirmDialog.danger ? "bg-red-100 text-red-600" : "bg-accent-100 text-accent-600"
              }`}
            >
              <AlertTriangle size={20} />
            </div>
            <p className="font-display text-base font-semibold text-ink-900">Are you sure?</p>
            <p className="mt-1.5 text-sm text-muted-600">{confirmDialog.message}</p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 rounded-full border border-line-strong bg-white/70 py-2.5 text-sm font-semibold text-ink-900 transition hover:border-accent-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const run = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  run?.();
                }}
                className={`flex-1 rounded-full py-2.5 text-sm font-semibold text-white transition ${
                  confirmDialog.danger ? "bg-red-600 hover:bg-red-700" : "btn-gradient"
                }`}
              >
                {confirmDialog.danger ? "Delete" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
