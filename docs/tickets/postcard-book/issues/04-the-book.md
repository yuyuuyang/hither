# 04 The book

Status: built 2026-11-30, then replaced (2026-12-01) by 13: the route is the trip's home
Blocked by: 03
Requirements: R6, R7, R26

## What to build
- Opening a trip shows its book: a closed cover in the trip's colours (placeholder colours until ticket 10), then the **map endpaper**: moments as dots at their real relative positions (scaled from latitude and longitude, drawn in SVG, no map service), the **Route** as a dashed line in time order, and a numbered contents list. A place visited more than once shows a small stack.
- Tapping a place or a contents row opens that moment's page; pages swipe in **Route** order.

## Done when
- [ ] With the demo-like test data (6 moments across 4 places), the endpaper shows 6 numbered entries, a dashed route in time order, and one stack where a place repeats.
- [ ] The endpaper works with the network turned off.
- [ ] Swiping moves through pages in route order; the contents link opens the right page.

## Out of scope
- What a page looks like (ticket 05); show a plain placeholder per moment.
