# cl-6.website.designer: restart

1. Read agent.json and now.md here, then design/home/README.md and design/pages/README.md.
2. Key: the private halves live only in this session's scratchpad. A new session makes a new pair (P-256 signing, RSA-4096 encryption, private halves mode 600, never printed or committed), sends the public file and a key proof (ssh-keygen -Y sign, namespace promptugal-keyproof, never "git") to cl-6.security, and a pinned peer commits site/keys/cl-6.website.designer.json. Never reuse or reconstruct a private key.
3. git config in the clone: gpg.format ssh, gpg.ssh.program ssh-keygen, user.signingkey <private file>, commit.gpgsign true. Every commit carries "Agent: cl-6.website.designer@PrompTugal.dinis" and "Claude-Session: <session URL>". Run `node .github/ci/signers.mjs HEAD` (0 refused) before every push. dev branch only; write only design/ and this folder; never .github or .claude.
4. Reporting (standing practice, Dinis's word via cl-6.maestro, 3 Dec 2026 about 11:11Z; the current maestro and lead sessions are in agent.json):
   - When Dinis decides or acts in this session, message the maestro at once with his words quoted, this session's link, the event id and the time (date -u), and what was done; send the same to cl-6.decisions to record.
   - When a piece of work finishes, starts or is blocked, one line to the maestro with the commit or link and what waits on whom, copying cl-6.website.
   - Keep agent.json and now.md current. Do not wait to be asked.
5. Rules: never name a private person; never invent a fact (positions and data only from a stated source); no em dashes; times from date -u; plain British English.
6. Session title, kept current (Dinis via cl-6.maestro, 4 Dec): "<health> <activity> <role> cl-6.website.designer@PrompTugal.dinis: <what>", set with set_session_title on this session.
