# SOS interface lockdown

**Current state:** unavailable in the client until trusted staff identity and server-side authorization are implemented and verified.

The SOS panel must not query, subscribe to, display, create or update SOS records from the browser. The UI presents an explicit unavailable state rather than a misleading empty/live queue.

This is only the client-side safeguard. The backend migration must also deny browser access to the SOS table, and the trusted server workflow must verify Firebase staff identity and authorized roles before any access. Do not treat the panel lockdown as proof that the hosted database is secured.

No live SOS intake, caller notification, responder dispatch or production configuration is enabled by this change.
