# Threadboard

Threadboard is a calm place to keep your notes, plans, and ideas in one spot.

You can:

- **Write notes** like a normal document
- **Organize them** with simple blocks (like checklists, headings, and tables)
- **Draw and map ideas** on a big canvas
- **Connect notes together** so you can find related thoughts quickly

The best part: your notes are saved as plain `.md` files on your computer. That means you still own your files and can open them in other apps later.

## Who this is for

Threadboard is for everyday people, not just tech experts.

It works well for:

- **Students** keeping class notes and study plans
- **Families** making shared lists and home plans
- **Writers** planning stories, scenes, and ideas
- **Anyone** who wants a simple place to think and stay organized

## What you can do in Threadboard

### 1. Start on the home page

The home page explains what Threadboard is and shows how it works.

### 2. Open your notes folder (`/dashboard`)

You can choose a folder on your computer and use it as your Threadboard space (your ?vault?).

Inside your vault you can:

- Create and edit notes
- Keep everything in one place
- Open notes you worked on recently

### 3. Use the canvas (`/dashboard/canvas`)

The canvas is a big open space where you can sketch ideas, make simple diagrams, or plan things visually.

### 4. See connections (`/dashboard/map`)

The map shows how your notes and canvases are connected.

## Why people like it

- **Easy to understand** ? simple layout, no clutter
- **Your files stay yours** ? notes are saved as normal Markdown (`.md`) files
- **Works in light and dark mode**
- **Good for both writing and visual thinking**

## How to use it (simple steps)

### Option A: Use it on your computer (for local development)

1. Install **Node.js** (version 20 or newer is recommended).
2. Install **pnpm** (a tool that helps install project pieces).
3. Open this project folder in a terminal.
4. Run:

```bash
pnpm install
pnpm dev
```

5. Open your browser and go to: [http://localhost:3000](http://localhost:3000)

That?s it. The app should open.

## Helpful commands

```bash
pnpm dev      # Start the app on your computer
pnpm build    # Prepare the app for publishing
pnpm start    # Run the prepared app
pnpm lint     # Check code for common issues
```

## Good to know

- Threadboard is **local-first**, which means your notes are meant to stay in your own folder.
- For the folder-picker feature, use a modern browser like **Chrome** or **Edge** for the smoothest experience.
- Your notes stay readable as plain text files, even outside Threadboard.

## Project folders (for curious people)

- `app/` ? the pages of the website/app
- `components/` ? reusable parts of the screen
- `lib/` ? behind-the-scenes helper code
- `public/` ? images and static files

## Want to learn the product goals?

Read [`PRODUCT.md`](./PRODUCT.md) for the product vision and design principles.

## License

No license file is included in this repository right now.
