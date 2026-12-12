# API examples (curl)

Use these to validate API responses by hand. Start the API first (`npm run dev --prefix server`). The commands assume a Unix shell. `jq` is optional and only used to pick values out of responses.

```bash
API=http://localhost:5000/api
```

## Health

```bash
curl -s $API/health
# 200 {"status":"ok","database":"connected","uptimeSeconds":12}
```

## Create an incident

```bash
curl -s -X POST $API/incidents \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Checkout API returning 502",
    "description": "Spike of 502s after the 14:00 deploy",
    "service": "  Payments-API ",
    "severity": "SEV1",
    "reporter": "ravi",
    "assignee": "maya",
    "tags": ["Deploy", "payments", "deploy"]
  }'
# 201: service becomes "payments-api", tags become ["deploy","payments"],
# status is "open" and the timeline has one "created" entry.
```

Save the id for the next commands:

```bash
ID=$(curl -s -X POST $API/incidents -H 'Content-Type: application/json' \
  -d '{"title":"Login latency above 3s","service":"auth","severity":"SEV2","reporter":"ana"}' | jq -r .id)
echo $ID
```

### Validation error (400)

```bash
curl -s -X POST $API/incidents -H 'Content-Type: application/json' \
  -d '{"title":"ab","severity":"SEV9"}'
# 400 {"error":{"message":"Validation failed","details":[
#   {"field":"title","message":"Title must be at least 3 characters"},
#   {"field":"service","message":"Service is required"},
#   {"field":"severity","message":"Severity must be one of SEV1, SEV2, SEV3, SEV4"},
#   {"field":"reporter","message":"Reporter is required"}]}}
```

### Malformed JSON (400)

```bash
curl -s -X POST $API/incidents -H 'Content-Type: application/json' -d '{"title": '
# 400 {"error":{"message":"Malformed JSON in request body"}}
```

## List, filter, search, sort, paginate

```bash
curl -s "$API/incidents"                                   # newest first, 10 per page
curl -s "$API/incidents?status=open&severity=SEV1"         # filters combine with AND
curl -s "$API/incidents?service=AUTH"                      # service is matched lowercase
curl -s "$API/incidents?assignee=Maya"                     # case-insensitive exact match
curl -s "$API/incidents?q=latency"                         # search title, description, service
curl -s "$API/incidents?q=$(printf %s '(v2)' | jq -sRr @uri)"  # regex characters are literal
curl -s "$API/incidents?sort=severity&limit=5&page=2"      # SEV1 first, page 2 of 5 per page
# 200 {"data":[...],"meta":{"page":2,"limit":5,"total":12,"totalPages":3}}

curl -s "$API/incidents?limit=100&sort=random"
# 400: limit must be <= 50, sort must be newest | oldest | severity | updated
```

## Get one incident

```bash
curl -s $API/incidents/$ID                          # 200 with timeline and postmortem
curl -s $API/incidents/64b7f0c2a1b2c3d4e5f60718     # 404 {"error":{"message":"Incident not found"}}
curl -s $API/incidents/not-an-id                    # 400 Invalid incident id
```

## Update fields and status

```bash
# Allowed transition, adds a "status" timeline entry
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' \
  -d '{"status":"investigating","author":"ana"}'

# Severity and assignee changes each add a timeline entry
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' \
  -d '{"severity":"SEV1","assignee":"maya","author":"ana"}'

# Illegal transition (investigating -> open)
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' \
  -d '{"status":"open"}'
# 409 {"error":{"message":"Cannot change status from investigating to open"}}

# Nothing to update
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' -d '{"author":"ana"}'
# 400 Provide at least one field to update
```

## Add a note

```bash
curl -s -X POST $API/incidents/$ID/notes -H 'Content-Type: application/json' \
  -d '{"message":"Scaled token service to 8 replicas","author":"maya"}'
# 201 with the note as the last timeline entry
```

## Postmortem

```bash
# Rejected while not resolved
curl -s -X PUT $API/incidents/$ID/postmortem -H 'Content-Type: application/json' \
  -d '{"rootCause":"CPU saturation"}'
# 409 {"error":{"message":"A postmortem can only be written for a resolved incident"}}

# Resolve: sets resolvedAt and durationMs
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' \
  -d '{"status":"resolved","author":"maya"}' | jq '{status, resolvedAt, durationMs}'

# Now it is accepted
curl -s -X PUT $API/incidents/$ID/postmortem -H 'Content-Type: application/json' \
  -d '{
    "rootCause": "Token service CPU saturated after a traffic spike",
    "impact": "Logins took 3s or more for 40 minutes in eu-west-1",
    "resolution": "Scaled out and added an autoscaling rule",
    "actionItems": [
      {"text": "Alert on token service CPU above 80%"},
      {"text": "Load test login flow", "done": true}
    ],
    "author": "maya"
  }'
# 200 with postmortem.updatedAt set and a "postmortem" timeline entry

# Reopen: clears resolvedAt and durationMs
curl -s -X PATCH $API/incidents/$ID -H 'Content-Type: application/json' \
  -d '{"status":"investigating"}' | jq '{status, resolvedAt, durationMs}'
```

## Stats

```bash
curl -s $API/stats
# 200 {
#   "total": 13, "active": 6,
#   "byStatus": {"open":2,"investigating":3,"mitigated":1,"resolved":7},
#   "activeBySeverity": {"SEV1":2,"SEV2":2,"SEV3":1,"SEV4":1},
#   "mttrMs": 22268571, "resolvedCount": 7,
#   "openedLast7Days": [{"date":"2026-12-06","count":1}, ... 7 entries, oldest first]
# }
```

## Delete

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/incidents/$ID   # 204
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/incidents/$ID   # 404
```

## Unknown route

```bash
curl -s $API/does-not-exist
# 404 {"error":{"message":"Route not found: GET /api/does-not-exist"}}
```
