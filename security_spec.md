# Security Specification & Payload-First TDD — Duel TIU Instansi

## 1. Data Invariants (Zero-PII Guest Online Arena + Local-Only Personal Profiles)

1. **Zero-PII & Closed Cloud Profile Surface**:
   - Personal player stats, streaks, achievements, and match history are stored strictly on-device (`localStorage`), with zero PII ever written to Firestore.
   - `/players/{playerId}` and `/players/{playerId}/history/{matchId}` are closed (`allow read, write: if false`).
2. **Matchmaking Queue (`matchmaking_queue/{ticketId}`)**:
   - `list` is strictly bounded to `resource.data.status == 'waiting' && request.query.limit <= 10`.
   - `create` enforces strict schema (`hasOnly`), `status == 'waiting'`, empty `roomId`/`matchedBy`, and `createdAt == request.time && updatedAt == request.time`.
   - Claiming a ticket (`waiting -> matched`) blocks self-matching (`incoming().matchedBy != existing().playerId`) and atomically verifies `existsAfter` + `getAfter` on `duel_rooms/{roomId}` (`hostId == existing().playerId && guestId == incoming().matchedBy`).
3. **Live Duel Rooms (`duel_rooms/{roomId}`) — Direct Addressing, No Listing**:
   - `allow list: if false` prevents room scraping; players access rooms strictly via direct room ID or invite code (`room_TIUXXXX`).
   - Immutable fields (`roomCode`, `mode`, `isRanked`, `difficulty`, `topic`, `seed`, `questionCount`, `hostId`, `hostName`, `hostInstansi`, `hostElo`, `createdAt`) can never change after creation.
   - Every update matches a strictly partitioned action (`join`, `cancel`, `advance`, `hostAnswers`, `guestAnswers`, `hostReaction`, `guestReaction`, `forfeit`, `rematch`) with `affectedKeys().hasOnly(...)` and `serverTimestamp()`.
4. **Global Instansi Leaderboard (`instansi_stats/{instansiCode}`)**:
   - `list` is bounded to `resource.data.elo >= 1000 && request.query.limit <= 15` (supporting Top-5 Lobby fetches and 10-row paginated leaderboard pages).
   - `create`/`update` restrict single-match deltas to `elo` within `±25`, `matches` `+0..1`, `wins` `+0..1`, `correctAnswers` `+0..5`, and `totalQuestions` `+0..5`.
5. **Write-Once Guest Registry (`guest_players/{guestId}`)**:
   - Strictly write-once (`allow create` only; `allow read, update, delete: if false`) so clients can never scrape, enumerate, overwrite, or delete guest counts.
   - Enforces strict schema (`hasAll` + `hasOnly` on `['guestId', 'instansiCode', 'createdAt']`), path binding (`data.guestId == guestId`, 3–64 alphanumeric/underscore/dash chars), valid `instansiCode`, and server timestamp (`createdAt == request.time`).
