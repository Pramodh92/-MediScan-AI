# ── MediScan AI — Lambda Packaging Script ───────────────────────────────────
# Run this script from c:\Projects\AWS AI to create the Lambda deployment zip.
#
# Since we now use Amazon Textract (managed service) instead of PyMuPDF,
# NO Lambda layer is required. boto3 is already built into the Lambda runtime.
#
# Usage:  .\package_lambda.ps1
# ────────────────────────────────────────────────────────────────────────────

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  MediScan AI — Lambda Packager" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Using Amazon Textract for OCR" -ForegroundColor Gray
Write-Host "  No Lambda layer required!" -ForegroundColor Green
Write-Host ""

# ── Create the Lambda function zip ───────────────────────────────────────────
Write-Host "[1/1] Creating lambda_package.zip ..." -ForegroundColor Yellow

if (Test-Path "lambda_package.zip") { Remove-Item "lambda_package.zip" }
Compress-Archive -Path "lambda_function.py" -DestinationPath "lambda_package.zip"

Write-Host "      lambda_package.zip created." -ForegroundColor Green
Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  Done! Upload this file to AWS:" -ForegroundColor Cyan
Write-Host ""
Write-Host "  lambda_package.zip  -> Lambda function code" -ForegroundColor White
Write-Host ""
Write-Host "  See AWS_deployment.md Step 7b" -ForegroundColor Gray
Write-Host "  (No layer upload needed)" -ForegroundColor Gray
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

