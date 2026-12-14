-- Convert ScaleLevel enum columns to INTEGER (1-9) preserving existing data
ALTER TABLE "EvaluationResponse"
  ALTER COLUMN "importance" TYPE INTEGER USING (
    CASE "importance"::text
      WHEN 'HIGH' THEN 8
      WHEN 'MEDIUM' THEN 5
      WHEN 'LOW' THEN 2
      ELSE 5
    END
  ),
  ALTER COLUMN "governability" TYPE INTEGER USING (
    CASE "governability"::text
      WHEN 'HIGH' THEN 8
      WHEN 'MEDIUM' THEN 5
      WHEN 'LOW' THEN 2
      ELSE 5
    END
  );
