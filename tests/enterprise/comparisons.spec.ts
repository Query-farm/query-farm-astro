import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('comparisons have source links, canonical metadata and a path to the cost case',async({page,request})=>{
  for(const name of ['starburst','databricks']){
    await page.goto(`/enterprise/compare/${name}/`);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',`https://query.farm/enterprise/compare/${name}/`);
    await expect(page.locator('.comparison-row')).toHaveCount(8);
    expect(await page.locator('.comparison-evidence a[href^="https:"]').count()).toBeGreaterThan(7);
    await expect(page.getByRole('link',{name:'Compare costs for your workload',exact:true})).toHaveAttribute('href','/enterprise/cost/');
    const urls=await page.locator('main a[href^="/"]').evaluateAll(links=>[...new Set(links.map(link=>link.getAttribute('href')!.split('#')[0]))]);
    for(const url of urls)expect((await request.get(url)).status(),url).toBe(200);
  }
});

test('cost calculator handles unknowns, a losing case, benefit separation and local export',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const submissions:string[]=[];page.on('request',request=>{if(request.method()==='POST')submissions.push(request.url());});
  await page.goto('/enterprise/cost/');
  await expect(page.locator('[data-cost-output]')).toBeHidden();
  await expect(page.getByRole('button',{name:'Download assumptions & results'})).toBeDisabled();
  await page.getByRole('button',{name:'Calculate the comparison',exact:true}).click();
  await expect(page.locator('[data-cost-output]')).toBeHidden();
  await page.locator('[name="loadedHourlyRate"]').fill('100');
  for(const side of ['queryFarm','alternative']){
    for(const field of ['implementation','annualContract','monthlyRuntime','monthlySource','monthlyOther','monthlyOpsHours'])await page.locator(`[name="${side}.${field}"]`).fill('0');
  }
  await page.locator('[name="queryFarm.implementation"]').fill('20000');
  await page.locator('[name="queryFarm.monthlyRuntime"]').fill('2000');
  await page.locator('[name="alternative.implementation"]').fill('10000');
  await page.locator('[name="alternative.monthlyRuntime"]').fill('1000');
  await page.getByRole('button',{name:'Calculate the comparison',exact:true}).click();
  await expect(page.locator('[data-difference-label]')).toHaveText('Higher cost with Query Farm');
  await expect(page.locator('[data-difference]')).toHaveText('$46,000');
  await expect(page.locator('[data-payback]')).toHaveText('No payback');
  await page.locator('.cost-benefit summary').click();
  await page.locator('[name="monthlyAdditionalBenefit"]').fill('2000');
  await expect(page.locator('[data-difference]')).toHaveText('$46,000');
  await expect(page.locator('[data-return]')).toHaveText('28.3%');
  await expect(page.locator('[data-payback]')).toHaveText('10.0 months');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download assumptions & results'}).click()]);
  const data=JSON.parse(await readFile((await download.path())!,'utf8'));
  expect(data.inputs.monthlyAdditionalBenefit).toBe(2000);
  expect(data.results.costDifference).toBe(-46000);
  expect(data.results.netBenefit).toBe(26000);
  await download.delete();
  await page.locator('[name="queryFarm.monthlyRuntime"]').fill('');
  await expect(page.locator('[data-cost-output]')).toBeHidden();
  await expect(page.getByRole('button',{name:'Download assumptions & results'})).toBeDisabled();
  expect(submissions).toEqual([]);expect(errors).toEqual([]);
});

test('comparison pages keep the content width and fixed navigation on small screens',async({page})=>{
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:1000});
    const heights:number[]=[];
    for(const route of ['/enterprise/compare/','/enterprise/compare/starburst/','/enterprise/compare/databricks/','/enterprise/cost/']){
      await page.goto(route);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${route} at ${width}`).toBe(true);
      heights.push(await page.locator('[data-section-subnav]').evaluate(node=>node.getBoundingClientRect().height));
      await expect(page.locator('h1')).toBeVisible();
    }
    expect(new Set(heights).size).toBe(1);
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto('/enterprise/compare/starburst/');
  await page.getByLabel('Explore Enterprise',{exact:true}).click();
  await page.locator('.compact-panel').getByRole('link',{name:'Cost & ROI',exact:true}).click();
  await expect(page).toHaveURL(/\/enterprise\/cost\/$/);
});
