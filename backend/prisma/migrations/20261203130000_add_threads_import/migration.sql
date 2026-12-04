ALTER TABLE "Publication"
ADD COLUMN "externalId" TEXT,
ADD COLUMN "permalink" TEXT,
ADD COLUMN "mediaType" TEXT,
ADD COLUMN "mediaUrl" TEXT,
ADD COLUMN "isReply" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "replyRootExternalId" TEXT,
ADD COLUMN "replyParentExternalId" TEXT,
ADD COLUMN "socialConnectionId" INTEGER;

CREATE UNIQUE INDEX "Publication_platformId_externalId_key"
ON "Publication"("platformId", "externalId");
CREATE INDEX "Publication_socialConnectionId_idx"
ON "Publication"("socialConnectionId");

ALTER TABLE "StatisticalMeasurement"
ADD COLUMN "quotes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "shares" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL',
ADD COLUMN "availableMetrics" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "StatisticalMeasurement"
SET "availableMetrics" = ARRAY['views', 'likes', 'comments', 'reposts']::TEXT[];

CREATE TABLE "SocialConnection" (
    "id" SERIAL NOT NULL,
    "platformId" INTEGER NOT NULL,
    "providerUserId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "encryptedAccessToken" TEXT NOT NULL,
    "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialConnection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialConnection_platformId_providerUserId_key"
ON "SocialConnection"("platformId", "providerUserId");

CREATE TABLE "OAuthState" (
    "id" SERIAL NOT NULL,
    "provider" TEXT NOT NULL,
    "stateHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OAuthState_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OAuthState_stateHash_key" ON "OAuthState"("stateHash");
CREATE INDEX "OAuthState_provider_expiresAt_idx"
ON "OAuthState"("provider", "expiresAt");

ALTER TABLE "Publication"
ADD CONSTRAINT "Publication_socialConnectionId_fkey"
FOREIGN KEY ("socialConnectionId") REFERENCES "SocialConnection"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "SocialConnection"
ADD CONSTRAINT "SocialConnection_platformId_fkey"
FOREIGN KEY ("platformId") REFERENCES "Platform"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
