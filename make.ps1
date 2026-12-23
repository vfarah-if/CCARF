<#
.SYNOPSIS
    CCAR-F practice exam commands for Windows, the equivalent of the Makefile.

.DESCRIPTION
    Runs the same commands as `make` does on macOS and Linux. Run it with no
    arguments to list them. Needs Node.js 22.8 or later, and Google Chrome for
    the browser tests. Serving, building and testing install nothing; lint,
    format and check install Biome, the linter and formatter, with npm from
    package-lock.json.
    Works in Windows PowerShell 5.1 and PowerShell 7. Keep it in step with
    the Makefile when a target is added or changed.

.EXAMPLE
    .\make.ps1 serve

.EXAMPLE
    .\make.ps1 serve -Port 8091

.EXAMPLE
    .\make.ps1 new-edition -Year 2027

.EXAMPLE
    .\make.ps1 build -Edition 2026
#>
[CmdletBinding()]
param(
    # The command to run. Press Tab after .\make.ps1 to cycle through them.
    [Parameter(Position = 0)]
    [ValidateSet('help', 'serve', 'build', 'validate', 'check', 'lint', 'format', 'stats', 'gaps', 'test', 'test-e2e', 'test-all', 'coverage', 'import', 'mindmap', 'new-edition', 'publish', 'clean')]
    [string]$Command = 'help',

    # The year for new-edition, for example 2027.
    [Parameter(Position = 1)]
    [string]$Year,

    # The exam edition, a folder under exam/. Defaults to $env:EDITION, then the newest edition.
    [string]$Edition = $env:EDITION,

    # The port for serve. Defaults to $env:PORT, then 8080.
    [int]$Port = $(if ($env:PORT) { [int]$env:PORT } else { 8080 }),

    # The Node.js executable. Defaults to $env:NODE, then node.
    [string]$Node = $(if ($env:NODE) { $env:NODE } else { 'node' }),

    # The lowest coverage percentage coverage and check accept. Defaults to $env:COVERAGE_MIN, then 90.
    [int]$CoverageMin = $(if ($env:COVERAGE_MIN) { [int]$env:COVERAGE_MIN } else { 90 })
)

Set-StrictMode -Version 3.0

# Same names, order and wording as the Makefile's ## comments.
$Commands = [ordered]@{
    'help'        = 'List the commands'
    'serve'       = 'Build, then run the app at http://localhost:8080 (-Port 8091 to change)'
    'build'       = 'Assemble dist/ (app, question bank, study guide) for the edition'
    'validate'    = 'Check the question bank; errors fail, warnings advise'
    'check'       = 'Lint, every test with the coverage gate, then strict validation; must pass before publishing'
    'lint'        = 'Lint and check formatting with Biome; changes nothing, fails on any problem'
    'format'      = "Format the code and apply Biome's safe fixes"
    'stats'       = 'Coverage per domain, task and scenario, and unique mocks available'
    'gaps'        = 'Questions still needed, per task and scenario'
    'test'        = 'Unit tests: app logic, storage, theme, build scripts and validator (no browser)'
    'test-e2e'    = 'Browser tests: the built app in headless Chrome (set $env:CHROME_PATH if not found)'
    'test-all'    = 'Unit and browser tests together'
    'coverage'    = 'Unit and browser tests with a coverage report; fails under -CoverageMin percent (90)'
    'import'      = 'Re-import the community practice exam markdown (keeps edited questions)'
    'mindmap'     = 'Regenerate the Mermaid mind map and its SVG from docs/mindmap/ccar-f-mindmap.puml'
    'new-edition' = "Start next year's bank: .\make.ps1 new-edition -Year 2027"
    'publish'     = 'Check, build, then show how to publish dist/ as a Claude artifact'
    'clean'       = 'Remove dist/'
}

# The newest folder under exam/ that holds an exam.json, as scripts/lib/bank.mjs chooses it.
function Get-LatestEdition {
    $examDir = Join-Path $PSScriptRoot 'exam'
    $found = @(Get-ChildItem -Path $examDir -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.FullName 'exam.json') } |
        Sort-Object Name)
    if ($found.Count -gt 0) { return $found[-1].Name }
    return $null
}

function Show-Help {
    $shown = if ($Edition) { $Edition } else { 'none found' }
    Write-Host "CCAR-F practice exam (edition $shown)"
    Write-Host ''
    foreach ($name in $Commands.Keys) {
        Write-Host ('  .\make.ps1 {0,-13} {1}' -f $name, $Commands[$name])
    }
    Write-Host ''
    Write-Host "Options: -Edition $shown  -Port $Port  -Year <year> (for new-edition)  -CoverageMin $CoverageMin"
}

function Assert-Node {
    if (-not (Get-Command $Node -ErrorAction SilentlyContinue)) {
        Write-Host 'Node.js was not found. Install Node.js 22.8 or later from https://nodejs.org, then open a new terminal.' -ForegroundColor Red
        exit 1
    }
    # 22.8 is the first release whose test runner can enforce a coverage threshold.
    $version = (& $Node --version) -replace '^v', ''
    $parts = $version -split '\.'
    $major = 0
    $minor = 0
    $known = [int]::TryParse($parts[0], [ref]$major) -and $parts.Count -gt 1 -and [int]::TryParse($parts[1], [ref]$minor)
    if (-not $known -or $major -lt 22 -or ($major -eq 22 -and $minor -lt 8)) {
        Write-Host "Node.js 22.8 or later is required, but '$Node' reports version $version." -ForegroundColor Red
        exit 1
    }
}

# Runs Node with the given arguments and stops with Node's exit code if it fails, as make does.
function Invoke-Node {
    & $Node @args
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Invoke-Validate { Invoke-Node 'scripts/validate.mjs' @args }

function Invoke-Build {
    Invoke-Validate
    Invoke-Node 'scripts/build.mjs'
}

# Unit tests live in tests/, browser tests in tests/e2e/, as in the Makefile.
function Get-TestFiles([string]$Folder) {
    return @(Get-ChildItem -Path $Folder -Filter '*.test.mjs' | Sort-Object Name | ForEach-Object { $_.FullName })
}

function Invoke-Tests([string[]]$Folders, [switch]$Coverage) {
    $arguments = @('--test')
    if ($Coverage) {
        $arguments += @(
            '--experimental-test-coverage',
            '--test-coverage-include=app/**',
            '--test-coverage-include=scripts/**',
            "--test-coverage-lines=$CoverageMin",
            "--test-coverage-branches=$CoverageMin",
            "--test-coverage-functions=$CoverageMin"
        )
    }
    foreach ($folder in $Folders) { $arguments += Get-TestFiles $folder }
    Invoke-Node @arguments
}

# Biome is the one dev dependency, pinned in package-lock.json. npm writes
# node_modules/.package-lock.json on every install, so it is newer than the lockfile
# until the lockfile changes. --ignore-scripts keeps package install scripts from running.
function Install-Biome {
    $installed = Join-Path $PSScriptRoot 'node_modules/.package-lock.json'
    $lock = Join-Path $PSScriptRoot 'package-lock.json'
    if ((Test-Path $installed) -and (Get-Item $installed).LastWriteTime -ge (Get-Item $lock).LastWriteTime) { return }
    if (-not (Get-Command 'npm' -ErrorAction SilentlyContinue)) {
        Write-Host 'npm was not found. It comes with Node.js; reinstall Node.js 22.8 or later, then open a new terminal.' -ForegroundColor Red
        exit 1
    }
    & npm ci --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Invoke-Biome {
    Install-Biome
    Invoke-Node 'node_modules/@biomejs/biome/bin/biome' @args
}

function Invoke-Check {
    Invoke-Biome 'ci' '.'
    Invoke-Tests -Folders 'tests', 'tests/e2e' -Coverage
    Invoke-Validate '--strict'
}

if (-not $Edition) { $Edition = Get-LatestEdition }

$previousEdition = $env:EDITION
Push-Location $PSScriptRoot
try {
    if ($Command -ne 'help' -and $Command -ne 'clean') { Assert-Node }
    # The Node scripts read EDITION from the environment, as they do under make.
    if ($Edition) { $env:EDITION = $Edition }

    switch ($Command) {
        'help' { Show-Help }
        'serve' {
            Invoke-Build
            Invoke-Node 'scripts/serve.mjs' $Port
        }
        'build' { Invoke-Build }
        'validate' { Invoke-Validate }
        'check' { Invoke-Check }
        'lint' { Invoke-Biome 'ci' '.' }
        'format' { Invoke-Biome 'check' '--write' '.' }
        'stats' { Invoke-Node 'scripts/stats.mjs' }
        'gaps' { Invoke-Node 'scripts/stats.mjs' '--gaps' }
        'test' { Invoke-Tests -Folders 'tests' }
        'test-e2e' { Invoke-Tests -Folders 'tests/e2e' }
        'test-all' { Invoke-Tests -Folders 'tests', 'tests/e2e' }
        'coverage' { Invoke-Tests -Folders 'tests', 'tests/e2e' -Coverage }
        'import' { Invoke-Node 'scripts/import-markdown.mjs' }
        'mindmap' { Invoke-Node 'scripts/mindmap.mjs' }
        'new-edition' {
            if (-not $Year) {
                Write-Host 'Usage: .\make.ps1 new-edition -Year 2027'
                exit 1
            }
            Invoke-Node 'scripts/new-edition.mjs' $Year
        }
        'publish' {
            Invoke-Check
            Invoke-Build
            Write-Host ''
            Write-Host 'dist/ is ready. In Claude Code, ask:'
            Write-Host '  "Publish dist/ to the practice exam artifact"'
            Write-Host 'Claude reads the artifact slug from .claude/CLAUDE.md and republishes every file in dist/.'
        }
        'clean' {
            if (Test-Path 'dist') { Remove-Item -Path 'dist' -Recurse -Force -ErrorAction Stop }
        }
    }
}
finally {
    # Leave the caller's session as it was: same folder, same EDITION.
    Pop-Location
    if ($null -eq $previousEdition) {
        Remove-Item -Path 'Env:EDITION' -ErrorAction SilentlyContinue
    }
    else {
        $env:EDITION = $previousEdition
    }
}
