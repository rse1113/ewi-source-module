# EWI Auth Testing Playbook

## Test User & Session Setup

```bash
mongosh --eval "
use('test_database');
var userId = 'test-user-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'test.user.' + Date.now() + '@example.com',
  name: 'Test User',
  picture: 'https://via.placeholder.com/150',
  subscription_tier: 'free',
  current_period_end: null,
  stripe_customer_id: null,
  created_at: new Date().toISOString()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
  created_at: new Date().toISOString()
});
print('USER_ID: ' + userId);
print('SESSION_TOKEN: ' + sessionToken);
"
```

## Paid Tier Test User (source / pro)

Use the same script but set `subscription_tier: 'source'` (or `'pro'`) and
`current_period_end: new Date(Date.now() + 30*24*60*60*1000).toISOString()`.

## Backend API Testing (Authorization header path)

```bash
# Auth me
curl -X GET "$REACT_APP_BACKEND_URL/api/auth/me" \
  -H "Authorization: Bearer $SESSION_TOKEN"

# Source search (tier-gated)
curl -X POST "$REACT_APP_BACKEND_URL/api/source/search" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SESSION_TOKEN" \
  -d '{"item_type":"blazer","price_min":200,"price_max":900,"fit":"tailored","style":"modern"}'

# Expected:
# Free tier -> results[0..1].locked=false, results[2..4].locked=true, score=null & rationale=null for locked
# Source/Pro -> all 5 unlocked with full score & rationale
```

## Browser Testing (cookie path)

```python
await page.context.add_cookies([{
    "name": "session_token",
    "value": "YOUR_SESSION_TOKEN",
    "domain": "your-app-domain.emergentagent.com",
    "path": "/",
    "httpOnly": True,
    "secure": True,
    "sameSite": "None",
}])
await page.goto("https://your-app-domain.emergentagent.com/source")
```

## Tier gating assertions

- Anonymous request (no cookie, no Authorization) → `tier: "free"`, `unlocked_count: 2`
- Authenticated free user → same
- Authenticated source/pro with future `current_period_end` → `unlocked_count: 5`
- Authenticated source/pro with past `current_period_end` → `unlocked_count: 2` (downgraded)

## Stripe checkout smoke (test mode)

```bash
curl -X POST "$REACT_APP_BACKEND_URL/api/payments/checkout" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SESSION_TOKEN" \
  -d '{"package_id":"source","origin_url":"https://your-app.com"}'
```

Expected: `{ url, session_id }` — url redirects to Stripe Checkout in test mode.

## Clean test data

```bash
mongosh --eval "
use('test_database');
db.users.deleteMany({email: /test\\.user\\./});
db.user_sessions.deleteMany({session_token: /test_session/});
db.payment_transactions.deleteMany({email: /test\\.user\\./});
"
```

## Success Indicators
- `/api/auth/me` returns user data (200) with valid session
- Free-tier `/api/source/search` returns 5 results with exactly 2 unlocked (score & rationale present) and 3 locked (score null, rationale null, locked true)
- Paid-tier returns 5 fully unlocked
- `/api/payments/checkout` returns a Stripe checkout URL
- Migration on `/api/auth/session` moves saved-sources/bookmarks from anonymous_user_id to new user_id
