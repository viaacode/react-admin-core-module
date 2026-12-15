#!/usr/bin/env node
/**
 * Publish the package in the current working directory (ui or api) to the meemoo npm registry
 * from a developer machine. Mirrors the "Build and publish ui and api" stage in openshift/Jenkinsfile:
 * - build the package
 * - tag it "latest" when its version is >= the current latest, otherwise "release-<major>"
 * - npm publish
 *
 * Usage (from ui/ or api/):
 *   npm run publish:registry
 *   npm run publish:registry -- --dry-run      build and run npm publish --dry-run (bump the version first)
 *   npm run publish:registry -- --skip-build   publish the existing dist folder
 *
 * Needs credentials for the registry in your ~/.npmrc, eg:
 *   //do-prd-mvn-01.do.viaa.be:8081/repository/npm-viaa/:_auth=<base64 of username:password>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REGISTRY = 'http://do-prd-mvn-01.do.viaa.be:8081/repository/npm-viaa/';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const skipBuild = args.includes('--skip-build');

const run = (cmd, cmdArgs) => {
	try {
		execFileSync(cmd, cmdArgs, { stdio: 'inherit' });
	} catch {
		console.error(`\n❌ Failed: ${cmd} ${cmdArgs.join(' ')}\n`);
		process.exit(1);
	}
};
const capture = (cmd, cmdArgs) =>
	execFileSync(cmd, cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'));
const { name, version } = pkg;

// Warn about uncommitted changes, the published package should match a commit/tag
try {
	const dirty = execFileSync('git', ['status', '--porcelain', '--', '.'], {
			encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'ignore'],
	}).trimEnd();
	if (dirty) {
		console.warn(`\n⚠️  Uncommitted changes in ${process.cwd()}:\n${dirty}\n`);
	}
} catch {
	// not a git checkout, ignore
}

// Check that we're logged in on the registry
if (!dryRun) {
	try {
		const user = capture('npm', ['whoami', '--registry', REGISTRY]);
		console.log(`Logged in on ${REGISTRY} as ${user}`);
	} catch {
		console.error(
			`\n❌ Not authenticated on ${REGISTRY}\n` +
				'Add your nexus credentials to ~/.npmrc (needs VPN access to the registry):\n' +
				`  //${REGISTRY.replace(/^https?:\/\//, '')}:_auth=<base64 of username:password>\n` +
				'  (generate with: echo -n "username:password" | base64)\n'
		);
		process.exit(1);
	}
}

// Refuse to publish a version that already exists, nexus rejects it anyway
let publishedVersions = [];
try {
	publishedVersions = JSON.parse(
		capture('npm', ['view', name, 'versions', '--json', '--registry', REGISTRY]) || '[]'
	);
} catch {
	// package not published yet
}
if ([].concat(publishedVersions).includes(version)) {
	console.error(`\n❌ ${name}@${version} is already published. Run "npm run bump" first.\n`);
	process.exit(1);
}

// Same dist-tag logic as the Jenkinsfile
let latestVersion = '0.0.0';
try {
	latestVersion = capture('npm', ['view', name, 'dist-tags.latest', '--registry', REGISTRY]) || '0.0.0';
} catch {
	// no latest tag yet
}
const parse = (v) => (v || '0.0.0').split('-')[0].split('.').map(Number);
const [cur, latest] = [parse(version), parse(latestVersion)];
const cmp = cur[0] - latest[0] || cur[1] - latest[1] || cur[2] - latest[2];
const tag = cmp >= 0 ? 'latest' : `release-${cur[0]}`;

if (!skipBuild) {
	console.log(`\nBuilding ${name}@${version}`);
	run('npm', ['run', 'build']);
}

console.log(
	`\nPublishing ${name}@${version} with tag "${tag}" (current latest: ${latestVersion})${dryRun ? ' [dry run]' : ''}`
);
run('npm', ['publish', '--registry', REGISTRY, '--tag', tag, ...(dryRun ? ['--dry-run'] : [])]);

console.log(`\n✅ ${dryRun ? 'Dry run done for' : 'Published'} ${name}@${version} (${tag})`);
