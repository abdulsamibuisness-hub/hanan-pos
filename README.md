# Hanan POS — Steel, Electronics & Crockery Centre

Mobile-first, 100% offline POS & thermal receipt billing app built with **React + TypeScript + Tailwind CSS v4**, ready to wrap as an Android APK via **Capacitor**.

## Features

- **Register (POS & Quick Billing):** Searchable catalog (grid/list + category filters), Bulk Add (`Add Item List to Bill`) with smart catalog matching & quantities, Quick Item Entry with save-to-catalog option, inline editable price/qty cart, Payment Type (`Cash`, `Card`, `Transfer`), Salesman dropdown, **Custom Grand Total (auto-discount)**, and live monochrome thermal receipt preview with dithered logo & Urdu RTL return policy footer.
- **Items (Catalog Management):** Searchable catalog with SKU, Category, Warranty, quick `+` to add directly to Register cart, and Add / Edit / Delete modal.
- **Receipts (History & Daily Summary):** Today's Sales (`Rs.`), Total Receipts, and Average Bill KPI cards, filterable chronological history with status badges (`Printed (LAN)`, `Sent to Print`, `Shared`, `Saved`), and full preview with Reprint, Re-share PNG, WhatsApp text, and ESC/POS `.bin` download.
- **Settings (Shop, Staff & Printer):** Editable shop details & Urdu RTL policy, logo upload with live 1-bit monochrome dithering (`Floyd-Steinberg`, `Atkinson`, `Threshold`) and darkness control, thermal paper width (`58 mm` / `72 mm` / `80 mm`) and margins, LAN ESC/POS printer config (`192.168.0.102:9100`, Auto-Cut, Cash Drawer, Test Print), and staff management.
- **100% Offline:** IndexedDB persistence (`hanan_pos_db`) with `localStorage` fallback.

## Local Development

```bash
npm install
npm run dev
```

## Build & Wrap as Android APK (Capacitor)

```bash
npm run build
npx cap add android      # first time only
npx cap sync android
npx cap open android     # opens Android Studio to build APK
```

> **Note on Direct LAN TCP Printing (`port 9100`):** Web browsers cannot open raw TCP sockets directly. When wrapped as a Capacitor Android APK, wire a native TCP socket plugin to `window.Capacitor.Plugins.ThermalPrinter.sendEscPos({ host, port, bytes })` — `src/lib/escpos.ts` already generates complete ESC/POS binary frames (header, table, totals, cash drawer pulse `ESC p`, and auto-cut `GS V 66`).
