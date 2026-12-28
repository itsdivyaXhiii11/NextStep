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
echo "Optional: Resend API key (press Enter to skip email sending)."
echo
read -r -p "Press Enter to continue..."

read -r -p "Supabase project URL (https://xxx.supabase.co): " SUPABASE_URL
read -r -p "Supabase anon key: " SUPABASE_ANON_KEY
read -r -p "Supabase service role key: " SUPABASE_SERVICE_ROLE_KEY
read -r -p "Resend API key (optional): " RESEND_API_KEY
RESEND_API_KEY=${RESEND_API_KEY:-skip_for_now}
read -r -p "Sender email address (e.g. you@gsss.edu): " RESEND_EMAIL
RESEND_EMAIL=${RESEND_EMAIL:-noreply@gsss.edu}
read -r -p "College address for PDF letterhead (optional): " COLLEGE_ADDRESS
COLLEGE_ADDRESS=${COLLEGE_ADDRESS:-KRS Road, Metagalli, Mysuru, Karnataka 570016}

echo
echo "Writing environment files..."

cat > backend/.env << EOF
SUPABASE_URL=${SUPABASE_URL}
SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
RESEND_API_KEY=${RESEND_API_KEY}
RESEND_FROM=GSSS NextStep <${RESEND_EMAIL}>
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
echo "  2. Run postgres/migrations/001_lor_activity.sql in the Supabase SQL Editor."
echo "  3. Create a public Supabase Storage bucket named nextstep-files."
echo
echo "Start the app:"
echo "  Terminal 1: cd backend && npm run dev"
echo "  Terminal 2: cd frontend && npm run dev"
echo "  Open http://localhost:5173"
echo
