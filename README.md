<p align="center">
  <img src="./public/logo-256.webp" alt="Threadboard logo" width="128" height="128" />
</p>

<h1 align="center">Threadboard</h1>

<p align="center">
  A calm, local-first workspace for plain Markdown notes, modular blocks, and an infinite canvas.
</p>

<p align="center">
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16.5-black?style=for-the-badge&logo=next.js" alt="Next.js" /></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" /></a>
  <a href="https://www.blocknotejs.org/"><img src="https://img.shields.io/badge/BlockNote-Editor-111111?style=for-the-badge" alt="BlockNote" /></a>
  <a href="https://excalidraw.com/"><img src="https://img.shields.io/badge/Excalidraw-Canvas-6965DB?style=for-the-badge&logo=excalidraw&logoColor=white" alt="Excalidraw" /></a>
  <a href="https://pnpm.io"><img src="https://img.shields.io/badge/pnpm-Workspace-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm" /></a>
</p>

---

Threadboard brings three modes of thinking into one calm surface: writing, structured blocks, and spatial sketching.

1. **Write in plain Markdown:** Create notes as real `.md` files with familiar Markdown, `[[WikiLinks]]`, and frontmatter properties.
2. **Shape ideas with blocks:** Turn notes into checklists, tables, databases, and modular page layouts without losing portability.
3. **Map ideas on a canvas:** Sketch diagrams, plans, and visual boards in open `.excalidraw.md` canvas files, then connect them back to notes.

Your files stay yours. Threadboard is local-first, so your vault lives in a folder you choose and remains readable outside the app.

---

## How It Works

```mermaid
flowchart LR
    subgraph Vault["Your Local Vault (Source of Truth)"]
        MD["Markdown Notes (.md)"]
        CanvasFiles["Canvas Files (.excalidraw.md)"]
        DBFiles["Database Files (.db.md)"]
        Assets["Local Assets"]
    end

    subgraph App["Threadboard (Next.js Web App)"]
        Picker["Folder Picker / Vault Access"] --> Workspace["Workspace Dashboard"]
        Workspace --> Editor["BlockNote Markdown Editor"]
        Workspace --> Canvas["Excalidraw Infinite Canvas"]
        Workspace --> Graph["Vault Map / Knowledge Graph"]
        Editor <--> MD
        Canvas <--> CanvasFiles
        Editor <--> DBFiles
        Editor <--> Assets
        Graph --> MD
        Graph --> CanvasFiles
    end

    User["You"] --> Picker
```

---

## Core Capabilities

- **Plain Markdown, real files:** Notes are stored as portable `.md` files with `[[backlinks]]` and frontmatter-friendly properties.
- **Block-based editing:** Write naturally with a Notion-style block editor powered by BlockNote while keeping Markdown as the source of truth.
- **Infinite canvas:** Sketch and organize ideas visually with Excalidraw, stored as open `.excalidraw.md` files.
- **Structured databases:** Create lightweight `.db.md` database notes for tables, trackers, and organized lists.
- **Vault knowledge graph:** See how notes and canvases connect through the vault map view.
- **Local-first ownership:** Choose a local folder as your vault and keep full control over your files.
- **Light and dark mode:** A calm interface designed to stay readable in both themes.

---

## Interface Preview

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Students: linked study notes</strong><br />
      <img src="./public/screenshots/use-case-students-light.webp" alt="Threadboard study notes workspace" style="border-radius: 8px; border: 1px solid #e5e7eb;" />
    </td>
    <td width="50%" align="center">
      <strong>Families: shared planning hub</strong><br />
      <img src="./public/screenshots/use-case-families-light.webp" alt="Threadboard family planning workspace" style="border-radius: 8px; border: 1px solid #e5e7eb;" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Scriptwriters: scenes and beats</strong><br />
      <img src="./public/screenshots/use-case-scriptwriters-light.webp" alt="Threadboard scriptwriting workspace" style="border-radius: 8px; border: 1px solid #e5e7eb;" />
    </td>
    <td width="50%" align="center">
      <strong>Personal tracking: goals and lists</strong><br />
      <img src="./public/screenshots/use-case-trackers-light.webp" alt="Threadboard personal tracking workspace" style="border-radius: 8px; border: 1px solid #e5e7eb;" />
    </td>
  </tr>
</table>

---

## Product Surfaces

| Route      | Purpose                                    |
| :--------- | :----------------------------------------- |
| `/`        | Product landing page and feature overview  |
| `/home`    | Vault workspace for notes and files        |
| `/library` | Library view for recent and favorite files |
| `/canvas`  | Infinite canvas workspace                  |
| `/map`     | Graph view of connections across the vault |

---

## Tech Stack

| Layer            | Technology                                | Details                                                   |
| :--------------- | :---------------------------------------- | :-------------------------------------------------------- |
| Framework        | Next.js 16 (App Router)                   | Web app, routing, and production build                    |
| UI               | React 19 + TypeScript                     | Component-driven interface with typed code                |
| Styling          | Tailwind CSS v4 + shadcn/Base UI          | Calm, composable UI system with light/dark themes         |
| Editor           | BlockNote                                 | Block-based Markdown editing experience                   |
| Canvas           | Excalidraw                                | Infinite canvas for visual thinking and diagrams          |
| Data & Utilities | TanStack Table/Virtual, dnd-kit, date-fns | Tables, drag interactions, and productivity UI primitives |
| Visualization    | react-force-graph                         | Vault relationship/map visualization                      |
| Package Manager  | pnpm                                      | Install, dev, and build workflows                         |

---

## Quick Start

### Prerequisites

- Node.js 20 or later
- pnpm 10 or later
- A modern browser (Chrome or Edge recommended for the local folder picker)

### Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/Karelaking/modus.git
   cd modus
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Start the development server:

   ```bash
   pnpm dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

```bash
pnpm dev      # Start the local development server
pnpm build    # Create a production build
pnpm start    # Run the production server
pnpm lint     # Run lint checks
```

---

## Project Structure

```text
app/          # Routes and app surfaces (landing, dashboard, canvas, map)
components/   # Reusable UI and workspace components
lib/          # Vault, file, and workspace helper logic
public/       # Static assets, logos, and screenshots
```

---

## Good to Know

- Threadboard is **local-first**: your notes are meant to live in your own folder.
- The folder-picker experience works best in **Chrome** or **Edge**.
- Your content remains readable as plain files outside Threadboard (`.md`, `.excalidraw.md`, `.db.md`).

## License

No license file is currently included in this repository.
