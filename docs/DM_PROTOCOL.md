# Farlanders DM protocol v1

P3 is a **manual bridge** to a text-model chat. It makes no external API calls and does not require a key. Use any text chat that can return JSON. Free chat quotas and model availability are controlled by the service; no unlimited free inference is promised.

## Turn lifecycle

1. Select an actor (optional for narrative), enter the player's intent and create a request. Save a pending UUID plus the expected committed campaign revision. One pending turn per campaign.
2. Generate/copy the public context. Inspect it before sending. The prompt explicitly specifies allowed JSON response keys, one action, and the exact request binding.
3. Paste response and validate. Exact keys, schema, campaign ID, request ID, revision, action types, actor, IDs, DC, modifer support and module conditions are checked. A single fenced JSON block is accepted; surrounding prose is not.
4. Inspect the proposed narration, action and explicit facts. Confirm only if appropriate; the application cannot decide whether arbitrary natural-language claims are true. For a check, inspect DC and advantage/disadvantage. No roll in preview.
5. Confirm. Revalidate against the current revision, compute one local roll if needed, append an auditable turn, record explicit facts and update a permitted module choice. Save via existing IndexedDB optimistic transaction. No partial updates if a validation fails. A conflict requires reload/regeneration. A failed database write is not a committed roll.
6. The next request includes recent committed turns and their dice, recent journal, public facts and unknowns. A fresh chat can continue without relying on the previous chat's memory.

## Reply envelope

```json
{
  "protocol": "farlanders-dm/1",
  "campaignId": "copy exactly from request",
  "requestId": "copy exactly from request",
  "revision": 12,
  "narration": "Example only. Describe the situation.",
  "action": {"type":"narrate"},
  "facts": []
}
```

IDs above are placeholders; use exactly the runtime request values. Top-level keys are exact. Narration 1–4000 characters; facts max 10 non-empty strings, 500 characters each. No extra fields or arbitrary code.

### Allowed action objects

- `{"type":"narrate"}`: no rules or scene mutation; confirmation logs narration and separately listed public fact proposals.
- `{"type":"choose","choiceId":"accept"}`: current bound module only, valid offered ID and condition/effect transition. The deterministic module result is logged separately. AI cannot set flags/quests directly.
- `{"type":"check","actorId":"copy exact actor ID","kind":"skill","key":"athletics","dc":15,"mode":"advantage"}`: kind ability, skill or save. Keys must be present in actor.checkModifiers; DC integer 5–30, mode normal/advantage/disadvantage. For check actions facts must be empty and narrative is pre-roll only.

WASM obtains ability, saving throw and skill totals directly from the existing Borealis snapshot. TS fallback can evaluate only unproficient basic ability modifiers (no skill or saving throws). A uniform local d20 uses crypto.getRandomValues rejection sampling. Normal uses one d20, advantage the higher of two, disadvantage the lower. Total = selected die + modifier; success iff total ≥ DC. Natural 1/20 do not automatically fail/succeed in this limited ability/skill/save prototype. This is not complete combat/condition/rules adjudication; user chooses DC and roll mode via approving or editing the JSON proposal. No automatic HP, coin, spell-slot, inventory, damage, XP or other arbitrary mutation.

## Context and privacy

Context intentionally excludes full underlying legacy JSON, unvisited module scenes, hidden flags, arbitrary world storage and all private fact records. It includes current scene description, visible NPCs, active/finished quests, available choice **IDs and labels**, current actor and modifier table, party names/levels/HP, all user-curated public facts and unknowns, last 12 journal entries (each truncated to 2000 characters), and last 8 completed DM turns. Older details may need a manually curated public fact. Recent journal and narrative are treated as public; do not write secrets there. Current module scene/NPC descriptions should be written as player-visible content. It is not an automated spoiler detector or semantic fact checker. The user sees the exact generated prompt before copying.

A private fact is local-only **in generated prompts**, not encrypted. Complete JSON backups include it. Do not send full backups to AI/public recipients. Importing a complete campaign creates new ID and clears any pending request (completed turns and facts preserved); generate a fresh request. Existing edits invalidate stale pending revision. Reloading an unchanged campaign preserves pending request and generated context. P3 adds optional dm to campaign schema 3, so older files migrate without restructuring. Do not use P1/P2 to edit P3 campaigns.

## Storage bounds

max 200 facts, 1000 turns, one pending; reply text 30000 chars, intent 2000. Public facts and unresolved questions are not automatically summarized or truncated. Very large contexts may exceed a service's free model limits; review and curate them. No cryptographic signatures/anti-cheat, no multi-user server. The response is not an authentication boundary; it is a local, strict capability whitelist and user-confirmed transaction.
