#!/bin/bash
# Run this script to push code to the new GitHub repository.
# GITHUB_TOKEN must be set in environment (already configured in Replit Secrets).

set -e

NEW_REPO="https://vvsrinath:${GITHUB_TOKEN}@github.com/vvsrinath/Inspectra-AI-Version-0.002-privet--Replit-co-develop.git"

echo "Updating remote origin to new repository..."
git remote set-url origin "$NEW_REPO"

echo "Pushing to main..."
git push -u origin main

echo ""
echo "Done! Code is now at:"
echo "https://github.com/vvsrinath/Inspectra-AI-Version-0.002-privet--Replit-co-develop"
