# leymo.codes

**Live site:** https://leymo.codes

The home page asks one question: professional or hobbies?

## Professional (`/professional`)
Working demos for businesses, in Arabic and English. They are samples, not client work.
- `professional/shops/`: a street of nine shops, each opening a one-page site or app. Direct links work too, such as `professional/shops/#restaurant`
- `professional/shops/desk.js` and `desk.css`: the staff screen shared by the eight demos that take orders or bookings. New ones arrive with a sound; staff can accept, add, edit, take payment and print a receipt. Link straight to it with `/staff`, such as `professional/shops/#barber/staff`. Data stays in the visitor's browser and resets each day
- `professional/cleaner/`: cleans CSV files in the browser and records every change
- `professional/shots/`: preview pictures used on the list

- `professional/plans.html`: the two plans and prices. Prices are at the top of its script and must match the client agreement

To add an example, add a row to the `W` list in `professional/index.html` and two pictures (`name-en.webp`, `name-ar.webp`) in `shots/`.

## LeAYN client portal (`/leayn`)
Shop owners sign in to see bills, pay and ask for support. `?preview=client` and `?preview=admin` run on made-up data.
- `config.js`: database address and public key. Empty means preview only
- `backend/schema.sql`: tables and access rules. `backend/invite.ts`: makes one-time sign-in links
- `lib/supabase.js`: supabase-js, kept here so no script loads from another site

## Hobbies (`/hobbies`)
Every cartridge opens a page in `projects/` that explains it, with pictures, in the project's own style:
`pokerpglink`, `thorcraft`, `riftbound-scanner`, `living-dex`, `conchilla`, `mc-override-studio` (e=mc^e) and `lol-draft-tool` (Roll for the Enemy).

- `projects/project.css` and `project.js`: shared layout, picture viewer and next-cartridge link
- `assets/`: the pictures for each page
- `tools/`: the two browser tools
- `livingdex/`: progress page, updated by uploading `livingdex/progress.json`

To add a project, copy a page in `projects/`, add it to `ORDER` in `project.js`, and add a row to the `P` list in `hobbies/index.html`.

Plain HTML, CSS and JavaScript, with no framework and no build step.
