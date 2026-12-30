name: nextjs-frontend description: Build and maintain the independent DocuMind AI Next.js application using App Router, Server Components, strict TypeScript and feature-based architecture.
Next.js Frontend Engineering
Standards
Use Next.js 16.5.3.
Use App Router exclusively.
Use TypeScript strict mode.
Prefer React Server Components.
Use Client Components only for interactive functionality.
Use Tailwind CSS and shadcn/ui.
Use Lucide React icons.
Use TanStack Query for interactive server state.
Structure

Keep responsibilities separated:

app/: routes and layouts.
components/: shared UI and layout components.
features/: business features.
lib/: infrastructure and shared services.
hooks/: reusable client hooks.
types/: shared application types.
tests/: automated tests.
Component Rules
Keep components focused.
Avoid unnecessary client-side state.
Avoid duplicating server data.
Use semantic HTML.
Support responsive layouts.
Support keyboard accessibility.
Implement loading, empty and error states.
Performance
Avoid unnecessary JavaScript.
Avoid unnecessary dependencies.
Use dynamic imports where justified.
Optimize images and fonts.
Avoid unnecessary client-side fetching.
Completion

Verify TypeScript, ESLint, tests and production build where applicable.