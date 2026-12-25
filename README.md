# Narendra DAIRY POINT — Milk Dairy Billing Software (PWA)

Bilingual (**Hindi + English**) static web & installable **PWA** billing software built purely with HTML, CSS, and JavaScript. No build step or backend server is required.

## Key Features

- **3 Quick Billing Modes**: `Private` (`#view-billing`), `VLC Bill` (`#view-vlc`), & `VLC Pro Data Bill` (`#view-vlc-pro`).
- **Private Entry (`#view-billing`)**: 7-step progressive wizard starting with **`Date`** → **`M & E`** (Morning / Evening) → 1-time **`Fixed Rate`** → 1-time **`S.C. (Code)`** → **`Milk Quantity`** → **`Fat %`** → **`Add to Bill`** (clean receipt with `Narendra DAIRY POINT`, no `BILL NO`/`SHIFT` clutter), click-to-edit rows, and automatic `localStorage` saving.
- **VLC Milk Bill (`#view-vlc`)**: Dot-matrix statement format (`KG-WT`, `FAT%`, `SNF%`, `KG-FAT`, `KG-SNF`, `RATE`, `VALUE(Rs.)`) using 52% FAT / 48% SNF @ 6.5 / 9.0, with 1-time `Fixed Rate` & `S.C.`, click-to-edit rows, auto-save, Daily Sync, and Print / PDF export.
- **VLC Pro Data Bill (`#view-vlc-pro`)**: Exact dot-matrix statement with **`CLR`**, **`H.L. DIST.`**, **`RT - CODE`**, **`HEAD-LOAD`**, **`SOCIETY VALUE`**, **`INCENTIVE VALUE`**, **`BANK DEDUCTION`** (default 0.1% rounded or fixed ₹), and **`NET PAYABLE`** using the **95% FAT / 5% SNF @ 6.5 / 9.0** two-axis formula (`kgFatRate = round(rate * 95 / 6.5, 2)`, `kgSnfRate = round(rate * 5 / 9.0, 2)`).
- **Bilingual UI (हिंदी / EN)**, **Morning / Evening Shift**, **Light / Dark Theme**, **Fat + SNF Rate Chart**, **Reports & PDF Export**, and **Offline PWA Support** (`manifest.webmanifest` + `sw.js`).
- **Fully Responsive**: Desktop (`1560px+`), laptop (`<= 1240px`), tablet (`<= 1120px` / `<= 820px` mobile drawer + bottom nav), and mobile (`<= 640px` / `<= 480px` / `<= 380px`).

## Project Structure

```text
narendra-dairy-point/
├── index.html              # App shell, 7 views, modals & ledger drawer
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Network-first offline Service Worker (v17)
├── .nojekyll               # Direct static hosting support (GitHub Pages)
├── css/
│   └── styles.css          # Theme tokens, animations, dot-matrix & responsive layout
├── js/
│   ├── data.js             # localStorage persistence, Fat/SNF & VLC Pro Data engines
│   ├── i18n.js             # Hindi + English translations
│   ├── animations.js       # Counters, ripples, toasts
│   └── app.js              # Controller, progressive wizards, edit & auto-save logic
└── icons/
    └── icon.svg            # App icon
```

## Run Locally or Publish (Public Static Code)

Because all paths are relative (`./`) and there are zero build tools required, you can publish directly to any static host:

- **Local preview**: Serve this folder with any static HTTP server (e.g. `http://localhost:8765/?v=17`).
- **GitHub Pages**: Push the extracted files to a GitHub repository and enable **Settings → Pages → Deploy from branch (`main` / `root`)**.
- **Netlify / Vercel / Cloudflare Pages**: Drag-and-drop the folder/zip or connect the repository with **no build command** and publish directory `.`.
- **cPanel / Plesk (`public_html` / `httpdocs`)**: Upload `narendra-dairy-point-public.zip` and extract into the web root.
