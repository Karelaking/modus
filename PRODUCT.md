# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday thinkers who work across writing, structured organization, and visual sketching — including students managing lecture notes and exam prep, families coordinating shared home plans and checklists, scriptwriters drafting scenes alongside storyboards, and individuals tracking personal goals and reading lists.

## Product Purpose

Notes is a calm, paper-style workspace (and accompanying product website) that brings together plain-text Markdown documents, Notion-style modular blocks, and Excalidraw-style infinite-canvas sketching in one place. Success means users can capture, structure, and visually map ideas in a fast, uncluttered workspace without giving up ownership of their files.

## Positioning

Unlike cloud-locked note apps or separate sketching tools, Notes stores content as portable plain Markdown (`.md`) files with `[[backlinks]]` and frontmatter properties alongside open canvas files—so users keep full ownership and editor portability while still working with structured blocks and linked spatial boards.

## Operating Context

- Runs on the web with both light and dark modes.
- Designed around portable `.md` and open canvas files that remain readable and editable in external tools (such as Obsidian or VS Code) and syncable through user-chosen storage (Git, iCloud, or local drives).
- Spans both the marketing/product landing surface and interactive workspace experiences.

## Capabilities and Constraints

- Existing codebase is a Next.js web application containing the Notes landing page, interactive workflow showcase, audience use-case tabs, and FAQ (`app/page.tsx`).
- No invented testimonials, user metrics, press mentions, pricing, or deployment guarantees.
- Live visual editing and block/canvas workspace interactions beyond the current landing page are open to future build-out.

## Brand Commitments

- Product name: **Notes** (`.md + canvas`).
- Tone: calm, plain-spoken, lightweight, and distraction-free.
- Preserve light and dark mode support.

## Evidence on Hand

- Product landing page, copy, workflow steps, audience tabs, and FAQ in `app/page.tsx` and `components/workflow-showcase.tsx`.
- Vector workspace and step illustrations in `components/notion-visuals.tsx`.
- No customer testimonials, third-party reviews, or usage numbers are on hand; future work must not fabricate them.

## Product Principles

1. **Portability first:** Plain Markdown and open files are the source of truth—never trap user work in a proprietary format.
2. **One surface, three modes of thought:** Writing, structured blocks, and spatial sketching reinforce each other without heavy mode switching.
3. **Calm over clutter:** Keep interfaces lightweight and focused so users stay in flow rather than navigating enterprise menus.
4. **Honesty in proof:** Show real capabilities and product mechanics directly instead of invented social proof or inflated claims.
