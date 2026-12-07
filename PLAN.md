# Personal Calendar improvement plan

The planner will remain a static GitHub Pages app. Supabase is optional. Keep the real project URL and credentials outside the repository, Git, backups, and test fixtures.

| Phase | Work | Acceptance check |
| --- | --- | --- |
| 1. Backup and access | Validate the complete JSON before restoring. Export everything required to recover the calendar, including week schedules and pending edits. Restrict optional user-managed Supabase access to requests bearing the calendar device key. | A malformed backup leaves the existing calendar intact. A valid backup restores offline. Requests without the device key cannot access calendar rows. |
| 2. Database compatibility | Add the four columns missing from the older schema and recover verified task completion values from the legacy settings payload. Keep the migration repeatable. | Applying the migration twice preserves records. Editing and reloading a task or time block preserves all supported fields. |
| 3. Sync integrity | Queue each ordinary edit locally before sending it. Remove an edit only when the server acknowledges it. Use one startup sync path, safeguard edits during reads, and show failed or pending sync accurately. Preserve local and server copies when two devices edit the same block. | A rejected upload survives reload. Retrying a partial upload does not discard subsequent edits. A stale cloud response never overwrites a local edit. |
| 4. Calendar history | Use the local Saturday date as each week identity. Migrate old records using their weekday and retain ambiguous/conflicting records for recovery. Save the schedule with each populated week. | Friday and Saturday resolve to different weeks, even around DST or New Year. Past weeks retain their times, tasks, and focus data after a schedule change. |
| 5. Everyday use | Show calendar dates in week navigation, add a task from Today, and base adherence on elapsed planned blocks. Align offline and sync documentation with actual behavior. | Verify a local offline edit, backup and restore, two-device behavior on an isolated backend, and Persian and English mobile layouts. |

## Live rollout

Run regression tests on synthetic data first. Back up the real database and verify recovery in an isolated project before applying schema and access changes to the live project. Prepare a private calendar device key outside Git before restricting the legacy access policy. Confirm read and write from two authorized devices before retiring any old compatibility path. The administrative API key alone is not sufficient to run database migrations or verify 'anon' access.


## Implementation and verification

- Local implementation is complete for the five phases above. Run `node --test tests/calendar.test.cjs` for calendar boundaries, legacy collisions, schedule history, retry and conflict handling, backup validation, and public-key validation.
- In a disposable PostgreSQL environment, both migrations ran twice. Legacy values and week dates were checked, calendar rows remained inaccessible without a device key or with a wrong key, and a trusted device could write and read task order and focus metrics.
- In Chrome at mobile width, English and Persian rendering, navigation, quick task entry, and an offline edit that survived a reload were verified.
- On the live project, the five-table backup was restored in isolation before both migrations were applied. Requests without a device key were denied, two clients completed a read/write round-trip, and the temporary test rows were removed. Independent desktop and mobile Chrome profiles also connected and reloaded successfully.
- The cloud client requires the device access migration on each user's own Supabase project. Older weeks use the schedule present at migration time because old releases did not record separate schedules per week.
