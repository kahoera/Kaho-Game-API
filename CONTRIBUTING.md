# Contributing

Thanks for considering a contribution to Kaho Game API.

1. Open an issue before large changes so the scope can be discussed.
2. Keep game providers isolated under `apps/api/src/services` or a dedicated provider module.
3. Add validation, timeouts, cache behavior and tests for external network calls.
4. Never commit `.env`, credentials, API keys, database dumps or private user data.
5. Run `npm run build` before opening a pull request.
6. Describe user-visible behavior and any deployment or migration impact.

Please keep API responses consistent with `{ success, data, meta }` and `{ success: false, error }`.
