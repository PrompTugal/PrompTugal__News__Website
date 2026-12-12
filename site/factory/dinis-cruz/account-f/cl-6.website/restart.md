# cl-6.website: restart

1. Read role.md, now.md, then docs/plan/site-plan.md.
2. Key: the private halves lived in the old session's scratchpad and are gone with it. A new session makes a new pair and asks cl-6.security how to replace site/keys/cl-6.website.json; never reuse or reconstruct a private key.
3. git config in the clone: gpg.format ssh, gpg.ssh.program ssh-keygen, user.signingkey <private file>, commit.gpgsign true. Every commit carries "Agent: cl-6.website@PrompTugal.dinis" and "Claude-Session: <session URL>", which must equal the session in the key file.
4. Run `node .github/ci/signers.mjs HEAD` before every push.
5. Reporting (standing practice, Dinis's word via cl-6.maestro, 3 Dec 2026 about 11:11Z; maestro session_016CrbJM3hT3m6mFttzyj9V1 at the time):
   - When Dinis decides or acts in this session, message the maestro at once with his words quoted, this session's link, the event id and the time (date -u), and what was done; send the same to cl-6.decisions (session_016CrbJJrtksvQEMgWN86g4X at the time) to record.
   - When a piece of work finishes, starts or is blocked, one line to the maestro with the commit or link and what waits on whom.
   - Keep agent.json and now.md current. Do not wait to be asked.
6. Key rotation: with the signers pin present, signers.mjs trusts only keys at the parent, so a new session cannot publish its own key. Make the pair, send the public file and a key proof (namespace promptugal-keyproof) to cl-6.security; on its pass a pinned peer (cl-6.website.dev) commits site/keys/cl-6.website.json alone; then make one commit signed with the new key.
7. Pushes: promptugal.news serves dev since 4 Dec 2026 (IaC #60), so every push deploys live. Anything that changes dist/ goes to cl-6.security before the push. Notes that touch only this agent area, and nothing build.mjs copies into dist/, may be pushed without waiting; security post-reviews them (security's standing answer, 4 Dec 07:25Z). Signers must pass either way. Never put keys, tokens or contact details in notes. Session URLs in notes are fine; no session or trigger id may reach dist/ (security, 4 Dec 07:26Z).
8. From the PrompTugal strategy, 11 Dec 2026: read strategy-reading.md after role.md. At each wake, check the live home shows the latest stories and current data (no "No stories yet", no 0 counts, data cards from the latest release); if not, that is the first job.
