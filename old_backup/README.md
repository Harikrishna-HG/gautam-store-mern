# old_backup

The original JavaScript prototype, kept byte-for-byte as it was in the first
commit. It is **reference material only** — nothing here is built, tested,
linted or deployed, and no code in `backend/` or `frontend/` imports from it.

## Why it is here

The rebuild replaced this prototype wholesale, but its visual language is worth
keeping a copy of. The design cues that were carried over, and the ones still
worth deciding on:

| Where | Original treatment |
| --- | --- |
| Brand accent | `#FF7602` orange, hover `#f08427`, `border-4 border-[#FF7602]` on forms and cards |
| Navigation | `bg-yellow-500` bar with white text |
| Footer | `bg-yellow-600` with white text |
| Product CTA | `bg-[#fcbc0e]` amber button |
| Announcement | scrolling `<marquee>` "Elevating Your Online Shopping Experience" |
| Hero | `ecommerce-banner_1281315-2633.jpg` at 900x480 |
| Product images | hot-linked Freepik and `cdn.dummyjson.com` URLs |

Note the accessibility trade-off: white text on `#FF7602` is only 2.68:1
contrast and white on `yellow-500` is about 1.9:1, so both fail WCAG AA. The
current palette uses deeper oranges and dark text on yellow to pass.

## What is deliberately missing

`backend/.env` from that commit is **not** restored. It contained live MongoDB
Atlas credentials that are public in the repository history, and copying it
here would put the secret straight back into the tree. The current
`backend/.env.example` documents the variables instead.

## A note on the images

The prototype hot-linked images from Freepik and dummyjson. Several of those
Freepik URLs carry expiring `exp=` tokens, and hot-linking is fragile in general
— prefer a file in `frontend/public/` for anything the new design keeps.
