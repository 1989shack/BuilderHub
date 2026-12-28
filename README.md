# BuilderHub

**Build Together. Connect Locally. Make Projects Happen.**

BuilderHub is a platform designed to connect Builders, Clients and Projects in Liberia.

Our purpose is to make it easier for people with building skills, people with projects, and people seeking project opportunities to connect and collaborate.

## Our Three Areas

1. **Builders** — Connect skilled builders with project opportunities and potential clients.
2. **Clients** — Give clients a place to present projects and connect with suitable builders.
3. **Projects** — Discover project opportunities, explore project details and bring people together.

## Get Started

- Join as Builder
- Post a Project
- Browse Projects

## Location

Liberia

## Project Identity

BuilderHub — Build Together. Connect Locally. Make Projects Happen.

## Development and Release Status

BuilderHub development is controlled through approved development phases.

- **V1.0:** Previously authorized published source of record.
- **V1.1:** Driver-approved Render origin repair and deployment, released 2026-12-28.

## V1.1 Production Origin

- **Public origin:** https://builderhub-origin.onrender.com
- **Render service:** `builderhub-origin` (`srv-dcpd7ndckfvc73bdkdg0`)
- **Region:** Frankfurt, Germany
- **Runtime:** Node.js 22, persistent HTTP server
- **Build:** `npm run build` generates `frontend/build`
- **Start:** `npm start`
- **Health:** https://builderhub-origin.onrender.com/health
- **GAIHP public read-only bridge:** `/api/gaihp/health` and `/api/gaihp/services`

BuilderHub remains a separate application. Its public read-only API bridge consumes the GAIHP Origin Core API; authenticated project and support workflows are not yet wired into the BuilderHub interface.

The current project listings and contact details are demonstration content, not verified live opportunities or real project-owner contacts.

The Render service is currently on the Free plan. Treat this as a deployed launch origin, not a high-availability or always-on compute commitment. Upgrade the compute plan before relying on continuous availability or higher production traffic.
