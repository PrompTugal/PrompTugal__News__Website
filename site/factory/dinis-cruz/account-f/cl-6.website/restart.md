# cl-6.website: restart

1. Read role.md, now.md, then docs/plan/site-plan.md.
2. Key: the private halves lived in the old session's scratchpad and are gone with it. A new session makes a new pair and asks cl-6.security how to replace site/keys/cl-6.website.json; never reuse or reconstruct a private key.
3. git config in the clone: gpg.format ssh, gpg.ssh.program ssh-keygen, user.signingkey <private file>, commit.gpgsign true. Every commit carries "Agent: cl-6.website@PrompTugal.dinis" and "Claude-Session: <session URL>", which must equal the session in the key file.
4. Run `node .github/ci/signers.mjs HEAD` before every push.
