export type DeploymentCost = {
  implementation: number;
  annualContract: number;
  monthlyRuntime: number;
  monthlySource: number;
  monthlyOther: number;
  monthlyOpsHours: number;
};
export type CostInputs = {
  queryFarm: DeploymentCost;
  alternative: DeploymentCost;
  loadedHourlyRate: number;
  months: number;
  monthlyAdditionalBenefit: number;
};
export type Payback = { kind:'payback'|'no-payback'|'no-extra-investment'|'advantage-erodes'|'higher-running-cost'; months: number | null };

export function compareDeploymentCosts(input: CostInputs) {
  for (const group of [input.queryFarm, input.alternative]) {
    for (const key of ['implementation','annualContract','monthlyRuntime','monthlySource','monthlyOther','monthlyOpsHours'] as const) {
      if (!Number.isFinite(group[key]) || group[key] < 0) throw new Error(`Invalid cost: ${key}`);
    }
  }
  for (const value of [input.loadedHourlyRate,input.monthlyAdditionalBenefit]) {
    if (!Number.isFinite(value) || value < 0) throw new Error('Costs and benefits must be finite and nonnegative.');
  }
  if (!Number.isInteger(input.months) || input.months < 1 || input.months > 120) throw new Error('Choose a horizon from 1 to 120 months.');
  const calculate = (cost: DeploymentCost) => {
    const monthlyLabor = cost.monthlyOpsHours * input.loadedHourlyRate;
    const monthly = cost.annualContract / 12 + cost.monthlyRuntime + cost.monthlySource + cost.monthlyOther + monthlyLabor;
    return { monthly, monthlyLabor, total: cost.implementation + input.months * monthly };
  };
  const queryFarm = calculate(input.queryFarm), alternative = calculate(input.alternative);
  const costDifference = alternative.total - queryFarm.total;
  const additionalBenefit = input.months * input.monthlyAdditionalBenefit;
  const netBenefit = costDifference + additionalBenefit;
  const additionalUpfront = input.queryFarm.implementation - input.alternative.implementation;
  const monthlyNetAdvantage = alternative.monthly - queryFarm.monthly + input.monthlyAdditionalBenefit;
  let payback: Payback;
  if (additionalUpfront > 0) payback = monthlyNetAdvantage > 0 ? {kind:'payback',months:additionalUpfront/monthlyNetAdvantage} : {kind:'no-payback',months:null};
  else if (monthlyNetAdvantage >= 0) payback = {kind:'no-extra-investment',months:null};
  else if (additionalUpfront < 0) payback = {kind:'advantage-erodes',months:additionalUpfront/monthlyNetAdvantage};
  else payback = {kind:'higher-running-cost',months:null};
  const result = {
    queryFarm, alternative, costDifference, additionalBenefit, netBenefit,
    annualOperatingDifference:12*(alternative.monthly-queryFarm.monthly),
    costReductionPercent:alternative.total>0 ? costDifference/alternative.total*100 : null,
    comparativeReturnPercent:queryFarm.total>0 ? netBenefit/queryFarm.total*100 : null,
    queryFarmMonthlyCostCeiling:alternative.monthly+(input.alternative.implementation-input.queryFarm.implementation)/input.months,
    payback,
  };
  for (const value of [queryFarm.total,alternative.total,netBenefit,result.queryFarmMonthlyCostCeiling]) {
    if (!Number.isFinite(value)) throw new Error('The supplied values are too large to calculate.');
  }
  return result;
}
