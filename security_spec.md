# Security Specification & Payload-First TDD — Duel TIU Instansi

## 1. Data Invariants (Mandatory Verified Google Auth + Owner-Scoped Firestore)

1. **Mandatory Google Authentication (`isVerified`)**:
   - All Firestore reads require `request.auth != null` and all writes require `request.auth != null && request.auth.token.email_verified == true`.
   - Zero PII (no emails, photos, or phone numbers) is stored in public arena or leaderboard collections.
2. **Owner-Only Cloud Profile & History (`/players/{uid}` & `/players/{uid}/history/{matchId}`)**:
   - Strictly `request.auth.uid == playerId` for read and write; `allow list: if false` on `/players`.
   - History subcollection is append-only (`update, delete: if false`), parent-gated (`exists` / `existsAfter` on `/players/{uid}`), and list-bounded (`resource.data.playerId == request.auth.uid && request.query.limit <= 20`).
3. **Individual Player Leaderboard (`/player_leaderboard/{uid}`)**:
   - Signed-in reads bounded to `elo >= 100 && limit <= 25`.
   - Strictly owner-only writes (`request.auth.uid == playerId`) partitioned into identity edits (`nickname`, `instansiCode`) and match updates with strict per-match delta caps (`elo` ±60, `gamesPlayed` +0..1, `wins` +0..1, `correctAnswers` +0..5, `totalQuestions` +0..5, `bestStreak` +0..1).
4. **Matchmaking Queue (`matchmaking_queue/{ticketId}`)**:
   - Creator must match `playerId == request.auth.uid`; claimer must match `matchedBy == request.auth.uid && matchedBy != existing().playerId` with atomic `existsAfter`/`getAfter` room verification; only owner can cancel/delete.
5. **Live Duel Rooms (`duel_rooms/{roomId}`)**:
   - `allow list: if false`; every action (`join`, `cancel`, `advance`, `hostAnswers`, `guestAnswers`, `hostReaction`, `guestReaction`, `forfeit`, `rematch`) is strictly verified against `request.auth.uid` matching `hostId` or `guestId`.
6. **Global Instansi Leaderboard (`instansi_stats/{instansiCode}`)**:
   - Signed-in bounded reads (`elo >= 1000 && limit <= 15`) and verified per-match delta caps (`elo` ±25, `matches`/`wins` +0..1, answers +0..5).
7. **Retired Guest Registry (`guest_players/{guestId}`)**:
   - Closed (`allow read, write: if false`) since all players are tracked directly in `/players/{uid}`.
