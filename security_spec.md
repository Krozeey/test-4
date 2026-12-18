# Security Specification — Realm of Pixelmancers

## 1. Domain & Collections
- `/users/{userId}` (`UserProfile`): Private player account document holding `uid`, `email`, `bestFame`, `lastUsername`, `gold`, `vaultSlotsUnlocked` (locked at 6 starter slots), `vaultItems` (size 10), `housingTier` (locked at 1), `housingChest` (size 4), `createdAt`, `updatedAt`.
- `/users/{userId}/characters/{characterId}` (`CharacterRecord`): Player's active saved characters (up to 6 slots). Permadeath deletes the character document.
- `/auctions/{auctionId}` (`AuctionListing`): Shared Auction House listings with strict state transitions (`active` -> `sold` / `cancelled` / `expired`), immutable listing metadata, and action-gated updates.
- `/auctionRefunds/{refundId}` (`AuctionRefund`): Atomic outbid refund vouchers validated via `get()` and `getAfter()` against the target `/auctions/{auctionId}` document.
- `/rooms/{roomId}` (`RoomPresence`): Single shared WebRTC PeerJS presence document (`rooms/nexus`) containing `{ players: [{ peerId, uid, username, zone, updatedAt }], updatedAt }`.

## 2. Core Invariants
1. **Strict Ownership / PII Isolation**: Only `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their `/users/{userId}` profile or `/users/{userId}/characters/{characterId}`. No `allow list` on `/users` to prevent user enumeration/PII scraping.
2. **Paywall / Upgrade Gate Enforcement**: `vaultSlotsUnlocked` must initialize at `6` and cannot be raised by client writes (`== existing().vaultSlotsUnlocked`). `housingTier` must initialize at `1` and cannot be raised by client writes (`== existing().housingTier`).
3. **Scoped List on Auctions & Refunds**:
   - `allow list` on `/auctions` strictly requires `resource.data.status == 'active' || resource.data.sellerId == request.auth.uid || resource.data.highestBidderId == request.auth.uid`.
   - `allow list` on `/auctionRefunds` strictly requires `resource.data.recipientId == request.auth.uid`.
4. **Atomic Escrow & Anti-Self-Deal**:
   - Sellers cannot bid on or buy out their own auctions (`existing().sellerId != request.auth.uid`).
   - Creating an `/auctionRefunds` document strictly requires `get()` on the prior auction state (`highestBidderId == recipientId && currentBid == amount`) and `getAfter()` on the post-transaction auction state (`highestBidderId == request.auth.uid && currentBid > priorBid`).
5. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `sellerId`, `createdAt`, and `expiresAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
6. **PeerJS Signaling Room Scoping**: Authenticated players may `get`, `create`, and `update` only `/rooms/nexus` (`allow list, delete: if false`) with strict schema/size bounds (`players.size() <= 60`) and `updatedAt == request.time`.
7. **Default Deny**: Root `match /{document=**}` explicitly denies all unmatched paths.
