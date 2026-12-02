-- Keep platform names already used by publications, but do not insert defaults
-- into a database that has no publications yet.
CREATE TABLE "Platform" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Platform_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Platform_normalizedName_key" ON "Platform"("normalizedName");

INSERT INTO "Platform" ("name", "normalizedName")
SELECT DISTINCT ON (regexp_replace(lower(btrim("namePlatform")), '[[:space:]]+', ' ', 'g'))
    btrim("namePlatform"),
    regexp_replace(lower(btrim("namePlatform")), '[[:space:]]+', ' ', 'g')
FROM "Publication"
ORDER BY
    regexp_replace(lower(btrim("namePlatform")), '[[:space:]]+', ' ', 'g'),
    btrim("namePlatform");

ALTER TABLE "Publication" ADD COLUMN "platformId" INTEGER;

UPDATE "Publication" AS publication
SET "platformId" = platform."id"
FROM "Platform" AS platform
WHERE platform."normalizedName" = regexp_replace(
    lower(btrim(publication."namePlatform")),
    '[[:space:]]+',
    ' ',
    'g'
);

ALTER TABLE "Publication" ALTER COLUMN "platformId" SET NOT NULL;
ALTER TABLE "Publication" DROP COLUMN "namePlatform";

ALTER TABLE "Publication"
ADD CONSTRAINT "Publication_platformId_fkey"
FOREIGN KEY ("platformId") REFERENCES "Platform"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
