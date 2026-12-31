# Back up and restore SQLite

Run these commands from the project root. They use `DB_FILE_NAME` and
[backup storage](../storage.config.ts), not the web server or a schema push. [Migrations](../migrations/README.md) are separate.
A snapshot contains database rows, not uploaded files. Protect it like the original.
[What we tested](experiments/sqlite-backups.md)

## Back up a running app

```bash
bun run db:backup
bun run db:backup:list
```

The first command saves a verified SQLite snapshot and prints its UTC filename.
Allow disk space for a full local snapshot, even when uploading to S3.
Local backup and restore directories must support hard links.
The second lists the ten newest names, newest first. Copy the exact filename, not a path or URL.
For older objects look in `data/backups/` or the storage provider's dashboard.

Local copies on the same disk won't survive loss of the VPS.
For off-site snapshots, set `BACKUP_STORAGE=s3` and the [S3 settings](README.md#storage) for the backup command.
You can keep `APP_STORAGE=local`. A failed S3 operation exits nonzero instead of saving locally.
Scheduling and retention are external. Check for failed or missing runs.

## Inspect a production snapshot locally

Use only data you're authorized to download. Set `BACKUP_STORAGE=s3` locally and set the bucket, endpoint, region and prefix
to match the production backup job. Use separate credentials permitted to list and read the backup prefix.
The job needs write access. The web server doesn't need either set of credentials.
Use separate process environments for these roles rather than putting every secret in the web server's `.env`.

```bash
bun run db:backup:list
bun run db:restore <filename> --output data/prod-copy.sqlite
DB_FILE_NAME=data/prod-copy.sqlite bun run db:studio
```

`--output` requires a new file. Choose a name distinct from the configured database, not just different capitalization.
Resolve a broken database symlink first. To restore the configured database, omit `--output` and confirm the restore.
Look for known rows. Studio can edit the copy. Close it and remove the private copy when finished.

To reproduce a bug, use matching code and `DB_FILE_NAME=data/prod-copy.sqlite APP_STORAGE=local EMAIL_DELIVERY=local bun run dev`
in an isolated checkout. Disable outgoing integrations first. Don't point development at live uploads.
A restored image row doesn't bring its file along.
Local mail lets anyone with access to the dashboard sign in as any address in the copy.
Keep it on loopback, never copy production secrets, and don't upload a modified copy back to production.

## Replace the configured database

1. Stop the app, Studio and any other clients. Keep them stopped until recovery is complete.
   Run one restore at a time. The lock check cannot prevent another client starting between the safety copy and replacement.
2. Check the target and filename. Run `bun run db:restore <filename>` without `--output`.
   After download and integrity verification, confirm the printed destination by typing `restore`.
3. If the target exists, the command saves its previous contents locally in `data/before-restore/` before replacing it.
   Keep that file until you've checked the restored rows. You can open it separately with `DB_FILE_NAME` and Studio.
4. Review [session and recovery risks](references/sessions.md#backups-and-restores) before reopening access.
   An old database can restore revoked sessions and consumed codes. The restore command doesn't invalidate either.
5. Check `bun run db:validate` against the intended database and restart the matching application version.
   Don't push a changed schema just to get past a mismatch.

If the target is locked, damaged or has orphaned SQLite sidecars, restore to a fresh `--output` path instead.
Never delete WAL files to bypass an error. See [why the snapshot matters](references/database-backups.md).
