// ============================================================
//  YOUR SHIPMENTS - the owner maintains this list (or edits it
//  through admin/index.html). A customer's tracking number is
//  matched against "code" below. Add a new row per shipment and
//  update its "status" and "history" as it moves.
// ============================================================
window.SITE_SHIPMENTS = [
  {
    code: "SWD1024",
    recipient: "A. Okafor",
    destination: "Lekki Phase 1, Lagos",
    status: "In transit",
    updated: "Today, 10:24 AM",
    history: [
      { label: "Picked up", place: "Ikeja hub", done: true },
      { label: "In transit", place: "En route to Lekki", done: true },
      { label: "Out for delivery", place: "Lekki dispatch", done: false },
      { label: "Delivered", place: "", done: false }
    ]
  },
  {
    code: "SWD1025",
    recipient: "B. Musa",
    destination: "Wuse 2, Abuja",
    status: "Delivered",
    updated: "Yesterday, 4:12 PM",
    history: [
      { label: "Picked up", place: "Lagos hub", done: true },
      { label: "In transit", place: "Lagos to Abuja", done: true },
      { label: "Out for delivery", place: "Wuse dispatch", done: true },
      { label: "Delivered", place: "Received by B. Musa", done: true }
    ]
  }
];

window.SITE_SERVICES = [
  { icon: "\u26A1", title: "Same-Day Delivery", desc: "Doorstep pickup and drop-off within the city before 6pm." },
  { icon: "\uD83D\uDCE6", title: "Parcel & Documents", desc: "Safe handling for packages, files and small freight." },
  { icon: "\uD83D\uDE9A", title: "Interstate Dispatch", desc: "Reliable delivery to all 36 states, tracked end to end." },
  { icon: "\uD83C\uDFE2", title: "Business Logistics", desc: "Scheduled runs and bulk dispatch for online vendors." }
];

window.SITE_REVIEWS = [
  { stars: 5, text: "My package got to Abuja next morning. Tracking kept me calm the whole time.", who: "Chidinma E." },
  { stars: 5, text: "Booked a pickup on WhatsApp, rider was at my shop in 20 minutes.", who: "Tunde B." },
  { stars: 4, text: "Affordable and reliable for my online store deliveries.", who: "Grace O." }
];
