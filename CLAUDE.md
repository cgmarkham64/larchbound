# LarchBound

An outdoor/hiking trip planning and logging app with a React frontend and Express/MongoDB backend.

## Tech Stack

### Frontend (`/src`)
- **Framework**: React 19 + TypeScript
- **Build**: Vite 8
- **Routing**: TanStack Router (code-based, auth guard via `_authenticated` layout route)
- **Data fetching**: TanStack Query + Axios
- **State**: Zustand (auth persisted to localStorage under key `larchbound-auth`)
- **Forms**: React Hook Form + Zod
- **Styling**: Tailwind CSS v4 — always prefer Tailwind utility classes over inline `style={{}}` props or custom CSS. Use `hover:`, `focus:`, `group`/`group-hover:` pseudo-classes instead of JS event handlers for style changes. Only use inline styles for truly dynamic/computed values (e.g. colors from variables/props) or SVG-specific attributes.
- **Type scale** — use the semantic Tailwind tokens defined in `@theme` in `src/index.css`. Do not use arbitrary `text-[Xpx]` classes for sizes that have a token:

  | Token          | Size | Use for |
  |----------------|------|---------|
  | `text-label`   | 11px | Section labels, metadata, tags, mono dividers |
  | `text-caption` | 12px | Buttons (`.btn-sm`), tooltips, tab labels |
  | `text-fine`    | 13px | Badges, chips, secondary UI |
  | `text-body-sm` | 14px | Form labels, secondary body, list items |
  | `text-body`    | 15px | Primary body text, descriptions |
  | `text-body-lg` | 16px | Prominent body text |
  | `text-sub`     | 18px | Sub-headings |
  | `text-h3`      | 20px | Section headings |
  | `text-h2`      | 22px | Panel / page-section headings |
  | `text-h1`      | 28px | Page titles |
  | `text-hero`    | 34px | Hero / brand text |

  **Selects** get their dropdown arrow from a base rule in `src/index.css`; give every `<select>` `pr-8` (or `GEAR_SELECT_CLS` in gear forms) so its text clears the arrow.

  **Minimum readable size is `text-label` (11px).** Exception: SVG inline `fontSize` in chart/map marker elements may go smaller only when intentionally decorative (e.g. a step number in a tiny map pin).
  Icon sizes: prefer the exported constants `ICON_XS` (10) through `ICON_XL` (22) from `src/components/icons.tsx` over raw pixel values.
- **One component per file** — each file exports one primary component. Extract sub-components, helpers, and types into their own files as soon as a file grows unwieldy (aim to keep files under ~400 lines). Co-locate tightly coupled helpers in a `componentName.helpers.ts` and types in `componentName.types.ts` alongside the component file.

### Backend (`/server`)
- **Runtime**: Node.js + Express 5
- **Database**: MongoDB 8 (local) via Mongoose
- **Language**: TypeScript compiled with tsx (dev) / tsc (prod)
- **API base**: `http://localhost:8000/api`

## Code Quality

These principles apply to all new code and refactors across the entire codebase (frontend and backend).

- **DRY** — if the same logic appears twice, extract it. Named helpers beat copy-paste every time. This applies to route boilerplate (try/catch, ownership checks, ObjectId validation) as much as UI logic.
- **No magic numbers or strings** — every non-obvious literal (numeric constants, repeated color values, conversion factors) must be a named constant at the top of the file or in a shared constants module.
- **Small, focused functions** — aim for under ~30 lines per function. If a function needs a comment to explain what each block does, those blocks should be separate functions.
- **Consistent abstraction levels** — a function should either orchestrate (call other functions) or implement (do low-level work), not both. Don't mix raw trig with high-level path logic in the same function body.
- **Type safety** — no unchecked `as` assertions. Use type guards or Zod schemas at system boundaries (JWT parsing, API responses, user input). Internal code that has already been validated can use type narrowing; it should never need `as never`.
- **Thin route handlers** — Express route handlers wire HTTP to business logic; they don't contain it. Any logic beyond a single DB call belongs in a service (`server/src/services/`) or utility (`server/src/utils/`).
- **Handle errors where they can occur** — every async DB call needs a try/catch. Don't leave handlers unwrapped because they "look simple".
- **Don't over-decompose to satisfy lint metrics** — `complexity`/`max-lines-per-function` warnings are a proxy for readability, not the goal itself. When resolving one, stop once comfortably under the threshold; don't keep splitting until a function hits zero warnings if that means extracting single-call-site one-liners or prop-drilling a simple form across three files. If a single-component refactor is trending past ~8-10 new files, pause and check in with the user before continuing — that's usually a sign the split is chasing the linter rather than tracking real conceptual boundaries.

## Commands

```bash
# Local dev (requires Homebrew MongoDB)
npm run dev      # Start Vite dev server (frontend only)
npm run build    # Type-check + build
npm run lint     # Run ESLint
npm test         # Frontend Vitest suite (cd server && npm test for the API suite — in-memory MongoDB, no .env)
npm run test:e2e # Playwright (Chromium) — starts its own API :8100 (on a fresh in-memory mongod, `server/scripts/e2e-api.ts`) + Vite :5174; no local MongoDB needed. Locally an e2e API still running from an earlier run is reused, data and all — stop it for a clean DB. test:e2e:ui for the UI runner
npm run preview  # Preview production build
npm run icons    # Regenerate favicon, PNG app icons + og-image.png from brandMark.geometry.ts (commit the output)
npm run api:dev  # Start Express API only
npm run dev:all  # Frontend + backend concurrently (localhost:5173 / :8000)
npm run mongodb:start  # Start mongodb-community@8.0 via Homebrew
npm run mongodb:stop   # Stop mongodb-community@8.0 via Homebrew

# Docker (full stack — frontend nginx :3000, API :8000, MongoDB, Keycloak :8080)
docker compose up --build   # Build images and start all services
docker compose up           # Start without rebuilding
docker compose down         # Stop all containers
docker compose down -v      # Stop and wipe volumes (clears DB)
```

## Project Structure

### Frontend
```
src/
  lib/            # api.ts (axios instance), auth.ts (login/register/avatar API calls),
                  #   gpx.ts, exif.ts, journalDays.ts, trips.ts (+ unshareTrip, leaveTrip),
                  #   users.ts (searchUsers by name/email, shareTrip),
                  #   notifications.ts (fetchNotifications, acceptInvite, declineInvite, markAllRead, dismissNotification),
                  #   gearReview.ts (suggestCorrection; admin: fetchSuggestions (with productId, suggestedBy), fetchCatalog (+ owners, addedBy; ADMIN_CATALOG_LIMIT mirrored), needsReview (unverified or a suggestion waiting), checkCatalogProduct (AI check; AiCheck saved on the product), approve/reject, editCatalogProduct — edit and/or set status),
                  #   plans.ts (createPlan, updatePlan, deletePlan — targets /api/trips; PlanRecord retired, uses Trip type),
                  #   planFood.ts (fetchMyFood, saveMyFood — the caller's own Food stage via /api/trips/:id/food; StoredFood Zod schema;
                  #     fetchTripTargets / resetTripTargets for the Preferences "update upcoming trips" offer),
                  #   macroTargets.ts (a trip stores only the macro targets it set; the rest follow the account defaults — effectiveTargets, tripOverrides),
                  #   planDepart.ts (the caller's own Depart record via /api/trips/:id/depart — items (null = defaults), tripContacts,
                  #     hiddenContactIds; saveMyDepart sends only the parts given),
                  #   contacts.ts (the caller's usual emergency contacts via /api/auth/me/contacts; limits mirror server contactInput.ts),
                  #   planGear.ts (the caller's own pack via /api/trips/:id/gear — Pack/PackedItem, packLoadout, fetchGearParty;
                  #     GroupItem + groupItemsFrom, a lenient read of planStages.gear),
                  #   gear.ts (Zod-parsed GearProduct / GearItem; catalog search, AI lookup, create — a 409 returns its duplicates; closet CRUD),
                  #   loadouts.ts (Zod-parsed Loadout — entries { gearItemId, qty, use }, bad ones dropped; CRUD),
                  #   units.ts (+ gear weights: grams in, fmtItemWeight oz/g, fmtTotalWeight lb/kg),
                  #   utils.ts (initials, extractApiError — shared across components),
                  #   dates.ts (localIsoDate — the browser-local yyyy-mm-dd; never toISOString().slice(0, 10) for a calendar day; relativeTime "5m ago"),
                  #   clearCacheOnUserChange.ts (main.tsx — drops the whole query cache when the signed-in user changes or signs out),
                  #   errorReporting.ts (window error/unhandledrejection + React root onCaughtError/onUncaughtError → POST /api/client-errors; deduped, capped per page load)
  routes/         # TanStack Router — __root.tsx, _authenticated.tsx, index.tsx (public landing; signed-in → /trips unless `?home` search param is set),
                  #   trips.tsx, login.tsx, register.tsx,
                  #   map.tsx, photos.tsx, gear.tsx (validateSearch: ?tab=loadouts|catalog — the closet when absent; Catalog's ?status=review|verified|unverified and ?product=<id> open filtered / with that product's dialog),
                  #   plan.tsx (validateSearch for ?id= param)
  pages/          # LandingPage (public `/`), LoginPage, RegisterPage, TripsPage (`/trips`), MapPage, PhotosPage,
                  #   GearPage (`/gear` — Closet and Loadouts tabs, plus Catalog for admins (its count is what needs review); the tab is the ?tab= param; Add gear + item dialogs),
                  #   PlanPage (auto-creates a plan if no ?id= then renders PlanWizard),
                  #   NotFoundPage (router `defaultNotFoundComponent`; "Off trail" card over the forest-trail photo, left of the hiker from md up)
  store/          # auth.ts (Zustand — token, user {id, email, name, avatarUrl, role}, updateUser, clearAuth)
  types/          # index.ts (Trip [+ ownerSub, sharedWith: {sub,name}[], pendingInvites (owner only)], JournalDay [+ wildlife?, companions?],
                  #            AppNotification, Photo, GEAR_CATEGORIES / GearCategory + GEAR_USES (mirror server gearConstants.ts),
                  #            GpxTrack, GpxTrackEntry, Waypoint, WaypointType), auth.ts (User, AuthResponse)
  components/
    icons.tsx     # Shared SVG icon library for the whole app — import from here, never define icons inline.
                  #   Generic: IconCheck, IconPlus, IconX, IconSearch, IconList, IconLayers,
                  #     IconChevronLeft/Right (size param), IconArrowLeft/Right, IconSparkle, IconMap,
                  #     IconPackage, IconDroplets, IconPencil, IconLock, IconGear, IconBell (size param),
                  #     IconDownload, IconFile, IconCircle.
                  #   Waypoint/contextual (amber-colored): IconTent, IconMountain, IconWater, IconSun.
                  #   IconGearCategory({ category }) — one per gear category; a closet item's default art.
    gear/         # The /gear page. ClosetView (sticky ClosetToolbar search/Show/Sort + Cards|Table ViewToggle (remembered in localStorage
                  #     via hooks/useStoredState) + CategoryChips; cards: ClosetCategoryGroup boxes sized to their fixed-height GearCards,
                  #     flowing side by side and wrapping; table: ClosetTable — one table, a tbody per category, ClosetTableRow, SortableHeader
                  #     (column headers sort, replacing the Sort dropdown), closetTable.helpers.ts), closet.helpers.ts (filter/sort/group/totals),
                  #   gearStatus.ts (an item's flagged facts — the card's tag and the table's Status column),
                  #   AddGearDialog + useAddGear (search → pick | AI lookup | enter manually | homemade → save; look-alikes shown
                  #     by DuplicateBanner, then "Mine's different" saves anyway — an exact brand+name match can only be used;
                  #     a product added before a failed closet save is remembered, so the retry only saves the item), CatalogSearchStep, ExistingProductStep,
                  #     NewProductStep, HomemadeStep, StepFooter,
                  #   GearItemDialog + useGearItemActions (edit own fields, retire, delete; the weight box shows a rounded copy, so the
                  #     saved grams are only replaced when the typed text changed; Retire saves the form too; "Suggest a correction" for catalog items), useSaveError (shared),
                  #   ProductEditDialog (a catalog product's shared fields — mode "suggest" (+ note, "Sent for review") or "admin" (Save / Save & verify));
                  #     productEdit.helpers.ts (product ↔ form; productChanges sends only edited fields, sizes keep their ids, blanks never clear),
                  #   catalog/ — the admin Catalog tab, where review happens too: CatalogView (CatalogToolbar search / Status incl. "Needs review" /
                  #     Category, a sortable CatalogTable; rows flag pending suggestions), CatalogProductDialog (a row's dialog — facts, its pending
                  #     SuggestionCards (one row per changed field or size via suggestion.helpers describeChanges, note, Approve / Reject with an
                  #     optional reason), Edit → ProductEditDialog, StatusToggle verify / unverify, AiCheckPanel — "Check with AI", verdict, a tick box per field to
                  #     correct or fill in (aiCheck.helpers changeGroups / pickChanges), Apply, sources), catalogTable.helpers.ts (columns, filter, sort, weight range),
                  #   tableSort.ts (click-to-sort columns shared by the closet and catalog tables; SortableHeader is generic over it), SearchField (toolbar search box),
                  #   MineFields / CatalogEntryFields / SizeFields / HomemadeFields (React Hook Form + useFormContext),
                  #   gearForms.schema.ts (Zod — newProductSchema, productEditSchema, CatalogValues shared by CatalogEntryFields/SizeFields) + gearForms.helpers.ts (form values ↔ API, weights in the user's unit), gear.constants.ts
                  #   loadouts/ — the Loadouts tab's three-pane builder: LoadoutsView (LoadoutList | LoadoutEditor | ClosetPicker),
                  #     LoadoutHeader (name/description edit in place, reset to the saved text after a rejected save; ★ default badge or "Make default"; delete), LoadoutTotals (base/worn/consumable tiles +
                  #     base weight bar in five WEIGHT_GROUPS), LoadoutEntryRow (use select, qty stepper), useLoadoutEdits (every edit
                  #     saves at once), loadout.helpers.ts (join entries with the closet, totals, groups, per-item loadout counts)
    journal/      # DaySelector.tsx, JournalSection.tsx (wildlife + companions panels;
                  #   companions always searches LarchBound users as you type; amber chip = user; auto-shares on save)
    layout/       # IconRail.tsx (nav rail — BrandMark tile header + notification bell + account avatar + sign-out),
                  #   AccountDialog.tsx (edit name, change password, upload/remove avatar; Emergency contacts tab — account/ContactsTab),
                  #   NotificationBell.tsx (badge + popover; accept/decline invites, dismiss, mark all read; admins' gear review notices link to the Catalog — a suggestion opens its product, the running count filters to Needs review),
                  #   AuthLayout.tsx (login/register shell — snow-capped mountain + larch header with hero Wordmark,
                  #     alpine-lake footer; colours via global `--scene-*` tokens; markup mirrored in Keycloak `larchbound.ftl`),
                  #   Scenery.tsx (MountainsSvg + LakeSvg used by AuthLayout and LandingPage — the lake reflects the ranges by id, so render both)
    landing/      # Public landing page sections: LandingHero (wordmark, headline, beta CTA w/ spots left), the Plan → Remember section (a sticky
                  #   PhotoBackdrop behind it), FeatureRow + FeatureScene
                  #   (Plan/Pack/Go/Remember vignettes), LandingAbout (AI + data cards, builder's note), LandingFooter (lake),
                  #   landing.constants.ts (copy, FAQ, CTA styles; BUILDER_NOTE is the builder's own words, `{ em }` segments render amber — never AI-write it). Headline mirrored in scripts/ogImage.ts
    map/          # MapTab.tsx, MapHelpers.tsx, MapEmptyState.tsx, WaypointIcon.tsx, leafletIcons.ts,
                  #   WaypointForm.tsx, WaypointChip.tsx, constants.ts
    plan/         # PlanWizard.tsx (loads plan from API, debounced autosave — sends only changed stages, plus the
                  #     caller's own food to its per-user endpoint — saveState indicator;
                  #     accepts planId: string — PlanPage creates one if absent; keyed by plan id),
                  #   autosaveQueue.ts (React-free save pipeline — one batch in flight at a time, backoff retries) + useAutosave.ts,
                  #   StageRail.tsx (left 280px rail), StageHeader.tsx (shared header + save indicator),
                  #   PlanOverview.tsx (no stage rail; header with trip facts, arrow pipeline of stages with ⓘ description
                  #     tips (StageInfoTip), one focused stage panel with its checklist + "Open stage" button, upcoming-date chips),
                  #   stageChecklists.ts (each stage's checklist derived from saved PlanData — seeds stage done/total and the overview panel),
                  #   Ring.tsx, Pill.tsx, JumpChip.tsx, ProgressBar.tsx, CheckItem.tsx (shared atoms),
                  #   types.ts (PlanMeta, PlanData + per-stage slices, StageBodyProps with plan/onChange),
                  #   constants.ts (STAGES metadata, createStages(), stageState()),
                  #   stages/ RouteStage.tsx ✅, WeatherStage.tsx ✅ (+ WmoConditionIcon.tsx; geocoding, climate normals,
                  #             14-day forecast in one scrolling row (WeatherForecastStrip — opens on the trip's first day; an end card when the trip outlasts it), departure risk, 3-item checklist in weatherChecklist.helpers.ts — shared with stageChecklists),
                  #           PermitsStage.tsx ✅, FoodStage.tsx ✅, GearStage.tsx ✅ (My pack tab — PackSourceCard (no pack yet; once packed, PackSourceLine in the list header + SwitchLoadoutDialog), Canister/ConditionsBanner, PackList +
                  #             ClosetPickerDialog, PackRail (GearChecklistPanel "This stage" on top, as on the Party tab's rail; WaterRow — max water carried, vs the packed water containers' `volumeL`, plus the
                  #             route's longest stretch without water via useLongestDryStretch / waterCarry.helpers.ts); Party tab on shared trips — PartyWeights bars, ImbalanceNote, GroupGearList
                  #             with a carrier per item + AddGroupItemForm; a pack row's group button moves it into group gear ("In group gear",
                  #             no Undo until it's removed there); usePackEdits saves at once, group gear rides the plan autosave;
                  #             the "Gear adjusted for conditions" tick is planStages.gear.gearAdjusted — older trips have it on weather),
                  #           DepartStage.tsx ✅ (rework in progress — the final pre-trip check. Rail: StillOpenCard — Route–Gear's open items
                  #             (StageBodyProps.checklists) by name, no counts (the stage rail has those), tickable first, capped at MAX_SHOWN;
                  #             plain "I did this" flags are ticked from here and saved back to their stage (stageTicks.helpers.ts), the rest
                  #             link to it; PrintoutsCard (the planned PDFs). Main: BeforeYouLeaveCard — two editable lists (defaults until first
                  #             edited): "For the party" (planStages.depart.items, each tick shows who did it — doneBySub, stamped by the
                  #             server) and "For you" (the caller's own PlanDepart via useMyDepart); Depart's ring counts only these two;
                  #             EmergencyContactsCard (useTripContacts — usual contacts minus the ones left off this trip, plus this trip's own;
                  #             tripContactActions.ts; personal, partners never see them) and TripNotesCard (planStages.depart.notes, shared)),
                  #           JournalStage.tsx ✅
                  #   stages/permits/ — CriticalDatesCard.tsx, FreeformDialog.tsx (2-step type→details;
                  #     type-specific fields: URL, confirmation #, trailhead, zone builder per type),
                  #     PartnersCard.tsx (owner's "Add partner" opens the trip ShareDialog; lists Owner/Editor/Viewer + PENDING), PermitAtoms.tsx (PermitTypeIcon, TypeChip, Field),
                  #     PermitCard.tsx (full layouts for all 9 types incl. hut/fishing/vehicle),
                  #     PermitsListView.tsx (scan banner + AI disclaimer consolidated; recreation.gov-only
                  #     Add button; domain badges replacing tier labels; non-bookable links dimmed),
                  #     permitsStage.constants.ts, permitsStage.types.ts, criticalDates.helpers.ts
    trip/         # TripDetail.tsx, TripHero.tsx (owner-gated Share/Delete; "Shared trip" badge for non-owners),
                  #   TripSidebar.tsx (search + filter popover: ownership, miles range, elev range, date range),
                  #   TripModal.tsx, TripRightPanel.tsx, ElevationProfile.tsx, GpxMapSection.tsx,
                  #   ShareDialog.tsx (People with access + Invite someone + utilities; optimistic collaborator list, put back if a remove fails),
                  #   ConfirmDialog.tsx (reusable confirm modal base; `error` prop; no backdrop or Escape close while pending),
                  #   DeleteConfirm.tsx, LeaveConfirm.tsx (use ConfirmDialog + useConfirmAction — failures stay open with the reason)
    ui/           # PhotoBackdrop.tsx (dimmed decorative photo behind a `relative isolate` parent; optional sticky) + backdropPhotos.ts
                  #   (BACKDROP_PHOTOS — one per spot: landing features, trip detail header, Trips empty state, plan overview, locked
                  #   Journal, 404 — and BACKDROP_FADE masks). Photos go only on "moments" (headers, empty states), never behind working UI,
                  #   Modal.tsx (backdrop + dialog; Escape closes the topmost one via useEscapeToClose), HikerOverlay.tsx, MoonLoader.tsx (inline moon/mountain loading animation), sayings.ts,
                  #   Wordmark.tsx (LarchBound brand text — Bitter via `font-brand`, pine→gold "Larch", snow "Bound";
                  #     `variant="hero"` swaps the L for the BrandMark glyph;
                  #     mirrored in the Keycloak theme CSS),
                  #   BrandMark.tsx (the "Larch L" app mark — `tile` = nav-rail header (links to the landing page via `/?home=true`), `glyph` inside the hero
                  #     Wordmark; geometry in brandMark.geometry.ts, shared with `npm run icons`)
  hooks/          # useTrips.ts (+ useUnshareTrip, useLeaveTrip), useJournalDays.ts,
                  #   useNotifications.ts (useNotifications polls 30s, useAcceptInvite, useDeclineInvite, useMarkAllRead, useDismissNotification),
                  #   useDebounce.ts (generic debounce hook used in search inputs),
                  #   useScrollEdges.ts (whether a horizontal scroller has more on either side — the forecast row's arrows),
                  #   useDocumentTitle.ts (tab title, most specific first: "Enchantments · Plan · LarchBound"; call in every page),
                  #   usePlans.ts (usePlan, useCreatePlan, useUpdatePlan, useDeletePlan — all target /api/trips and refresh the [trips] queries),
                  #   useMyFood.ts (useMyFood, useSaveMyFood — per-person Food stage),
                  #   useMyDepart.ts (useMyDepart, useSaveMyDepart — cache first, partial saves one at a time; also loaded by the wizard for Depart's ring),
                  #   useMyContacts.ts (useMyContacts, useSaveMyContacts — query cache only, never the persisted auth store),
                  #   useMyGear.ts (useMyGear — loaded by PlanWizard, so the first plan open copies in the default loadout; useSavePack
                  #     writes the cache first, saves run one at a time, reload after a failure; usePackLoadout; useGearParty),
                  #   useGear.ts (useGearItems + create/update/delete patching the closet cache — or refetching if it never loaded; useCatalogSearch, useCatalogLookup, useCreateCatalogProduct;
                  #     deleting an item refetches loadouts),
                  #   useGearReview.ts (useIsAdmin, useSuggestionQueue, usePendingSuggestions (by product), useNeedsReviewCount (GET /review-count), useAdminCatalog, useCheckCatalogProduct, approve/reject/edit — each refreshes the queue, closet, catalog
                  #     search and notifications; useSuggestCorrection),
                  #   useLoadouts.ts (useLoadouts, useSaveLoadout — writes the edit to the cache synchronously, then saves; saves run one at
                  #     a time in order (one mutation scope, since each sends the whole item list); after a failure the list reloads once
                  #     the queue drains. useLatestLoadout — edits build on the cache, not the last render. Create/delete reload the list)
  assets/photos/  # Web-sized photos, imported (via ui/backdropPhotos.ts) so Vite hashes them: AVIF at ~1200 + 1920 (+2560 for the landing)
                  #   and a 1600 JPEG fallback, metadata stripped, every AVIF with even pixel dimensions — Chromium decodes an odd-height
                  #   AVIF as black, so adjust the width a little if needed. Originals stay out of git
  router.tsx      # TanStack Router instance
```

### E2E (Playwright)
```
playwright.config.ts  # webServer: server/scripts/e2e-api.ts (in-memory mongod 8.0.12 — version in server/test/mongoVersion.ts — on 127.0.0.1:8101
                      #   (MONGO_PORT in e2e/e2e.constants.ts), then src/index), plus Vite;
                      #   own ports (e2e/e2e.constants.ts) so a running dev:all is never reused; blanks out Keycloak/AI/origin env
e2e/
  fixtures.ts     # test.extend — registerUser (unique e2e-<uuid>@test.local per test), testUser, loggedInPage (seeds larchbound-auth once per tab, so sign-out sticks),
                  #   signInAs, apiAs(user) for seeding via the API, pageAs(user) for a second person (own context); every context gets the network stubs
  networkStubs.ts # canned open-meteo / nominatim / overpass / open-elevation / tile responses; any other off-localhost request is
                  #   aborted with a "[e2e] blocked unstubbed request" warning — add a stub when the app calls a new API
  planWizard.ts   # STAGE (?stage= numbers + headings), startPlan, nextStage, openStage, importGpx, addDinner, expectAutosaved(page, edit) (waits for the autosave PUT, then the "Save status" indicator)
  catalog.ts      # makeAdmin(user) — sets role in the e2e DB directly (the app has no endpoint for it; call before the page loads),
                  #   uniqueBrand (the catalog is shared by parallel specs), addProduct, suggestCorrection
  trips.ts        # API seeding: seedTrip (a past `complete` trip, so it opens in TripDetail), inviteToTrip, acceptInviteTo, seedSharedTrip, notificationsFor
  tripsPage.ts    # openTrip, tripCard (exact title match — the card's Edit/Delete are named "Edit <title>"), notificationBell, openNotifications
  dates.ts        # isoDateFromToday (local days, via src/lib/dates.ts)
  fixtures/       # enchantments.gpx + canned JSON, 1×1 tile.png
  *.spec.ts       # auth, trip-plan (Route → Food + reload), plan-roles (viewer read-only, concurrent editor/owner stage edits, group gear carrier handover, sharing a packed tent),
                  #   share (accept / decline / remove / leave), journal, trip-delete, gear-stage (default loadout copied in, left home / added for trip, loadout untouched), gear-closet (homemade, catalog pick + trimmed weight, look-alike warning), gear-loadouts (build, reload, default, delete),
                  #   gear-review (bell → suggestion dialog → approve; running count → Needs review → verify; non-admins get the closet), not-found;
                  #   prefer getByRole/getByLabel — add aria-labels rather than test ids
```

### Backend
```
server/
  src/
    middleware/   # auth.ts (requireAuth — extracts Bearer JWT, populates req.user.sub/email/name;
                  #           verifyToken() uses JWKS/RS256 when KEYCLOAK_JWKS_URI is set, else JWT_SECRET/HS256;
                  #           optionalAuth — same but never rejects), originVerify.ts,
                  #   requestLogger.ts (pino-http: one line per request, X-Request-Id, skips health checks),
                  #   errorHandler.ts (final JSON error handler; 5xx → res.err for the request log line),
                  #   requireAdmin.ts (after requireAuth — 403 unless UserProfile.role is 'admin')
                  #   noStore.ts (Cache-Control: no-store on every /api response — each is one person's data)
    models/       # UserProfile.ts (sub, name, email, avatarUrl, preferences, role 'user'|'admin' set by hand in Atlas — upserted from JWT on every login;
                  #     emergencyContacts — select: false, only /me/contacts reads them), emergencyContactSchema.ts (shared subdocument),
                  #   Trip.ts (+ ownerSub, sharedWith[], status, planStages: Mixed), Loadout.ts (ownerSub, name, description, isDefault — one per owner by partial unique index, items[{ gearItemId, qty, use }]),
                  #   GearProduct.ts (shared catalog — brand, name, category, variants[{label, weightGrams}], sidedness/volumeL,
                  #     status unverified|verified, brandKey + unique searchKey from utils/gearKeys.ts; aiCheck — an admin's last AI check, select: false
                  #     (only the admin catalog list asks for it), trimmed by an edit to the fields it didn't touch (all gone on a
                  #     rename); specsRevision — bumped by field edits, not status, so a check that ran through one isn't saved),
                  #   GearSuggestion.ts (proposed product changes; pending → approved/rejected by an admin),
                  #   GearItem.ts (a user's closet item — productId + variantId, or homemade; overrides, color, notes, defaultUse, retired),
                  #   JournalDay.ts (+ wildlife[], companions[]),
                  #   Notification.ts (toSub, fromSub, fromName, type, read; trip types: tripId, tripTitle, status (set explicitly — no default), role;
                  #     gear_suggestion: suggestionId, productId, subject; gear_unverified: count — one per admin by partial unique index),
                  #   AiUsage.ts (sub, yearMonth, count, tripId? — per-user rows + a GLOBAL_USAGE_SUB sentinel row for the global monthly ceiling,
                  #     + ADMIN_CHECK_USAGE_SUB: the admins' own pool of catalog checks, 100/month, never a user's quota),
                  #   PlanFood.ts (tripId, sub, data — each person's own Food stage; unique per trip+sub)
                  #   PlanDepart.ts (tripId, sub, items[{ id, text, done }] (unset = defaults), tripContacts[], hiddenContactIds[] — each
                  #     person's own Depart list and this trip's contacts; unique per trip+sub)
                  #   PlanGear.ts (tripId, sub, sourceLoadoutId/Name, items[] — each person's own pack; name/category/weight frozen when packed;
                  #     addedForTrip / leftHome flags; unique per trip+sub)
                  #   Migration.ts (_id = migration name, completedAt — marks one-off startup migrations done; services/migrationService.ts `runOnce`)
    routes/       # auth.ts (register + login local-dev only; GET /me, PUT/DELETE /me/avatar, PUT /me/preferences),
                  #   trips.ts (+ GET/PUT /:id/food, GET/PUT /:id/gear, POST /:id/gear/loadout, GET /:id/gear/party, POST /:id/permits/suggest, POST /:id/permits/lookup, POST /:id/permits/zone-product),
                  #   loadouts.ts (the caller's loadouts), gearItems.ts (closet), gearCatalog.ts (/api/gear — catalog search/add/AI lookup, suggestions, admin review),
                  #   journalDays.ts, journalScan.ts,
                  #   users.ts (GET /search?q=), notifications.ts (GET, POST accept/decline, DELETE, PATCH read-all),
                  #   food.ts (trip-targets — no AI: the meal dialog is manual entry only), aiUsage.ts (GET / — per-user quota summary)
    services/     # (selected) gearReviewNoticeService.ts — admin notices: one per suggestion (deleted for every admin once any reviews it),
                  #     one running unverified count per admin (raised unread and re-dated — written via the driver, since Mongoose keeps
                  #     createdAt immutable — when a product is added or sent back to unverified, never for the admin who did it; the count
                  #     is re-read after the raise; quietly recounted on verify, deleted at 0). Best effort — a failed notice is logged, never fails the change
    utils/        # logger.ts (pino — JSON in prod, pino-pretty in dev; toError), lifecycleLogging.ts (process + Mongo events),
                  #   routeHelpers.ts (asyncRoute sets res.err on 500s — use req.log / logger, never console.*; clientErrorFor maps
                  #     Mongoose cast/validation errors → 400 and duplicate keys → 409, so bad input never logs as a 500), clientErrorReport.ts,
                  #   objectId.ts (validObjectId; rejectInvalidId for `router.param('id', …)`),
                  #   rateLimit.ts (createRateLimiter — every limiter skips when RATE_LIMITS_DISABLED=true AND NODE_ENV=test — vitest + Playwright set both; NEVER in SSM/prod),
                  #   isPlainObject.ts (shared non-null, non-array object guard),
                  #   waypoints.ts (WAYPOINT_TYPES enum mirrored from src/types + parseWaypoints validator),
                  #   aiResponse.ts (answerText + extractJsonObject + webSources for Claude web-search answers),
                  #   gearCheck.ts (compareWithCatalog — an AI check's findings vs the product: weight / size weights within 2% or 5 g,
                  #     volume within 5% (min 0.1 L), canister type; a missing link filled in, never replaced; brand/name/category never changed;
                  #     verdict matches (a value the catalog had agrees) / differs / filled (only blanks found) / unconfirmed; low confidence →
                  #     no changes; checkAfterEdit; the check resumes a paused web-search turn up to twice and logs each call's tokens + searches),
                  #   departInput.ts (Depart checklists — parseDepartItems; parseSharedDepart stamps each ticked party item's doneBySub,
                  #     keeping the first person to tick it and ignoring the client's; keeps only items + notes),
                  #   contactInput.ts (emergency contacts — parseContacts / parseContactIds; name, optional relationship, phone, expectsCheckIn),
                  #   gearConstants.ts (GEAR_CATEGORIES — mirror in src/types — uses, limits), gearKeys.ts (catalog matching + near-duplicates),
                  #   gearVariants.ts (reconcileVariants — product size edits keep the ids closet items point at),
                  #   gearProductInput.ts / gearItemInput.ts / loadoutInput.ts / planGearInput.ts (body validators; salvageProductChanges for AI output;
                  #     parseSharedGear validates the planStages.gear group list), packTotals.ts (base/worn/consumable + group gear per carrier),
                  #     foodWeight.ts (a PlanFood's total meal weight in grams)
    app.ts        # createApp() — Express app, no DB connect/listen (tests drive it via supertest); trust proxy 1 (CloudFront);
                  #   /api/auth, /health, /api/health, /api/client-errors public, all other routes behind requireAuth
    index.ts      # dotenv, lifecycle logging, MongoDB connect, startup migrations (legacy food, legacy bare-sub sharedWith → { sub, role }), then listen
  test/           # Vitest (outside rootDir, so not in the build/image): globalSetup.ts (one MongoMemoryServer, mongod 8.0),
                  #   helpers.ts (tokenFor, authed; setupTestDb() — per-file DB, cleared afterEach; pure unit tests skip it),
                  #   fixtures.ts (owner/editor/viewer/stranger USERS, clientsFor(app), seedSharedTrip()), routes/ (supertest route tests),
                  #   anthropic.ts (canned Messages API responses — each AI service test vi.mocks '@anthropic-ai/sdk'; never the real API),
                  #   own tsconfig.json (CI: `npx tsc --noEmit -p test`); env set in vitest.config.mts, server/.env never loaded
  .env            # PORT=8000, MONGODB_URI, ANTHROPIC_API_KEY, JWT_SECRET, CORS_ORIGIN, AI_FEATURES_ENABLED
  .env.example    # committed template — copy to .env and fill in secrets
  Dockerfile      # multi-stage: tsc build → node:22-alpine runtime
```

### Docker
```
Dockerfile          # Frontend: node:22 Vite build → nginx:alpine; VITE_API_URL='' (relative paths)
server/Dockerfile   # Backend: tsc build → node:22-alpine; runs node dist/index.js
nginx.conf          # Serves SPA (try_files fallback) + reverse-proxies /api/* → larchbound-api:8000
docker compose.yml  # Four services on larchbound-net:
                    #   mongodb (mongo:8, named volume mongo-data)
                    #   keycloak (quay.io/keycloak/keycloak:26.0, start-dev, port 8080)
                    #   larchbound-api (env_file: server/.env, overrides MONGODB_URI + CORS_ORIGIN)
                    #   larchbound-frontend (nginx, port 3000)
```

### API Endpoints

**Auth (public)**
| Method     | Path                    | Description                                                                                  |
|------------|-------------------------|----------------------------------------------------------------------------------------------|
| POST       | `/api/auth/register`    | **Local dev only.** Create account — hashes password, stores UserProfile, returns signed 7-day JWT. 403 once the beta cap (`MAX_BETA_USERS`, default 20, excluding `BETA_CAP_EXEMPT_EMAILS`) is reached |
| GET        | `/api/auth/registration-status` | **Local dev only.** Public — `{ open, remaining }` for the beta cap; RegisterPage shows `BetaFullNotice` when closed |
| POST       | `/api/auth/login`       | **Local dev only.** Verify credentials, return JWT + user (including `avatarUrl`)            |
| GET        | `/api/auth/me`          | Return current UserProfile (requires JWT, includes `role`); upserts name/email from token on each call |
| PUT        | `/api/auth/me/avatar`       | Upload avatar as base64 data URL (max 5 MB); stores on UserProfile (requires JWT)        |
| DELETE     | `/api/auth/me/avatar`       | Remove avatar from UserProfile (requires JWT)                                             |
| PUT        | `/api/auth/me/preferences`  | Update user preferences (weatherTolerances, default times, units); lazily migrated on GET /me |
| GET/PUT    | `/api/auth/me/contacts`     | The caller's usual emergency contacts (`{ contacts: [{ id, name, relationship?, phone, expectsCheckIn }] }`, up to 20); PUT replaces the list. Never in `/me`, never shown to anyone else |

**Trips (all require JWT; scoped to ownerSub or sharedWith)**
| Method         | Path             | Description                                                                                                                                                                                                                                                                                                       |
|----------------|------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| GET/POST       | `/api/trips`     | List owned+shared trips / create trip (ownerSub set server-side)                                                                                                                                                                                                                                                  |
| GET/PUT/DELETE | `/api/trips/:id` | Read (owner or shared) / update (owner or `edit`-role collaborator; `read` role gets 403) / delete (owner only). GET and PUT responses populate `sharedWith` as `{ sub, name, role }[]`. GET (list and single) also returns `pendingInvites: { sub, name, role }[]` — unaccepted share invites, owner only. PUT accepts `gpxPlanned` and `gpxTracks`; `waypoints` (POST and PUT) are validated by `parseWaypoints()` (`server/src/utils/waypoints.ts`) — known `WaypointType`s only, lat/lon in range, else 400; non-owners cannot overwrite `sharedWith`. `planStages` in a PUT is a **patch** — each stage key is `$set` to its own path, so collaborators editing different stages don't clobber each other; unknown stage keys are a 400. |
| GET/PUT        | `/api/trips/:id/food` | The caller's **own** Food stage (`{ food }`) — meals, targets, resupply status. Any collaborator incl. viewers; never visible to others. The shared `planStages.food` holds only `bearCanNeed`. Legacy trip-level meals are moved into the owner's PlanFood by `migrateAllLegacyFood()` at API startup (before listening) — runs once, then a `migrations` marker row skips it. Personal keys in a `planStages.food` patch are stripped. The client parses the response with a lenient Zod schema (`src/lib/planFood.ts`) that accepts legacy meal shapes. Deleted with the trip / when the member leaves or is removed. |
| GET/PUT        | `/api/trips/:id/gear` | The caller's **own** pack (`{ gear }`), any collaborator incl. viewers. The first GET copies in their default loadout (not on a `complete` trip; `{ gear: null }` if they have none). PUT `{ items: [{ gearItemId, qty, use, leftHome }] }` — already-packed items keep their frozen copy, new ones are copied from the caller's own closet (400 otherwise) and marked `addedForTrip`; the client never sends names or weights. Saved loadouts are never changed. Deleted with the trip / when the member leaves or is removed. |
| GET/PUT        | `/api/trips/:id/depart` | The caller's **own** Depart record (`{ depart: { items, tripContacts, hiddenContactIds } }`, `null` until first saved; `items: null` until their list is first edited — the client shows the defaults), any collaborator incl. viewers; never visible to others. PUT any of `items` (`[{ id, text, done }]`, up to 50, text up to 120 characters, unique ids), `tripContacts` (contacts for this trip only) and `hiddenContactIds` (usual contacts left off it); parts not sent are kept. The party's list is `planStages.depart.items`, where the server stamps `doneBySub` on each ticked item, beside shared `notes` (up to 4000 characters); any other key in the depart patch, contacts included, is dropped. Deleted with the trip / when the member leaves or is removed. |
| PUT            | `/api/trips/:id/gear/water` | `{ liters }` — the most water the caller carries at once, 0–8 in 0.5 L steps, default 2 (also for packs saved before water was tracked; 404 with no pack). Counted at 1 kg a liter in their carried weight; kept across a loadout switch. |
| POST           | `/api/trips/:id/gear/loadout` | `{ loadoutId }` — replace the caller's pack with a fresh copy of one of their loadouts (404 if not theirs). |
| POST           | `/api/trips/:id/gear/reviewed` | Marks the caller's pack `reviewed` (the Gear stage calls it on open; 404 with no pack). The automatic default-loadout copy starts unreviewed, and Gear's first checklist item only counts a reviewed pack. Any PUT or loadout switch also sets it. |
| GET            | `/api/trips/:id/gear/party` | `{ members: [{ sub, name, role, hasPack, baseGrams, wornGrams, consumableGrams, groupGrams, foodGrams, waterGrams }] }` — everyone's totals, never their items or meals. Group gear is `planStages.gear.groupItems[{ id, name, category, sidedness?, weightGrams, qty, carriedBySub, gearItemId? }]`, beside the party's `gearAdjusted` tick (editors, via the stage patch, and checked the same way on `POST /api/trips`; validated, other keys dropped, a carrier no longer on the trip saved as `null`; leaving or being removed unassigns everything that member carried). |
| POST           | `/api/trips/:id/share` | Send a collaboration invite notification to a user by `sub` (owner only); idempotent; does not add to `sharedWith` directly. |
| DELETE         | `/api/trips/:id/share/:sub` | Remove a collaborator (owner only); also cancels any pending invite notification for that user. |
| POST           | `/api/trips/:id/permits/suggest` | (Permit AI endpoints require edit access.) AI-powered permit resource scan — returns `{ links: PermitLink[] }` (url, title, description, tier) for the trip's route area. |
| POST           | `/api/trips/:id/permits/lookup`  | AI permit lookup by name — returns pre-filled permit fields (type, name, agency, url, criticalDates, confidence, verificationNote). |
| POST           | `/api/trips/:id/permits/zone-product` | AI pick of the correct recgov product for a detected zone-stay permit need. |

**Journal days (all require JWT; read gated by trip access, writes owner-only)**
| Method         | Path                        | Description                                           |
|----------------|-----------------------------|-------------------------------------------------------|
| GET/POST       | `/api/journal-days?tripId=` | List entries for a trip / create entry                |
| PUT/DELETE     | `/api/journal-days/:id`     | Update / delete a journal entry                       |

**Gear catalog (all require JWT; shared by every user)** — weights are grams throughout; the client converts per `unitSystem`.
| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/gear/catalog?q=` | Products whose brand + name contain every word of `q`, verified first (20 max, 60 req/min). |
| POST   | `/api/gear/catalog` | `{ product, allowNearDuplicates?, source? }` — adds an `unverified` product (60/hour) and raises every other admin's running "to verify" notice. 409 `{ duplicates }` for same-brand look-alikes unless `allowNearDuplicates`; an exact brand + name match always 409s, including a simultaneous add that lost the race. `source` is self-reported provenance only. |
| POST   | `/api/gear/catalog/:id/check` | **Admin.** AI check against the maker's site (`claude-sonnet-5-5`, chosen over Opus for cost; web search, server-side refusal fallback; the admins' 100/month pool) → `{ verdict: matches\|differs\|filled\|unconfirmed, confidence, changes, sources }`, also saved as the product's `aiCheck`. 409 if the product's fields were edited during the check (a verify doesn't count). Applied with `PATCH /catalog/:id`, which drops the applied fields from it. |
| POST   | `/api/gear/catalog/lookup` | `{ query }` — AI pre-fill (web search; counts against the AI quota) → `{ product, confidence, duplicates }`. |
| POST   | `/api/gear/catalog/:id/suggestions` | `{ changes, note? }` — propose a correction for admin review (30/hour); notifies every admin but the suggester. |
| GET    | `/api/gear/products` | **Admin.** The whole catalog A→Z by brand, ignoring case (1000 max), each with `owners` (distinct people with it in their closet) and `addedBy` name. |
| GET    | `/api/gear/review-count` | **Admin.** `{ needsReview }` — products unverified or with a pending suggestion; the Catalog tab's count. |
| PATCH  | `/api/gear/catalog/:id` | **Admin.** `{ changes?, status? }` — edit and/or verify a product (verifying recounts the unverified notices; sending a verified one back to `unverified` alerts the other admins). Closet items point at variant ids, so sizes keep their id (sent, or matched by label — `utils/gearVariants.ts`); ids from another product 400, and removing a size someone owns 400s. |
| GET    | `/api/gear/suggestions?status=` | **Admin.** Suggestions (default `pending`), oldest first, each with its `product` and `suggestedBy` name. |
| POST   | `/api/gear/suggestions/:id/approve` · `/reject` | **Admin.** Approve applies the changes for everyone; reject takes an optional `note`. Either deletes the suggestion's notice for every admin (a failed approve keeps it). |

**Closet, loadouts (all require JWT; scoped to the caller)**
| Method         | Path                  | Description                                    |
|----------------|-----------------------|------------------------------------------------|
| GET/POST       | `/api/gear-items`     | The caller's closet / add an item: `productId` + `variantId` (required when the product has sizes), or homemade with `overrides.name` + `overrides.category`. Each item comes back with its `product` and `resolved` (name, brand, category, weightGrams, catalogWeightGrams, modified). |
| GET/PUT/DELETE | `/api/gear-items/:id` | Read / update / delete (404 if not the caller's). PUT replaces `overrides` wholesale; `null` clears color/notes/purchaseDate. |
| GET/POST       | `/api/loadouts`       | The caller's loadouts, oldest first / create one (`{ name, description?, items?, isDefault? }`). Entries are `{ gearItemId, qty 1–99, use }` — each of the caller's own closet items at most once (else 400); the client joins them with `/api/gear-items`. Anyone with a loadout always has exactly one default: their first loadout is it. |
| GET/PUT/DELETE | `/api/loadouts/:id`   | Read / update / delete (404 if not the caller's). PUT `items` replaces the list; `isDefault: true` takes the default from their other loadout (handed back if the save fails); `isDefault: false` on the default is a 400. Deleting the default hands it to the oldest remaining loadout. Deleting a closet item removes it from every loadout. |

**Users (all require JWT)**
| Method | Path                    | Description                                                                                                      |
|--------|-------------------------|------------------------------------------------------------------------------------------------------------------|
| GET    | `/api/users/search?q=`  | Search users by name or email (min 2 chars, case-insensitive, excludes caller, rate-limited 20 req/min). Returns up to 8 `{ sub, name }` results — email intentionally omitted. |

**Notifications (all require JWT)**
| Method | Path                            | Description                                                                                                   |
|--------|---------------------------------|---------------------------------------------------------------------------------------------------------------|
| GET    | `/api/notifications`            | List latest 50 notifications for the current user, newest first                                               |
| POST   | `/api/notifications/:id/accept` | Accept a pending trip invite — adds caller to `sharedWith`, notifies owner, marks notification read            |
| POST   | `/api/notifications/:id/decline`| Decline a pending trip invite — notifies owner, marks notification read                                        |
| DELETE | `/api/notifications/:id`        | Dismiss (delete) a notification                                                                                |
| PATCH  | `/api/notifications/read-all`   | Mark all non-pending notifications as read (called on panel open)                                              |

**Food (all require JWT)**
| Method | Path               | Description                                                                                    |
|--------|--------------------|--------------------------------------------------------------------------------------------------|
| GET    | `/api/food/trip-targets` | `{ trips: [{ tripId, title, startDate, targets }] }` — the caller's upcoming trips (not wrap-up/complete, not ended) whose own Food stage saved `targets`, soonest first. A trip's `targets` hold only what it set itself; anything missing or blank follows `preferences.macroTargets`. |
| POST   | `/api/food/trip-targets/reset` | `{ tripIds, fields }` — clears those targets from the caller's own food on those trips (204), so they follow the account defaults again. Preferences offers it after a macro-default change. |

**AI usage (all require JWT)**
| Method | Path            | Description                                                                                      |
|--------|-----------------|----------------------------------------------------------------------------------------------------|
| GET    | `/api/ai-usage` | Current user's AI quota summary for the month — `{ used, limit, remaining, yearMonth }`. Backs the `AiQuotaBadge` shown near each AI-assisted action. |

**Health & monitoring (public)**
| Method | Path                 | Description |
|--------|----------------------|-------------|
| GET    | `/health`, `/api/health` | `{ ok }` — 503 if MongoDB is disconnected. `/health` for the deploy check on the box, `/api/health` for the Route 53 health check via CloudFront. Not request-logged. |
| POST   | `/api/client-errors` | Browser crash report (`kind`, `message`, `url`, `stack?`, `componentStack?`); 16 KB body cap, 30 per 10 min per IP; tagged `source: "client"`; logged at error if signed in (optional auth attaches `userSub`), warn if anonymous so strangers can't trip the alarm. |

**Other**
| Method | Path                | Description                                                                                                                   |
|--------|---------------------|-------------------------------------------------------------------------------------------------------------------------------|
| POST   | `/api/journal-scan` | AI-powered journal image scan — sends base64 image to Claude, returns structured JSON (title, body, milesCovered, elevationGainFt, tempLowF, tempHighF, weatherNotes) |


### Roadmap

See `TODO.md` for detailed task breakdowns. Feature direction:

- **Trip planning** *(all seven stages built + persistence)* — Seven-stage wizard (`Route → Weather → Permits → Food → Gear → Depart → Journal`) fully built at `/plan` (`src/components/plan/`). Plans are persisted as `planStages` on the Trip model via `/api/trips` and autosaved (debounced 800 ms) on any stage change. `PlanPage` auto-creates a planning Trip on first visit and stores the ID in `?id=` search param. `StageHeader` shows live save state. Shared atoms: `Ring`, `Pill`, `JumpChip`, `ProgressBar`, `CheckItem`. Icons centralized in `src/components/icons.tsx`. Stage specs and known gaps in `TODO.md`. Flow: plan → execution → post-trip journal.
- **PDF export** — Trip report from Share dialog: hero stats, journal entries, GPX map, gear summary, photos. Dark amber/mono aesthetic via `@react-pdf/renderer` or print stylesheet.
- **Photo EXIF** — Parse EXIF client-side on upload (exifr): GPS coords, camera settings, timestamp. Store alongside photo in MongoDB.
- **Gear loadouts** — CRUD gear inventory; weight calculations in Zustand; link loadouts to trips.
- **Trip hero stats** — Add Weight Carried and Max Elevation as manual inputs on trip create; later derive from loadout and GPX.
- **Email invites** — Signed expiring invite tokens for share flow (Sendgrid/Resend); `/accept-invite` route.
- **Real-time collaboration** — Deconflicted/merged edits of trips and journal entries for multiple owners.
- **Global map** (`/map`) — All GPX tracks + planned routes across every trip; click to open trip/plan.
- **Photos** (`/photos`) — Grid of all photos across trips with metadata; full EXIF on click.
- **Gear** (`/gear`) — Gear inventory management; links to loadouts and weight calculations.

### Dev vs Docker

|                    | Local dev                                                                | Docker                                                                    |
|--------------------|--------------------------------------------------------------------------|---------------------------------------------------------------------------|
| Frontend           | http://localhost:5173 (Vite HMR)                                         | http://localhost:3000 (nginx)                                             |
| API                | http://localhost:8000 (absolute URL)                                     | relative paths, proxied by nginx → `larchbound-api:8000`                   |
| Auth               | JWT/HS256 via `JWT_SECRET`; `/login` + `/register` pages work            | Keycloak OIDC/PKCE via `keycloak-js`; login/register redirect to Keycloak |
| Token verification | `verifyToken()` uses `JWT_SECRET` (HS256) when `KEYCLOAK_JWKS_URI` unset | `verifyToken()` fetches JWKS from Keycloak and verifies RS256             |
| MongoDB            | Homebrew `mongodb-community@8.0`                                         | `mongodb` container with named volume `mongo-data`                        |
| Keycloak           | not running                                                              | http://localhost:8080 (admin / admin)                                     |

**Local dev auth** — `KEYCLOAK_JWKS_URI` and `KEYCLOAK_ISSUER` must be absent/commented out in `server/.env` (default in `.env.example`). The frontend detects no Keycloak config and falls back to the `/login` page with `POST /api/auth/login`.

**Docker/Keycloak first-time setup** — after `docker compose up --build`, visit http://localhost:8080, sign in as `admin/admin`, then:
1. Create realm `LarchBound`
2. Create client `larchbound-app` (OpenID Connect, public, PKCE S256 enabled)
3. Set valid redirect URIs to `http://localhost:3000/*` and web origins to `http://localhost:3000`

Subsequent `docker compose up` calls don't need the realm re-created if the `keycloak-data` volume persists.

### Production (AWS)

`https://larchbound.com` is live (closed beta). CI/CD via GitHub Actions (`.github/workflows/`); both deploy workflows run in the `production` GitHub environment, which requires a manual approval click before each run and only accepts `main`.

| Layer    | Service                          | Notes                                                                                                             |
|----------|-----------------------------------|---------------------------------------------------------------------------------------------------------------------|
| Frontend | S3 (private) + CloudFront         | OAC-only bucket access, no public S3 URL; distribution `E3MBP3XVUNPUJX`                                            |
| API      | Lightsail `larchbound-api` ($7/mo, static IP) | `docker-compose.prod.yml` (API container only — no local mongo/keycloak/nginx)                         |
| Database | MongoDB Atlas M0 (`larchbound-cluster`, us-east-1) | free tier, 512MB cap                                                                                  |
| DNS/certs| Route 53 + ACM (us-east-1)        | apex + `www` ALIAS → CloudFront; `api.larchbound.com` A record → Lightsail static IP (CloudFront's origin-domain field rejects a bare IP, needs a hostname) |
| Secrets  | SSM Parameter Store, `/larchbound/prod/*` | `JWT_SECRET`, `MONGODB_URI`, `CORS_ORIGIN`, `ORIGIN_VERIFY_SECRET`, `MAX_BETA_USERS`, `BETA_CAP_EXEMPT_EMAILS` (+ AI keys) — pulled onto the box by `deploy/fetch-env.sh` |

- **Origin security**: Lightsail firewalls can't reference CloudFront's managed prefix list (that's an EC2/VPC Security Group feature). Port 8000 is open to the internet instead, gated by a shared-secret header: CloudFront attaches `X-Origin-Verify: <secret>` to every request it forwards; `requireOriginSecret` (`server/src/middleware/originVerify.ts`, wired in first in `server/src/index.ts`) 403s anything missing/mismatching it. No-ops when `ORIGIN_VERIFY_SECRET` is unset, so local dev and Docker Compose dev are unaffected.
- **SPA routing**: client routes (`/plan`, `/map`, …) are served by the CloudFront Function `larchbound-spa-fallback` (source `deploy/spa-fallback.js`, viewer-request on the default S3 behavior only), which rewrites extensionless paths to `/index.html`. There are deliberately no custom error responses on the distribution — a 403 → `/index.html` fallback used to turn API errors (including WAF blocks) into fake 200s. The WAF core rule set's `SizeRestrictions_BODY` (8 KB body cap) is overridden to Count; Express's 10 MB JSON limit is the real cap.
- **CI** (`ci.yml`): every PR and push to `main` — three jobs: frontend `lint` + `npm test` + `build`; server `tsc --noEmit` (src and `-p test`) + `npm test`; e2e `tsc --noEmit -p e2e` + Playwright (Chromium, on the e2e API's in-memory MongoDB). No secrets.
- **Frontend deploy** (`deploy-frontend.yml`): on push to `main` touching frontend files, or manual dispatch. Builds with `VITE_API_URL=` explicitly empty (axios → relative paths; a bare `npm run build` falls back to the hardcoded `http://localhost:8000` default), syncs `dist/` to S3, invalidates CloudFront. AWS access via GitHub OIDC → IAM role `larchbound-github-deploy` (trust policy `deploy/github-oidc-trust-policy.json`, permissions `deploy/github-deploy-policy.json`) — no stored AWS keys. Note GitHub's OIDC `sub` claim uses immutable IDs (`repo:cgmarkham64@41215361/larchbound@1212053410:environment:production`); the trust policy must match that form exactly. `deploy/deploy-frontend.sh` remains as a manual fallback.
- **API deploy** (`deploy-api.yml`): on push to `main` touching `server/**` or `docker-compose.prod.yml`, or manual dispatch. Type-checks, rsyncs `server/` → `~/larchbound/server/` with `--delete` (excluding `.env`, `node_modules`, `dist`) plus the compose file, runs `docker compose -f docker-compose.prod.yml up --build -d` + `docker image prune -f`, then curls `/health` on the box (origin-verify header read from the box's `.env`). SSH via a dedicated deploy key; `production` environment secrets: `AWS_DEPLOY_ROLE_ARN`, `LIGHTSAIL_HOST`, `LIGHTSAIL_SSH_KEY`, `LIGHTSAIL_KNOWN_HOSTS`. Manual fallback: `rsync -az --delete -e "ssh -i ~/.ssh/LightsailDefaultKey-us-east-1.pem" --exclude .env --exclude node_modules --exclude dist server/ ubuntu@api.larchbound.com:~/larchbound/server/`, copy `docker-compose.prod.yml` to `~/larchbound/`, then on the box `docker compose -f docker-compose.prod.yml up --build -d`.
- **Logging & alerts**: container stdout (pino JSON) → `awslogs` driver → CloudWatch Logs `/larchbound/prod/api` (30-day retention). The Docker daemon authenticates as IAM user `larchbound-api-log-writer` via a systemd drop-in on the box (policy `deploy/cloudwatch-logs-writer-policy.json`). Alarms → SNS `larchbound-alerts` email: `larchbound-api-errors` (server errors: `level >= 50 && source NOT EXISTS`, any 1 in 5 min), `larchbound-client-errors` (`level >= 50 && source = "client"`, 3+ in 15 min; only signed-in client reports log at error, anonymous at warn) and `larchbound-api-down` (Route 53 health check on `/api/health`). Setup, Logs Insights queries and key rotation are in README → Production Logging & Alerts.
- **Secret changes don't trigger a deploy**: after updating SSM, still run `deploy/fetch-env.sh` on the box and recreate the container (see README → Production Secrets & Key Rotation).
- Remaining post-launch work lives under **Active Work** in `TODO.md`: **Beta (do now)** (remaining beta invites, GPX import hardening) and **After the beta** (IAM scoping, supporter/Venmo, prod Keycloak).

### Notes
- **Emergency contacts and trip notes are personal data**: never send them to an AI endpoint, never put them in the persisted auth store / localStorage, and generate any PDF that prints them in the browser.
- Auth middleware is wired in — all API routes except `/api/auth` require a valid Bearer JWT. `req.user.sub` is available in every route handler.
- `CORS_ORIGIN` env var controls Express CORS allowed origin (defaults to `http://localhost:5173` for local dev; docker compose sets it to `http://localhost:3000`)
- In Docker, `VITE_API_URL` is built as empty string so axios uses relative paths; nginx proxies `/api/*` to `larchbound-api:8000` preserving the full path
- Find out if OnX Backcountry offer any integrations for personal app projects to import data and items from them, brainstorm ideas to integrate this app into theirs


