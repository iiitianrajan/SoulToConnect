const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateSettlement } = require("../src/services/financial.service");
const {
  accountDescriptors,
  mergeLedgerLines,
  validateBalancedLines,
} = require("../src/services/ledger.service");

test("service settlement applies commission in integer minor units", () => {
  assert.deepEqual(calculateSettlement(500000, 1500), {
    grossMinor: 500000,
    commissionBps: 1500,
    commissionMinor: 75000,
    providerNetMinor: 425000,
  });
  assert.deepEqual(calculateSettlement(101, 1500), {
    grossMinor: 101,
    commissionBps: 1500,
    commissionMinor: 15,
    providerNetMinor: 86,
  });
});

test("settlement rejects unsafe amounts and commission rates", () => {
  assert.throws(() => calculateSettlement(12.5, 1500), /integer/);
  assert.throws(() => calculateSettlement(100, 10001), /basis points/);
});

test("ledger lines merge duplicate accounts and remain balanced", () => {
  const clearing = accountDescriptors.gatewayClearing("inr");
  const revenue = accountDescriptors.platformRevenue("INR");
  const lines = [
    { account: clearing, direction: "debit", amountMinor: 1000 },
    { account: revenue, direction: "credit", amountMinor: 600 },
    { account: revenue, direction: "credit", amountMinor: 400 },
  ];
  const merged = mergeLedgerLines(lines, "INR");
  assert.equal(merged.length, 2);
  assert.equal(merged.find((line) => line.direction === "credit").amountMinor, 1000);
  const balanced = validateBalancedLines(lines, "INR");
  assert.equal(balanced.totalDebitMinor, 1000);
  assert.equal(balanced.totalCreditMinor, 1000);
});

test("ledger validation rejects unbalanced transactions", () => {
  assert.throws(
    () => validateBalancedLines([
      { account: accountDescriptors.gatewayClearing("INR"), direction: "debit", amountMinor: 1000 },
      { account: accountDescriptors.platformRevenue("INR"), direction: "credit", amountMinor: 999 },
    ], "INR"),
    /Unbalanced ledger transaction/,
  );
});
