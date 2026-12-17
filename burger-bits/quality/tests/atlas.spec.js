const path = require('node:path');
const { test, expect } = require('./fixtures');
const {root} = require('../server');
test('11 Paris pins, destination links and local distance sorting',async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition:ok=>ok({coords:{latitude:48.8674,longitude:2.364,accuracy:25}})
    }});
  });
  await page.goto('/atlas.html?lang=nl#near');
  await expect(page.locator('#nr-list option')).toHaveCount(11);
  await page.locator('#nr-list').selectOption({index:0});
  await expect(page.locator('#nr-google')).toHaveAttribute('href',/destination_place_id=/);
  await expect(page.locator('#nr-apple')).toHaveAttribute('href',/maps\.apple\.com/);
  await expect(page.locator('#nr-waze')).toHaveAttribute('href',/waze\.com/);
  await expect(page.locator('#nr-osm')).toHaveAttribute('href',/openstreetmap\.org/);
  await expect(page.locator('#nr-amap')).toHaveAttribute('href',/uri\.amap\.com\/navigation/);
  await page.locator('#nr-go').click();
  await expect(page.locator('#nr-street')).toContainText('République');
  await expect(page.locator('#nr-distance')).not.toBeEmpty();
  for(const a of await page.locator('#near a').all())expect(await a.getAttribute('href')).not.toContain('48.8674');
});
test('atlas groups verified activity, renders the map and exports without publishing', async ({page})=>{
  const site='https://burger-bits.test';
  await page.route(site+'/atlas.html',route=>route.fulfill({path:path.join(root,'atlas.html'),contentType:'text/html; charset=utf-8'}));
  await page.route('https://burger-stats.lithenoodle8.chatgpt.site/api/atlas',route=>route.fulfill({
    headers:{'Access-Control-Allow-Origin':site},
    json:{unique:2,total:262144,claims:3,today:2,distribution:[{slot:127,amount:1},{slot:0,amount:1}],countries:[{country:'FR',amount:2},{country:'US',amount:1}]}
  }));
  await page.goto(site+'/atlas.html');
  await expect(page.locator('#ranks span')).toHaveCount(2);
  await expect(page.locator('#remaining')).toHaveText('262,142');
  await expect(page.locator('#heat button')).toHaveCount(128);
  await page.locator('#heat button').last().click();
  await expect(page.locator('#info')).toContainText('1 / 1');
  await expect(page.locator('#png')).toBeEnabled();
  expect(await page.locator('#world').evaluate(c=>c.toDataURL().length)).toBeGreaterThan(2000);
});
test('Genghis Gabe has four serving styles, six locales and a separate counter-free page',async({page})=>{
  for(const lang of ['en','ar','ru','nl','fr','zh']){
    await page.goto('/genghis.html?lang='+lang+'#rice');
    await expect(page.locator('h1')).toContainText('Genghis Gabe');
    await expect(page.locator('.tabs button').last()).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.tabs button')).toHaveCount(4);
    await expect(page.locator('#claim')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
    await page.locator('.tabs button').first().click();
    await expect(page.locator('.tabs button').first()).toHaveAttribute('aria-pressed','true');
  }
});

