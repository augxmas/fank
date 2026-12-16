<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## FANK architecture
- Keep the marketing experience in a single home route with one sticky stage; scroll state in `src/lib/fank-story.ts` controls both chapters so caption and film timing stay aligned.
- Keep the fixed bilingual copy in `src/lib/fank-copy.ts`; no persistent browser storage is needed for the session-only language choice.
- Draw the scroll film on a canvas in `use-scroll-film.ts` from a bundle of still frames (uint32 count, uint32 offsets, WebP data; 24 fps), following the scroll position as a damped spring with neighbouring frames cross-faded, so separate wheel notches join into one fluid motion (never a burst that stops between stills); a `<video>` seeks too slowly to look continuous. Never autoplay it. New footage is re-packed into this bundle format per breakpoint.
- Tune the spring follow rate in `use-scroll-film.ts` to control the film's settling tail, keeping chapter cuts and reduced-motion handling unchanged so longer glide does not alter navigation.
- Store uploaded media as Lovable asset pointers; generate local PNG, ICO and Apple touch icons from the supplied F CI so browser icons match the site branding.

- Use `slidePosition` from `fank-story.ts` for both story dots and next-slide controls so navigation stays aligned with the shared chapter calculations.

- Render the promises and fans slides through the shared `StoryList` in `src/routes/index.tsx` with the `.list-*`/`.story-list*` styles, so both share one design; the block is vertically centered in the stage like every other slide.
- Shorten the story height only below the mobile breakpoint; keep the shared scroll-progress calculation so film, captions and navigation stay synchronized.
- A slide taller than the stage is scaled down to fit (the `scale` set in `src/routes/index.tsx`), never given its own scrollbar: an inner scroll area swallows the wheel at the end of the page and pushes the slide's top out of view.
