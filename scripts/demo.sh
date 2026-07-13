#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# demo.sh — End-to-end demo of the Neighborhood Library REST API
#
# Prerequisites: curl and jq installed, API running at localhost:8000
#   Start with: docker-compose up  OR  uvicorn app.main:app --reload
# ─────────────────────────────────────────────────────────────────────────────

BASE="http://localhost:8000"

echo ""
echo "═══════════════════════════════════════════════════════"
echo " Neighborhood Library API – Demo Script"
echo "═══════════════════════════════════════════════════════"

# ── 1. Create books ──────────────────────────────────────────────────────────
echo ""
echo "1. Creating books..."

BOOK1=$(curl -s -X POST "$BASE/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"The Great Gatsby","author":"F. Scott Fitzgerald","isbn":"9780743273565","genre":"Fiction","total_copies":3}')
BOOK1_ID=$(echo "$BOOK1" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "1")
echo "   Created: $(echo "$BOOK1" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['title'],' (id='+str(d['id'])+')')" 2>/dev/null)"

BOOK2=$(curl -s -X POST "$BASE/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"To Kill a Mockingbird","author":"Harper Lee","isbn":"9780061935466","genre":"Fiction","total_copies":2}')
BOOK2_ID=$(echo "$BOOK2" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "2")
echo "   Created: $(echo "$BOOK2" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['title'],' (id='+str(d['id'])+')')" 2>/dev/null)"

# ── 2. Register members ──────────────────────────────────────────────────────
echo ""
echo "2. Registering members..."

MEMBER1=$(curl -s -X POST "$BASE/members" \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice Smith","email":"alice@example.com","phone":"555-0101"}')
MEMBER1_ID=$(echo "$MEMBER1" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "1")
echo "   Registered: Alice Smith (id=$MEMBER1_ID)"

MEMBER2=$(curl -s -X POST "$BASE/members" \
  -H "Content-Type: application/json" \
  -d '{"name":"Bob Johnson","email":"bob@example.com","phone":"555-0202"}')
MEMBER2_ID=$(echo "$MEMBER2" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "2")
echo "   Registered: Bob Johnson (id=$MEMBER2_ID)"

# ── 3. List books ────────────────────────────────────────────────────────────
echo ""
echo "3. Listing all books..."
curl -s "$BASE/books" | python3 -c "
import sys, json
books = json.load(sys.stdin)
for b in books:
    print(f\"   [{b['id']}] {b['title']} by {b['author']} — {b['available_copies']}/{b['total_copies']} available\")
" 2>/dev/null

# ── 4. Borrow a book ─────────────────────────────────────────────────────────
echo ""
echo "4. Alice borrows The Great Gatsby..."
DUE=$(python3 -c "from datetime import datetime, timedelta; print((datetime.utcnow()+timedelta(days=14)).strftime('%Y-%m-%dT%H:%M:%SZ'))")
LOAN1=$(curl -s -X POST "$BASE/loans/borrow" \
  -H "Content-Type: application/json" \
  -d "{\"book_id\":$BOOK1_ID,\"member_id\":$MEMBER1_ID,\"due_date\":\"$DUE\"}")
LOAN1_ID=$(echo "$LOAN1" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "1")
echo "   Loan created (id=$LOAN1_ID), due: $DUE"

# ── 5. Bob borrows To Kill a Mockingbird ─────────────────────────────────────
echo ""
echo "5. Bob borrows To Kill a Mockingbird..."
LOAN2=$(curl -s -X POST "$BASE/loans/borrow" \
  -H "Content-Type: application/json" \
  -d "{\"book_id\":$BOOK2_ID,\"member_id\":$MEMBER2_ID,\"due_date\":\"$DUE\"}")
LOAN2_ID=$(echo "$LOAN2" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "2")
echo "   Loan created (id=$LOAN2_ID)"

# ── 6. View Alice's active loans ─────────────────────────────────────────────
echo ""
echo "6. Viewing Alice's current loans..."
curl -s "$BASE/members/$MEMBER1_ID/loans?active_only=true" | python3 -c "
import sys, json
loans = json.load(sys.stdin)
for l in loans:
    print(f\"   Book: {l['book']['title']}, Due: {l['due_date'][:10]}, Returned: {l['is_returned']}\")
" 2>/dev/null

# ── 7. Try duplicate borrow (should fail) ────────────────────────────────────
echo ""
echo "7. Alice tries to borrow The Great Gatsby again (expect error)..."
DUPE=$(curl -s -X POST "$BASE/loans/borrow" \
  -H "Content-Type: application/json" \
  -d "{\"book_id\":$BOOK1_ID,\"member_id\":$MEMBER1_ID,\"due_date\":\"$DUE\"}")
echo "   Response: $(echo "$DUPE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('detail','ok'))" 2>/dev/null)"

# ── 8. Search books ──────────────────────────────────────────────────────────
echo ""
echo "8. Searching books for 'gatsby'..."
curl -s "$BASE/books?search=gatsby" | python3 -c "
import sys, json
books = json.load(sys.stdin)
for b in books:
    print(f\"   [{b['id']}] {b['title']} — {b['available_copies']} available\")
" 2>/dev/null

# ── 9. Return the book ───────────────────────────────────────────────────────
echo ""
echo "9. Alice returns The Great Gatsby..."
RETURNED=$(curl -s -X PATCH "$BASE/loans/$LOAN1_ID/return")
echo "   is_returned: $(echo "$RETURNED" | python3 -c "import sys,json; print(json.load(sys.stdin)['is_returned'])" 2>/dev/null)"

# ── 10. List active loans ────────────────────────────────────────────────────
echo ""
echo "10. Active loans after return..."
curl -s "$BASE/loans?active_only=true" | python3 -c "
import sys, json
loans = json.load(sys.stdin)
print(f'   {len(loans)} active loan(s)')
for l in loans:
    print(f\"   {l['member']['name']} has '{l['book']['title']}'\")
" 2>/dev/null

echo ""
echo "═══════════════════════════════════════════════════════"
echo " Demo complete! Visit http://localhost:8000/docs for"
echo " the interactive Swagger UI."
echo "═══════════════════════════════════════════════════════"
echo ""
