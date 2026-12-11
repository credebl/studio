#!/usr/bin/env node

import { spawnSync } from 'node:child_process'

const DEFAULT_WORKFLOW = 'build-image.yml'
const TAG_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

function usage() {
  return `Usage:
  bun run release -- image --tag <vX.Y.Z[-pre]> [--repo <owner/name>] [--ref <tag>] [--dry-run]
  bun run release -- gh-release --tag <vX.Y.Z[-pre]> [--target <ref>] [--repo <owner/name>] [--notes <text>] [--dry-run] [--yes]

Commands:
  image       Dispatch the GHCR image build for an existing git tag.
              Publishes ghcr.io/<repo>:<tag> + sha-<commit>. Does NOT publish :latest for manual dispatch.
  gh-release  Create and push a git tag + GitHub Release (uses your gh/git credentials).

Options:
  --tag, -t      Release tag (required). Example: v2.4.0-alpha.4
  --repo         GitHub repo (default: origin remote, e.g. credebl/studio)
  --ref          Git ref to build for "image" (default: the tag)
  --target       Target commit/branch for "gh-release" (default: HEAD)
  --notes        Release notes text for "gh-release" (default: generated notes)
  --dry-run      Print the actions without making changes
  --yes          Skip confirmation for "gh-release"
  -h, --help     Show help

Notes:
  - Requires: git, gh CLI, and an authenticated gh session (gh auth status).
  - Access is enforced by GitHub (tag/release/workflow permissions), not by this script.
  - Pre-releases (tags containing "-") are created as GitHub pre-releases.
  - The build-image workflow skips automatic release-event builds for pre-releases; run the "image" command after creating a pre-release.
  - Never publishes :latest from a manual image dispatch.
`
}

function fail(message) {
  console.error(`Error: ${message}`)
  process.exit(1)
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    cwd: opts.cwd ?? process.cwd(),
    encoding: 'utf8',
    stdio: opts.stdio ?? ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  if (res.error) {
    if (res.error.code === 'ENOENT') fail(`${cmd} is required but was not found in PATH.`)
    fail(`${cmd} failed: ${res.error.message}`)
  }
  return res
}

function runOrFail(cmd, args, opts = {}) {
  const res = run(cmd, args, opts)
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout || '').trim()
    fail(detail || `${cmd} ${args.join(' ')} exited with ${res.status}`)
  }
  return (res.stdout || '').trim()
}

function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') {
      out._.push(...argv.slice(i + 1))
      break
    }
    if (arg === '-h' || arg === '--help') out.help = true
    else if (arg === '--dry-run') out.dryRun = true
    else if (arg === '--yes') out.yes = true
    else if (arg === '--tag' || arg === '-t') out.tag = argv[++i]
    else if (arg === '--repo') out.repo = argv[++i]
    else if (arg === '--ref') out.ref = argv[++i]
    else if (arg === '--target') out.target = argv[++i]
    else if (arg === '--notes') out.notes = argv[++i]
    else if (arg.startsWith('--tag=')) out.tag = arg.slice('--tag='.length)
    else if (arg.startsWith('--repo=')) out.repo = arg.slice('--repo='.length)
    else if (arg.startsWith('--ref=')) out.ref = arg.slice('--ref='.length)
    else if (arg.startsWith('--target=')) out.target = arg.slice('--target='.length)
    else if (arg.startsWith('--notes=')) out.notes = arg.slice('--notes='.length)
    else if (arg.startsWith('-')) fail(`Unknown option: ${arg}`)
    else out._.push(arg)
  }
  return out
}

function isPrerelease(tag) {
  return tag.includes('-')
}

function repoFromOrigin() {
  const url = runOrFail('git', ['remote', 'get-url', 'origin'])
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  if (!m) fail(`Could not parse GitHub repo from origin URL: ${url}`)
  return m[1]
}

function ensureGhAuth() {
  const res = run('gh', ['auth', 'status'])
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout || '').trim()
    fail(`gh is not authenticated. Run "gh auth login".\n${detail}`)
  }
}

function ensureTagFormat(tag) {
  if (!tag) fail('Missing --tag (example: --tag v2.4.0-alpha.4)')
  if (!TAG_RE.test(tag)) {
    fail(`Invalid tag "${tag}". Expected vX.Y.Z or vX.Y.Z-prerelease (example: v2.4.0-alpha.4)`)
  }
}

function ensureTagExists(repo, tag) {
  const res = run('gh', ['api', `repos/${repo}/git/ref/tags/${tag}`])
  if (res.status !== 0) fail(`Tag ${tag} was not found in ${repo}. Create/push the tag first.`)
}

function ensureTagMissing(repo, tag) {
  const local = run('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`])
  if (local.status === 0) fail(`Tag ${tag} already exists locally.`)
  const remote = run('gh', ['api', `repos/${repo}/git/ref/tags/${tag}`])
  if (remote.status === 0) fail(`Tag ${tag} already exists on GitHub (${repo}).`)
}

function ensureReleaseMissing(repo, tag) {
  const res = run('gh', ['release', 'view', tag, '--repo', repo])
  if (res.status === 0) fail(`GitHub release ${tag} already exists in ${repo}.`)
}

function ensureCleanWorkTree() {
  const out = runOrFail('git', ['status', '--porcelain'])
  if (out) fail('Working tree is not clean. Commit/stash changes before creating a release tag.')
}

function confirm(message, yes) {
  if (yes) return
  if (!process.stdin.isTTY) {
    fail(`${message}\nRe-run with --yes to proceed in a non-interactive shell.`)
  }
  process.stderr.write(`${message} [y/N] `)
  const res = spawnSync('bash', ['-lc', 'read -r ans; printf "%s" "$ans"'], {
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
  const answer = (res.stdout || '').trim().toLowerCase()
  if (answer !== 'y' && answer !== 'yes') fail('Aborted.')
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help || args._.length === 0) {
    console.log(usage())
    process.exit(args.help ? 0 : 1)
  }

  const command = args._[0]
  if (!['image', 'gh-release'].includes(command)) {
    fail(`Unknown command "${command}".\n\n${usage()}`)
  }

  ensureTagFormat(args.tag)
  const tag = args.tag
  const repo = args.repo || repoFromOrigin()
  ensureGhAuth()

  if (command === 'image') {
    const ref = args.ref || tag
    ensureTagExists(repo, tag)
    console.log(`Repo:     ${repo}`)
    console.log(`Workflow: ${DEFAULT_WORKFLOW}`)
    console.log(`Tag:      ${tag}`)
    console.log(`Ref:      ${ref}`)
    console.log(`Result:   ghcr.io/${repo}:${tag} + ghcr.io/${repo}:sha-<commit> (no :latest)`)
    const cmd = ['workflow', 'run', DEFAULT_WORKFLOW, '--repo', repo, '--ref', ref, '-f', `tag=${tag}`]
    console.log(`\nCommand:  gh ${cmd.join(' ')}`)
    if (args.dryRun) {
      console.log('Dry run: no changes made.')
      return
    }
    runOrFail('gh', cmd, { stdio: 'inherit' })
    console.log('\nDispatched. Watch progress with:')
    console.log(`  gh run list --repo ${repo} --workflow ${DEFAULT_WORKFLOW} --limit 5`)
    return
  }

  const target = args.target || 'HEAD'
  const prerelease = isPrerelease(tag)
  ensureCleanWorkTree()
  ensureTagMissing(repo, tag)
  ensureReleaseMissing(repo, tag)

  const targetSha = runOrFail('git', ['rev-parse', '--verify', `${target}^{commit}`])
  console.log(`Repo:      ${repo}`)
  console.log(`Tag:       ${tag}`)
  console.log(`Target:    ${target} (${targetSha})`)
  console.log(`Type:      ${prerelease ? 'pre-release' : 'stable release'}`)
  console.log(`Notes:     ${args.notes ? '(custom)' : '(generated)'}`)
  if (prerelease) {
    console.log('Image:     pre-release builds are NOT auto-published by release event; run the image command after this.')
  } else {
    console.log('Image:     release event may trigger image build (if workflow allows); verify the build-image workflow run.')
  }

  const cmd = ['release', 'create', tag, '--repo', repo, '--target', targetSha, '--title', tag]
  if (prerelease) cmd.push('--prerelease')
  if (args.notes) cmd.push('--notes', args.notes)
  else cmd.push('--generate-notes')

  console.log(`\nCommand:  gh ${cmd.map((c) => (c.includes(' ') ? JSON.stringify(c) : c)).join(' ')}`)
  if (args.dryRun) {
    console.log('Dry run: no changes made.')
    return
  }
  confirm(`Create ${prerelease ? 'pre-release' : 'release'} ${tag} on ${repo}?`, args.yes)
  runOrFail('gh', cmd, { stdio: 'inherit' })
  console.log('\nRelease created.')
  if (prerelease) {
    console.log('Next (publish image):')
    console.log(`  bun run release -- image --tag ${tag}`)
  } else {
    console.log('Check image build status:')
    console.log(`  gh run list --repo ${repo} --workflow ${DEFAULT_WORKFLOW} --limit 5`)
  }
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err))
})
