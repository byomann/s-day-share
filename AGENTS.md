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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Journal app
- Access is per child: `child_members` maps a lowercased e-mail to a child with role `equipe` or `parent`; RLS (via `my_child_ids()` / `my_team_child_ids()`) is the only enforcement, UI role checks are cosmetic. Why: parents must never reach another child's notes.
- Journal reads and writes go through the browser Supabase client under RLS (query options in `src/lib/journal-data.ts`), not server functions. Why: the session lives in the browser and RLS already scopes every row.
- Note kinds, their form fields (tick boxes included) and the day summary live in `src/lib/journal.ts` as pure data/functions, tested in `src/test/journal.test.ts`. Why: adding an option or a kind is one edit, and screens stay generic.
- A note is stored as `heure` / `valeur` / `detail` text; ticked boxes are joined into `valeur` as "Option (quantité), …". Why: same shape as the original app, and the summary parses it.
- Schema changes must be additive (drops are rejected); `profiles` and `entries.author_name` are deprecated and unused.
- Installable through `public/manifest.webmanifest` only; no service worker. Why: a worker breaks previews and offline was not requested.
