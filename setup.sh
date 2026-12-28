#!/usr/bin/env bash

# NextStep local setup script.
# Generates environment files and installs project dependencies.

set -e

NC='\033[0m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'

echo "NextStep local setup"
echo
echo "Required: Supabase project URL, anon key and service role key."
echo "Optional: Gmail API settings (press Enter to skip email sending)."
echo
read -r -p "Press Enter to continue..."

read -r -p "Supabase project URL (https://xxx.supabase.co): " SUPABASE_URL
read -r -p "Supabase anon key: " SUPABASE_ANON_KEY
read -r -p "Supabase service role key: " SUPABASE_SERVICE_ROLE_KEY
read -r -p "Sender Gmail address (optional): " GMAIL_SENDER
read -r -p "Google OAuth client ID (optional): " GOOGLE_CLIENT_ID
read -r -s -p "Google OAuth client secret (optional): " GOOGLE_CLIENT_SECRET
echo
read -r -s -p "Google refresh token (optional): " GOOGLE_REFRESH_TOKEN
echo
read -r -p "College address for PDF letterhead (optional): " COLLEGE_ADDRESS
COLLEGE_ADDRESS=${COLLEGE_ADDRESS:-KRS Road, Metagalli, Mysuru, Karnataka 570016}

echo
echo "Writing environment files..."

cat > backend/.env << EOF
SUPABASE_URL=${SUPABASE_URL}
SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
GMAIL_SENDER=${GMAIL_SENDER}
GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID}
GOOGLE_CLIENT_SECRET=${GOOGLE_CLIENT_SECRET}
GOOGLE_REFRESH_TOKEN=${GOOGLE_REFRESH_TOKEN}
FRONTEND_URL=http://localhost:5173
PORT=5000
NODE_ENV=development
COLLEGE_ADDRESS=${COLLEGE_ADDRESS}
EOF

cat > frontend/.env << EOF
VITE_SUPABASE_URL=${SUPABASE_URL}
VITE_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
VITE_API_URL=http://localhost:5000/api
EOF

echo
echo -e "${BLUE}Installing backend dependencies...${NC}"
cd backend && npm install && cd ..

echo -e "${BLUE}Installing frontend dependencies...${NC}"
cd frontend && npm install && cd ..

echo
echo -e "${GREEN}Setup complete.${NC}"
echo
echo "Before starting the app:"
echo "  1. Run postgres/init.sql in the Supabase SQL Editor."
echo "  2. Create a public Supabase Storage bucket named nextstep-files."
echo
echo "Start the app:"
echo "  Terminal 1: cd backend && npm run dev"
echo "  Terminal 2: cd frontend && npm run dev"
echo "  Open http://localhost:5173"
echo
