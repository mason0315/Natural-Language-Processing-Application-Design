# Social Media Privacy Audit System - One-click Start Script

Write-Host "=======================================" -ForegroundColor Green
Write-Host "Social Media Privacy Audit System Backend" -ForegroundColor Green
Write-Host "=======================================" -ForegroundColor Green
Write-Host

# Activate virtual environment
Write-Host "[1/3] Activating virtual environment..." -ForegroundColor Cyan
try {
    & "venv\Scripts\Activate.ps1"
    Write-Host "Virtual environment activated successfully!" -ForegroundColor Green
    Write-Host
} catch {
    Write-Host "Error: Failed to activate virtual environment" -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}

# Install dependencies
Write-Host "[2/3] Installing dependencies..." -ForegroundColor Cyan
try {
    pip install -r requirements.txt --index-url https://pypi.org/simple/
    Write-Host "Dependencies installed successfully!" -ForegroundColor Green
    Write-Host
} catch {
    Write-Host "Error: Failed to install dependencies" -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}

# Start backend server
Write-Host "[3/3] Starting backend server..." -ForegroundColor Cyan
Write-Host "Server will run on http://localhost:8000" -ForegroundColor Yellow
Write-Host "API documentation: http://localhost:8000/docs" -ForegroundColor Yellow
Write-Host
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host "=======================================" -ForegroundColor Green
Write-Host

try {
    uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
} catch {
    Write-Host "Error: Failed to start server" -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}
