#!/bin/bash

echo "Starting AI Chinese Chess Game..."
echo

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is not installed"
    echo "Please install Python 3.8+ from https://python.org"
    exit 1
fi

# Check if we're in the correct directory
if [ ! -f "backend/main.py" ]; then
    echo "Error: Please run this script from the ai-chinese-chess directory"
    exit 1
fi

# Install dependencies if requirements.txt exists
if [ -f "requirements.txt" ]; then
    echo "Installing dependencies..."
    pip3 install -r requirements.txt
    if [ $? -ne 0 ]; then
        echo "Error: Failed to install dependencies"
        exit 1
    fi
    echo
fi

# Start the FastAPI server
echo "Starting server on http://localhost:8000"
echo "Press Ctrl+C to stop the server"
echo

python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload