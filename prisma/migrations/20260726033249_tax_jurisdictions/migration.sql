/*
  Warnings:

  - You are about to drop the column `taxAmount` on the `Invoice` table. All the data in the column will be lost.
  - You are about to drop the column `taxRate` on the `Invoice` table. All the data in the column will be lost.
  - You are about to drop the `TaxSettings` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "taxJurisdictionId" TEXT;

-- AlterTable
ALTER TABLE "Invoice" DROP COLUMN "taxAmount",
DROP COLUMN "taxRate",
ADD COLUMN     "countyTaxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "countyTaxRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
ADD COLUMN     "stateTaxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "stateTaxRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
ADD COLUMN     "taxCounty" TEXT,
ADD COLUMN     "taxState" TEXT;

-- DropTable
DROP TABLE "TaxSettings";

-- CreateTable
CREATE TABLE "TaxJurisdiction" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "county" TEXT,
    "stateRate" DECIMAL(6,3) NOT NULL,
    "countyRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxJurisdiction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaxJurisdiction_state_county_key" ON "TaxJurisdiction"("state", "county");

-- CreateIndex
CREATE INDEX "Customer_taxJurisdictionId_idx" ON "Customer"("taxJurisdictionId");

-- CreateIndex
CREATE INDEX "Invoice_taxState_taxCounty_idx" ON "Invoice"("taxState", "taxCounty");

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_taxJurisdictionId_fkey" FOREIGN KEY ("taxJurisdictionId") REFERENCES "TaxJurisdiction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
