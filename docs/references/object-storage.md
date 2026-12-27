# Object storage

An object key identifies an object within a bucket. Use a stable, application-generated key, not a display filename or download URL.
[Prefixes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-prefixes.html)
like `tenants/42/uploads/` group keys for listing and policy; they are not directories or access controls on their own.

## Bucket boundaries and access

- In the [multi-tenant bucket pattern](https://docs.aws.amazon.com/AmazonS3/latest/userguide/common-bucket-patterns.html),
  multiple apps can share one private bucket. Give each a distinct prefix, e.g. `recipes/` and `expenses/`.
  Keep `recipes/files/` and `recipes/backups/` separate so each can have its own access and retention rules.
  Separate buckets when retention, credential isolation or the impact of a mistake differs enough to justify more administration.
- Keep buckets private by default. Scope credentials to the bucket or prefix where supported and grant only the actions needed.
  A download signer does not need upload, deletion or bucket administration permissions.
- Authorize the user for the object before issuing a short-lived
  [presigned GET URL](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html).
  Anyone holding the URL can use it while valid, so keep it out of shared logs.

## Lifecycle and compatibility

Use [lifecycle rules](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html) for known lifetimes.
Account for older versions if versioning is enabled, and keep objects long enough for any database backup that references them.

Treat S3 compatibility as a subset, not a guarantee.
Start with the operations you need, such as PUT, GET and presigned GET.
Check your provider's API coverage and verify required behavior there, especially signing, policy scope and lifecycle.
