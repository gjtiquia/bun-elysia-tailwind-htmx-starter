-- Replacing Counter could break views or triggers on other tables.
SELECT 'Review counter dependencies: ' || name AS reason
FROM sqlite_schema
WHERE type IN ('trigger', 'view') AND sql LIKE '%counter%'
UNION ALL
-- Dropping a referenced parent can cascade into a different table.
SELECT 'Review counter dependencies: ' || m.name
FROM sqlite_schema m, pragma_foreign_key_list(m.name) fk
WHERE m.type = 'table' AND fk."table" COLLATE NOCASE IN ('counter', 'counter_next')
UNION ALL
-- An old writer may have changed just the text since the last batch.
SELECT 'Missing or inconsistent count at id ' || id
FROM counter
WHERE typeof(countInteger) != 'integer'
   OR countInteger NOT BETWEEN 0 AND 9007199254740991
   OR CAST(countInteger AS TEXT) IS NOT count
LIMIT 1;
