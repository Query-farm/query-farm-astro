import test from 'node:test';
import assert from 'node:assert/strict';
import { compareDeploymentCosts } from '../src/lib/enterprise-cost.ts';
const cost = (extra={})=>({implementation:0,annualContract:0,monthlyRuntime:0,monthlySource:0,monthlyOther:0,monthlyOpsHours:0,...extra});
const scenario = (extra={})=>({queryFarm:cost(),alternative:cost(),loadedHourlyRate:100,months:36,monthlyAdditionalBenefit:0,...extra});

test('counts implementation once, contracts annually, and monthly source/runtime/labor on both sides',()=>{
  const result=compareDeploymentCosts(scenario({queryFarm:cost({implementation:10000,annualContract:12000,monthlyRuntime:500,monthlySource:100,monthlyOther:50,monthlyOpsHours:5}),alternative:cost({implementation:20000,annualContract:24000,monthlyRuntime:800,monthlySource:150,monthlyOther:100,monthlyOpsHours:10}),monthlyAdditionalBenefit:100}));
  assert.equal(result.queryFarm.monthly,2150);
  assert.equal(result.alternative.monthly,4050);
  assert.equal(result.queryFarm.total,87400);
  assert.equal(result.alternative.total,165800);
  assert.equal(result.costDifference,78400);
  assert.equal(result.netBenefit,82000);
  assert.equal(result.additionalBenefit,3600);
  assert.equal(result.annualOperatingDifference,22800);
  assert.ok(Math.abs(result.comparativeReturnPercent-93.82151029748284)<1e-9);
});
test('higher setup can pay back; payback is not clipped to the comparison horizon',()=>{
  const result=compareDeploymentCosts(scenario({queryFarm:cost({implementation:100000,monthlyRuntime:1000}),alternative:cost({implementation:10000,monthlyRuntime:5000}),months:12}));
  assert.equal(result.costDifference,-42000);
  assert.deepEqual(result.payback,{kind:'payback',months:22.5});
  assert.equal(result.queryFarmMonthlyCostCeiling,-2500);
});
test('initial advantage can erode and negative ROI remains visible',()=>{
  const result=compareDeploymentCosts(scenario({queryFarm:cost({implementation:10000,monthlyRuntime:5000}),alternative:cost({implementation:20000,monthlyRuntime:1000})}));
  assert.equal(result.costDifference,-134000);
  assert.ok(result.comparativeReturnPercent<0);
  assert.deepEqual(result.payback,{kind:'advantage-erodes',months:2.5});
});
test('does not invent payback where the more expensive setup has no monthly advantage',()=>{
  const result=compareDeploymentCosts(scenario({queryFarm:cost({implementation:20000,monthlyRuntime:2000}),alternative:cost({implementation:10000,monthlyRuntime:1000})}));
  assert.deepEqual(result.payback,{kind:'no-payback',months:null});
});
test('zero baselines return undefined percentages without infinity or NaN',()=>{
  const result=compareDeploymentCosts(scenario());
  assert.equal(result.comparativeReturnPercent,null);
  assert.equal(result.costReductionPercent,null);
  assert.deepEqual(result.payback,{kind:'no-extra-investment',months:null});
});
test('business benefits never alter the cost totals or cost-only ceiling',()=>{
  const input=scenario({queryFarm:cost({implementation:20000}),alternative:cost({implementation:10000}),months:12});
  const before=compareDeploymentCosts(input),after=compareDeploymentCosts({...input,monthlyAdditionalBenefit:1000});
  assert.equal(after.costDifference,before.costDifference);
  assert.equal(after.queryFarmMonthlyCostCeiling,before.queryFarmMonthlyCostCeiling);
  assert.equal(after.netBenefit,2000);
  assert.deepEqual(after.payback,{kind:'payback',months:10});
});
test('rejects missing, negative, non-finite and invalid-period inputs',()=>{
  for(const bad of [-1,NaN,Infinity,undefined])assert.throws(()=>compareDeploymentCosts(scenario({queryFarm:cost({monthlyRuntime:bad})})));
  for(const months of [0,-1,1.5,121,Infinity])assert.throws(()=>compareDeploymentCosts(scenario({months})));
  assert.throws(()=>compareDeploymentCosts(scenario({loadedHourlyRate:-1})));
  assert.throws(()=>compareDeploymentCosts(scenario({monthlyAdditionalBenefit:NaN})));
});
