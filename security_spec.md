# Security Specification & Payload-First TDD — Duel TIU Instansi

## 1. Data Invariants

1. **Zero-PII Guest Model**: No email, phone, or personal address fields are permitted in `players`, `matchmaking_queue`, `duel_rooms`, or `instansi_stats`. `players` forbids collection listing (`allow list: if false`) so guest IDs cannot be scraped.
2. **Matchmaking Ticket Integrity**:
   - Tickets must start in `status == 'waiting'` with empty `roomId` and `matchedBy`, valid `createdAt == request.time`, and valid `updatedAt == request.time`.
   - Once `status` reaches `'matched'` or `'cancelled'`, it is terminally locked against further updates.
   - `allow list` enforces `resource.data.status == 'waiting'` so matched/cancelled tickets cannot be queried.
   - A player cannot self-match their own ticket (`incoming().matchedBy != existing().playerId`).
3. **Duel Room Immutability & Action Partitioning**:
   - Immutable fields (`roomCode`, `mode`, `isRanked`, `difficulty`, `topic`, `seed`, `questionCount`, `hostId`, `hostName`, `hostInstansi`, `hostElo`, `createdAt`) can never be changed after creation.
   - Every update must pass `isValidDuelRoom(incoming())` AND belong to a strictly partitioned action with `affectedKeys().hasOnly(...)`.
   - Terminal states: `'cancelled'` forbids all updates; `'finished'` and `'forfeited'` only permit rematch handshake fields (`hostRematch`, `guestRematch`, `rematchRoomId`, `updatedAt`).
4. **Global Instansi Leaderboard Anti-Tampering**:
   - `instansi_stats/{instansiCode}` restricts single-match deltas to `elo` within `±25`, `matches` `+0..1`, `wins` `+0..1`, `correctAnswers` `+0..5`, and `totalQuestions` `+0..5`, preventing mass score inflation or resets.
5. **History Subcollection Master Gate**:
   - Creating a document in `players/{playerId}/history/{matchId}` requires `exists(/databases/$(database)/documents/players/$(playerId))` and `incoming().playerId == playerId`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Shadow Field Injection on Queue Ticket**: Creating a `matchmaking_queue` doc with an extra ghost key `{ ..., isAdmin: true }`.
2. **Self-Match Exploit**: Updating a waiting ticket to `status: 'matched'` with `matchedBy == existing().playerId`.
3. **Ticket Status Reversal**: Updating a `'matched'` or `'cancelled'` ticket back to `'waiting'`.
4. **ID Poisoning**: Writing a `duel_rooms` document with a 200-char or special-char `roomId` (`../evil$id`).
5. **Seed Tampering Mid-Match**: Updating `seed` or `difficulty` on an active `duel_rooms` document.
6. **Value Poisoning on Whitelisted Key**: Updating `hostAnswers` with a string or oversized map (`size() > 5`) instead of a valid answer map.
7. **Post-Finish Score Manipulation**: Updating `hostAnswers` or `status` on a `duel_rooms` doc whose `status` is already `'finished'`.
8. **Guest Slot Hijack**: Trying to join a `duel_rooms` doc where `status` is already `'playing'` or `guestId` is non-empty.
9. **Client Timestamp Spoofing**: Creating or updating any document with a hardcoded client `updatedAt` instead of `serverTimestamp()` (`request.time`).
10. **Leaderboard Elo Inflation**: Updating `instansi_stats/kemenkeu` with `elo: existing.elo + 500` or `matches: existing.matches + 100`.
11. **Player Profile Scraping**: Attempting a collection `list` query on `/players`.
12. **Orphan History Injection**: Creating `/players/nonexistent_user/history/m1` without an existing parent player profile, or with mismatched `playerId`.
