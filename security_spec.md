# Security Specification & Payload-First TDD — Duel TIU Instansi

## 1. Data Invariants (Zero-Trust Auth & Ownership)

1. **Strict Firebase Auth Ownership (`request.auth.uid`)**:
   - Every Firestore read and write requires an authenticated Firebase user (`isSignedIn()`), and all writes additionally require a verified Google email (`isVerified()`).
   - No PII (email, phone, personal address) is stored in Firestore documents; only gameplay nicknames, institution codes, Elo ratings, and match records are persisted.
   - `/players` forbids collection listing (`allow list: if false`). Single-doc `get`, `create`, and `update` are strictly restricted to `isOwner(playerId)` (`request.auth.uid == playerId`).
   - `/players/{playerId}` updates are partitioned into Action 1 (targeted `nickname`/`instansiCode` edit) and Action 2 (monotonic stats progression where `gamesPlayed`, `wins`, `draws`, `losses`, `totalCorrect`, and `totalQuestions` can never decrease).
2. **Owner-Only Paginated Match History**:
   - `/players/{playerId}/history/{matchId}` allows `get`, `list`, and `create` strictly for `isOwner(playerId)`.
   - `list` enforces `resource.data.playerId == request.auth.uid && request.query.limit <= 20` for deterministic cursor pagination.
   - `create` enforces `existsAfter(/databases/$(database)/documents/players/$(playerId))` so a brand-new player can atomically commit their profile and first match history in one transaction.
3. **Matchmaking Ticket Integrity**:
   - Creating a ticket requires `incoming().playerId == request.auth.uid`, `status == 'waiting'`, empty `roomId` and `matchedBy`, and `createdAt == request.time && updatedAt == request.time`.
   - `allow list` enforces `isSignedIn() && resource.data.status == 'waiting' && request.query.limit <= 10`.
   - Claiming a ticket (`waiting -> matched`) verifies `incoming().matchedBy == request.auth.uid`, prevents self-matching (`existing().playerId != request.auth.uid`), and cross-checks `getAfter(/databases/$(database)/documents/duel_rooms/$(incoming().roomId))` to prove the claimer created a valid duel room with both participants.
   - Cancelling or deleting a ticket is strictly restricted to the ticket owner (`existing().playerId == request.auth.uid`).
4. **Duel Room Immutability & Participant Isolation**:
   - `/duel_rooms` forbids collection listing (`allow list: if false`).
   - `get` is restricted to room participants (`hostId == uid || guestId == uid`) or a waiting friend room (`mode == 'friend' && status == 'waiting' && guestId == ''`) so invited friends can resolve a room code.
   - Immutable fields (`roomCode`, `mode`, `isRanked`, `difficulty`, `topic`, `seed`, `questionCount`, `hostId`, `hostName`, `hostInstansi`, `hostElo`, `createdAt`) can never change after creation.
   - Every mutation strictly checks caller identity (`hostId == uid` for host answers/reactions/round advances/cancellation, `guestId == uid` for guest answers/reactions, either participant for forfeit and rematch handshake) and enforces `affectedKeys().hasOnly(...)`.
5. **Global Instansi Leaderboard Anti-Tampering & Bounded Reads**:
   - `/instansi_stats/{instansiCode}` allows `get` for signed-in users and `list` only with `resource.data.elo >= 1000 && request.query.limit <= 15` (supporting Top-5 lobby fetches and 10-row paginated leaderboard pages).
   - `create` and `update` require `isVerified()` and restrict single-match deltas to `elo` within `±25`, `matches` `+0..1`, `wins` `+0..1`, `correctAnswers` `+0..5`, and `totalQuestions` `+0..5`.

## 2. Attack Payloads Blocked (All Return PERMISSION_DENIED)

1. **Unauthenticated Access**: Any read or write without a valid Firebase Auth token.
2. **Cross-User Profile Read/Write**: User A attempting `get`/`update` on `/players/{userB}` or `/players/{userB}/history/*`.
3. **Unbounded Collection Scan**: Listing `/players`, `/duel_rooms`, `/instansi_stats` without `limit <= 15`, or `/matchmaking_queue` without `limit <= 10`.
4. **Shadow Field Injection**: Creating any document with undeclared keys (e.g. `{ ..., isAdmin: true }`).
5. **Self-Match Exploit**: Claiming one's own waiting ticket (`matchedBy == existing().playerId`) or claiming without atomically creating a matching `duel_rooms` document.
6. **Non-Participant Room Tampering**: A third-party user attempting to submit answers, advance rounds, send reactions, or forfeit another pair's `duel_rooms` document.
7. **Opponent Answer Spoofing**: Host writing `guestAnswers` or Guest writing `hostAnswers`.
8. **Guest Slot Hijack**: Joining a room whose `status` is not `'waiting'` or `guestId` is already occupied.
9. **Client Timestamp Spoofing**: Supplying a hardcoded timestamp instead of `serverTimestamp()` (`request.time`).
10. **Leaderboard Elo Inflation**: Updating `instansi_stats/kemenkeu` with `elo: existing.elo + 500` or `matches: existing.matches + 100`.
11. **Monotonic Stats Rollback**: Decrementing `gamesPlayed`, `wins`, or `totalQuestions` on `/players/{uid}`.
12. **Orphan History Injection**: Creating `/players/{uid}/history/{matchId}` with mismatched `playerId` or without an existing/created parent player profile.
