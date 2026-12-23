<#
.SYNOPSIS
    CCAR-F practice exam commands for Windows, the equivalent of the Makefile.

.DESCRIPTION
    Runs the same commands as `make` does on macOS and Linux. Run it with no
    arguments to list them. Needs Node.js 22 or later; nothing to install.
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
    [ValidateSet('help', 'serve', 'build', 'validate', 'check', 'stats', 'gaps', 'test', 'import', 'mindmap', 'new-edition', 'publish', 'clean')]
    [string]$Command = 'help',

    # The year for new-edition, for example 2027.
    [Parameter(Position = 1)]
    [string]$Year,

    # The exam edition, a folder under exam/. Defaults to $env:EDITION, then the newest edition.
    [string]$Edition = $env:EDITION,

    # The port for serve. Defaults to $env:PORT, then 8080.
    [int]$Port = $(if ($env:PORT) { [int]$env:PORT } else { 8080 }),

    # The Node.js executable. Defaults to $env:NODE, then node.
    [string]$Node = $(if ($env:NODE) { $env:NODE } else { 'node' })
)

Set-StrictMode -Version 3.0

# Same names, order and wording as the Makefile's ## comments.
$Commands = [ordered]@{
    'help'        = 'List the commands'
    'serve'       = 'Build, then run the app at http://localhost:8080 (-Port 8091 to change)'
    'build'       = 'Assemble dist/ (app, question bank, study guide) for the edition'
    'validate'    = 'Check the question bank; errors fail, warnings advise'
    'check'       = 'Tests plus strict validation (warnings fail too), before publishing'
    'stats'       = 'Coverage per domain, task and scenario, and unique mocks available'
    'gaps'        = 'Questions still needed, per task and scenario'
    'test'        = 'Unit tests for selection, scoring, option shuffling and the mind map'
    'import'      = 'Re-import the community practice exam markdown (keeps edited questions)'
    'mindmap'     = 'Regenerate the Mermaid mind map and its SVG from docs/mindmap/ccar-f-mindmap.puml'
    'new-edition' = "Start next year's bank: .\make.ps1 new-edition -Year 2027"
    'publish'     = 'Build, then show how to publish dist/ as a Claude artifact'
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
    Write-Host "Options: -Edition $shown  -Port $Port  -Year <year> (for new-edition)"
}

function Assert-Node {
    if (-not (Get-Command $Node -ErrorAction SilentlyContinue)) {
        Write-Host 'Node.js was not found. Install Node.js 22 or later from https://nodejs.org, then open a new terminal.' -ForegroundColor Red
        exit 1
    }
    $version = (& $Node --version) -replace '^v', ''
    $major = 0
    if (-not [int]::TryParse(($version -split '\.')[0], [ref]$major) -or $major -lt 22) {
        Write-Host "Node.js 22 or later is required, but '$Node' reports version $version." -ForegroundColor Red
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

function Invoke-Test {
    $files = @(Get-ChildItem -Path 'tests' -Filter '*.test.mjs' | Sort-Object Name | ForEach-Object { $_.FullName })
    Invoke-Node '--test' $files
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
        'check' {
            Invoke-Test
            Invoke-Validate '--strict'
        }
        'stats' { Invoke-Node 'scripts/stats.mjs' }
        'gaps' { Invoke-Node 'scripts/stats.mjs' '--gaps' }
        'test' { Invoke-Test }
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
