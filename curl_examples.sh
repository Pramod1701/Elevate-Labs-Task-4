#!/usr/bin/env bash
# Run the API first:  python app.py
BASE=http://127.0.0.1:5000

echo "--- GET all users";   curl -s $BASE/api/users
echo; echo "--- GET user 1";   curl -s $BASE/api/users/1
echo; echo "--- POST new user"
curl -s -X POST $BASE/api/users -H "Content-Type: application/json" \
  -d '{"name":"Ravi Kumar","email":"ravi@example.com","role":"mentor","age":27}'
echo; echo "--- PUT update user 2"
curl -s -X PUT $BASE/api/users/2 -H "Content-Type: application/json" \
  -d '{"name":"Kiran Patel","email":"kiran.patel@example.com","role":"developer","age":21}'
echo; echo "--- DELETE user 3"; curl -s -X DELETE $BASE/api/users/3
echo; echo "--- GET missing user (404)"; curl -s -i $BASE/api/users/999 | head -n 1
echo
