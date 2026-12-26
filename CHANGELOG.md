# Changelog

All notable changes to Threadboard are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [0.3.0] - 2026-12-25

### Features

- **banners:** Add uncropped museum, botanical, space, and vintage cover collections

## [0.2.0] - 2026-12-25

### Features

- **tauri:** Add Tauri v2 desktop and mobile setup, onboarding entry, and RSC export fix
- **sync-beta:** Harden P2P WebRTC/CRDT sync, add QR-first pairing with scanner, and optimize mobile UI
- **sync-beta:** Add BroadcastChannel multi-tab sync, resume banner, and LAN manifest diff
- **vault:** Add inline & page comments, hide scrollbars, and default wide editor width
- **ui,vault:** Directional theme transition, section/file favicons, mobile left-align, remove linked panel, and runtime fixes
- **landing:** Rebuild live editor showcase, scroll transitions, nav copy, and leak fixes
- **vault:** Add linked pages panel, YouTube/Maps/Excalidraw embeds, left move button, and scroll/resize fixes
- **landing,vault:** Scroll-driven use-cases, liquid nav swap, fresh screenshots, remove pills, and perf fixes
- **landing:** Add feature chroma grid and refine use-cases and footer
- **vault:** Add bookmark link previews, update landing visuals, and polish UI
- **vault:** Unify visual block theme, frameless table, spellcheck, citations, and top-level routes
- **notes:** Optimize SEO, a11y, editor safety, folder move, block rail, code and chart blocks
- **ui:** Keep mobile nav on top outside editor and sync favicon with page icon
- **vault:** Harden disk sync, add Notion-style routes, editor UI, emojis, banners, and slash menu
- Make landing static and streamline markdown note creation
- Apply brand logo, responsive polish, and search fix
- **nav:** Open files without browser history stacking and add Back-to-Home controls
- **a11y:** Improve database keyboard navigation, ARIA live feedback, and board/table focus accessibility
- Add subitems, dependencies, property sidebar, formula/rollup upgrades, and timeline wheel scroll
- Add FullCalendar/TanStack/dnd-kit/Virtuoso database views, Notion styling, and inline .md databases
- Add portable .db.md database views, AST formulas, and WebP asset pipeline
- Polish dashboard grid, tables, and UI accessibility
- Multi-note interactive demo and scroll-aware floating navbar
- Rebuild landing demo as interactive fixed-height sandbox
- Add vault preview and workspace help
- Add local disk markdown vault, BlockNote editor, glassmorphic command palette, and folder management
- Refine closing CTA section with desktop scale, keyword doodles, and rotating pill button
- Add interactive Modus footer, critique polish, and mobile web refinements
- Redesign front-facing hero illustration with brain idea trails and navbar GitHub hover
- Add floating 3-part navbar, Modus branding, mobile polish, and Vercel Next.js config
- Add Notion-inspired hero landing page, motion gliders, and PikaIcons UI

### Bug Fixes

- **lint:** Replace LayoutProps in RootLayout and remove sync setState in QR effect
- **a11y,ui:** Label checklist inputs, harden touch targets, fix name mismatches, add code scroll fade, and polish landing
- **security,perf:** Sanitize DB file/action URLs, close hex IPv6 SSRF gap, cap rate limiter, and code-split vault views
- **security:** Harden preview API, headers, and vulnerable deps
- **landing:** Wrap client-only dynamic components in Suspense for prerendering
- **security:** Allow Vercel Toolbar in CSP, drop browsing-topics, avoid unused font preloads
- Create a new note directly without the new-file dialog
- Hide note title controls from mobile editor toolbar
- Move mobile nav to bottom and improve toolbar sizing
- Simplify and make mobile top navigation clearer
- Messy nav bar and fix the padding
- Harden static landing export and finalize branding updates
- Make landing html export resilient on Vercel
- Create new databases as blank by default
- Restore database property editor back navigation
- Polish navbar touch targets, compact geometry, and focus rings
- Tighten GitHub button padding on small screens
- Show logo icon only on mobile navbar
- Equal navbar pill padding and responsive mobile navbar
- Improve landing and vault workspace UX
- Move well-known routes out of dotfolder for tsc/vp lint and fix jsx-a11y warnings
- **canvas:** Narrow fingerprint primitives to satisfy no-base-to-string

### Performance

- **vault,next:** Avoid frontmatter re-parsing per keystroke and expand optimizePackageImports
- Optimize landing assets for lighthouse
- Optimize landing bundle/animations and add security + Agentic AI discovery

### Refactoring

- **vault:** Adopt date-fns for relative and edited timestamps

### Styling

- Use canonical Tailwind utility classes in landing, chart, and editor

### CI

- **release:** Add automatic SemVer bumping and desktop release workflow
- Add desktop release, changelog, CI, PR title, mobile build, and Dependabot workflows

### Maintenance

- Normalize formatting in landing and workspace files
- Commit staged database updates
- Add shadcn/ui components and migrate toolchain to Vite+

### Polish

- **vault:** Optimize re-renders, a11y, focus, contrast, and keyboard UX
- Refine Notion Library dashboard, mobile nav, accessibility, and vault sync core
- Vertically center FAQ with ellipse glow, zero-shift accordion, and a11y polish
- Refine side-approach plane landing, liquid navbar swap, and mobile doodle animations

### Revert

- Restore landing and workspace to previous version

### Security

- **lib:** Harden path/URL/JSON validation and optimize vault/graph hot paths


