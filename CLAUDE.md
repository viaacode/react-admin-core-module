# CLAUDE.md

## Publishing
Publish this library from your own computer. Jenkins has been shut down, so pushing a tag no longer publishes anything. The GitHub Actions pipeline on Azure that will replace it is not ready yet (December 2026).

When a release is asked for:
1. Push the version commit to `main` and push the tag.
2. Run this in `api/` and in `ui/`, from the clean commit of the tag:
   ```bash
   npm run publish:registry
   ```
   It builds and publishes `@meemoo/admin-core-api` and `@meemoo/admin-core-ui`. It needs the VPN and reads the registry login from 1Password, which can ask for approval.
3. Check in `api/` or `ui/` that the new version is on the registry (the root has no `.npmrc`) before releasing a library or app that uses it:
   ```bash
   npm view @meemoo/admin-core-api version
   npm view @meemoo/admin-core-ui version
   ```

A published version can't be overwritten, fix a mistake with a new version.

Replace this section when the GitHub Actions pipeline is ready.
