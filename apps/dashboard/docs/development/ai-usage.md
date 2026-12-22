# Private AI usage

The account authorized by the [project text policy](project-texts.md) can open **KI-Verbrauch** at `/ai-usage` even if API generation is disabled. Preview deployments have no access. Server code checks the session and scopes every query to the verified user. A second owner role alone is insufficient.

## Storage

Apply [0007](../../drizzle/0007_record_owner_ai_usage.sql) to the reviewed target via the migration process, then run [the SQL checks](../../__tests__/drizzle/ai-usage.sql). The private table uses RLS and has no grants for Data API roles. Existing installations must reconcile migration history before running a full migrator. To disable logging, roll back the application first and keep the table until its records have been preserved.

- The server writes one measurement per provider attempt after authorization. Requests blocked before inference leave no usage record.
- Records include owner ID, time, app, feature, source, model, selected reasoning effort, outcome, available token counts and a dated estimate. Prompts, provider identifiers, responses, raw errors and credentials stay out of the table.
- An interrupted stream can leave counts unknown. Failed and rejected results can still have a cost. A failed insert leaves the result usable, displays a warning and never triggers another paid request.
- The report reads 90 Berlin calendar days and the 12 most recent attempts. The selectable period filters these rows. There is no automatic expiry. Deleting the linked Supabase user removes their measurements.

## Interpreting amounts

The shared [estimator](../../../../packages/ai/src/usage.ts) uses [standard API rates](https://developers.openai.com/api/docs/pricing) at the time of the request. Cached reads and writes replace ordinary input. Reasoning is included in output. New models or incomplete details can have no price. Existing rows retain their historical estimate.

API amounts precede credits and taxes. Personal ChatGPT usage has a separate hypothetical API equivalent. Neither amount reveals a subscription balance. The external account links show provider-side information.

The calculator divides the selected budget by cost per usable result for the same app, task, model and source. That cost includes failed attempts. Unknown costs or zero successful results prevent extrapolation. Estimates do not allocate funds, enforce a cap or grant access.
