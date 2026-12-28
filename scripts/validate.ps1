$ErrorActionPreference = 'Stop'
$containerName = 'connectiq-validation'
$root = Split-Path -Parent $PSScriptRoot

try {
    docker run --name $containerName -e POSTGRES_PASSWORD=connectiq -e POSTGRES_DB=connectiq -d postgres:16-alpine | Out-Null
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        $logs = docker logs $containerName 2>&1 | Out-String
        $initComplete = $logs.Contains('PostgreSQL init process complete; ready for start up.')
        if ($initComplete) {
            docker exec $containerName pg_isready -U postgres -d connectiq | Out-Null
            if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'PostgreSQL container did not finish initialization and become ready.' }

    foreach ($file in @('schema/01_schema.sql', 'data/02_seed.sql')) {
        Get-Content (Join-Path $root $file) -Raw | docker exec -i $containerName psql -v ON_ERROR_STOP=1 -U postgres -d connectiq
        if ($LASTEXITCODE -ne 0) { throw "Failed: $file" }
    }
    Get-Content (Join-Path $root 'queries/03_business_queries.sql') -Raw | docker exec -i $containerName psql -v ON_ERROR_STOP=1 -U postgres -d connectiq | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Business query script failed.' }
    Get-Content (Join-Path $root 'optimization/04_explain.sql') -Raw | docker exec -i $containerName psql -v ON_ERROR_STOP=1 -U postgres -d connectiq | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'EXPLAIN script failed.' }
    $assertions = @'
DO $$ BEGIN
  IF (SELECT count(*) FROM users) <> 520 THEN RAISE EXCEPTION 'user count mismatch'; END IF;
  IF (SELECT count(*) FROM skills) <> 36 THEN RAISE EXCEPTION 'skill count mismatch'; END IF;
  IF (SELECT count(*) FROM user_skills) <> 1560 THEN RAISE EXCEPTION 'user skill count mismatch'; END IF;
  IF (SELECT count(*) FROM mentorship_requests) <> 260 THEN RAISE EXCEPTION 'request count mismatch'; END IF;
  IF (SELECT count(*) FROM connections) <> 390 THEN RAISE EXCEPTION 'connection count mismatch'; END IF;
  IF NOT EXISTS (SELECT 1 FROM find_skill_matches(1, 1, 3)) THEN RAISE EXCEPTION 'matching returned no candidates'; END IF;
  IF (SELECT count(*) FROM v_skill_demand) <> 36 THEN RAISE EXCEPTION 'view count mismatch'; END IF;
END $$;
SELECT 'ConnectIQ validation passed' AS result;
'@
    $assertions | docker exec -i $containerName psql -v ON_ERROR_STOP=1 -U postgres -d connectiq
    if ($LASTEXITCODE -ne 0) { throw 'SQL validation assertions failed.' }
}
finally {
    docker rm -f $containerName 2>$null | Out-Null
}
