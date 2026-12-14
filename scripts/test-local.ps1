param([string]$TestDirectory = 'dist/tests')

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    & npm run build --silent
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $testFiles = @(Get-ChildItem -LiteralPath $TestDirectory -Filter '*.test.js' -File -Recurse |
        Sort-Object FullName | Select-Object -ExpandProperty FullName)
    if ($testFiles.Count -eq 0) { throw "No test files found under $TestDirectory" }
    & node --test @testFiles
    $testExitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $testExitCode
