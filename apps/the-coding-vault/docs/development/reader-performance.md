# Public reader performance

The [reader](../../lib/published-vault.ts) checks publication in a read-only transaction on every request. Connection, queue, query and cancellation timeouts apply separately. A database failure must remain distinguishable from a successful read of an empty library.

## Local measurements for [#77](https://github.com/mrbubbles-src/bubbles-verse/issues/77)

One run on 28 December 2026 used Bun, a local production build and an isolated PostgreSQL instance with synthetic data. The HTTP check used an empty library, then one published post. The separate database check timed a published-post join under the reader role with the same pool options. Durations are in milliseconds. Lease time includes connection setup when a new connection is required. Do not add these columns together.

| Read                  |                       Setup |  Lease |    Select | Transaction | Full HTTP response |
| --------------------- | --------------------------: | -----: | --------: | ----------: | -----------------: |
| First                 |                       15.38 |  16.09 |      1.16 |       19.56 |             471.83 |
| Warm                  |                      reused |   0.01 |      0.23 |        0.73 |              12.29 |
| Five concurrent       | 2.89 for one new connection | 0–2.87 | 0.20–0.68 |   1.17–4.30 |        15.86–21.33 |
| After 21 seconds idle |                        3.18 |   3.32 |      0.80 |        4.84 |              11.64 |

## Recheck

1. Use a disposable database. Record setup and lease durations with the Postgres.js `postgres:connect` and `postgres:pool` diagnostics channels. Time the select, the enclosing transaction and the complete HTTP response independently. Keep queries, credentials and row data out of logs.
2. Read `/de` twice, then both home pages, both libraries and `/sitemap.xml` concurrently. Repeat after the 20-second idle timeout. Check the full HTML and parse the XML. Publishing a single test article took the sitemap from four to six URLs. Withdrawal removed both links and the article from the next response. A streamed missing article may return HTTP 200 with a noindex page, so check the body.
3. Simulate a connection that accepts TCP but never finishes setup. It failed with `CONNECT_TIMEOUT` in 2.00 seconds. A blocked select returned HTTP 500 on the sitemap in 2.01 seconds. Once the lock cleared, the next request succeeded.
4. After deployment, verify the serving region and normal read-only requests in both languages against runtime and pooler logs. Local loopback measurements cannot establish the impact of running in Frankfurt or reproduce production pool contention.
