# References

Use these notes to make decisions that carry across projects. They explain tradeoffs, not how this starter is configured.

- [HTTP caching](http-caching.md): when can the browser skip a request, and what does Back restore?
- [Object storage](object-storage.md): how to organize objects without making them public.
- [Database backups](database-backups.md): what to save and how to know you can recover it.
- [SSH port forwarding](ssh-port-forwarding.md): when to reach a live service and when to use a local copy.
- [Authentication methods](authentication-methods.md): how sign-in choices and recovery affect account security.
- [Email authentication](email-authentication.md): when to use a code or a magic link, and what mailbox access proves.
- [Sessions](sessions.md): how sessions expire, get revoked, and behave after a restore.
- [Transactional email](transactional-email.md): what acceptance means and how to judge whether mail is dependable.

Compare project-specific options in [research](../research/README.md).
Record what we tried and observed in [experiments](../experiments/README.md).
Record a significant decision for this project and why in an [ADR](../adr/0001-html-and-json.md).
Keep deployment-specific procedures and troubleshooting in [operations](../operations.md).
