import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { C07_INCIDENTS, c07IncidentDetail, installC07Fixture } from "./c07-fixture";
import { installResQCityFixture } from "./fixtures";
import { installC05Fixture } from "./c05-fixture";
import { installC06Fixture } from "./c06-fixture";

const TABS = ["Event History", "Incident Archive", "Dispatch History", "Operator Audit"];
async function output(info: { outputPath: (...segments: string[]) => string }) {
 const directory = process.env.RESQCITY_C07_EVIDENCE_DIR ?? info.outputPath("c07"); await mkdir(directory, { recursive: true }); return directory;
}
for (const [width,height] of [[1920,1080],[1680,945],[1440,900],[1024,768]]) test(`C07 four read-only scopes remain aligned and accessible at ${width}`, async ({ page }, info) => {
 const out = await output(info); const errors: string[] = [], writes: string[] = []; page.on("pageerror", error => errors.push(error.message)); page.on("request", request => { if (request.url().includes("/api/") && !["GET","OPTIONS"].includes(request.method())) writes.push(request.url()); });
 await installC07Fixture(page); await page.goto("/history");
 await expect(page.getByRole("tab", { name: "Event History", exact: true })).toHaveAttribute("aria-selected", "true");
 const measurements = [];
  await page.setViewportSize({width,height});
  for (const tab of TABS) {
   await page.getByRole("tab",{name:tab,exact:true}).click();
   const records=page.getByRole("list",{name:"History records"}); await expect(records).toBeVisible();
   const inspector=page.getByTestId("history-inspector");
   if (tab!=="Event History") await expect(inspector.getByRole("list",{name:"Returned record timeline"})).toBeVisible();
   await expect(page.getByText("Loading selected record detail…",{exact:true})).toHaveCount(0);
   const data=await page.getByTestId("history-workspace").evaluate(el=>({overflow:document.documentElement.scrollWidth>innerWidth, workspace:el.getBoundingClientRect().toJSON(), register:el.querySelector('section[aria-label$=" register"]')!.getBoundingClientRect().toJSON(), inspector:el.querySelector('[data-testid="history-inspector"]')!.getBoundingClientRect().toJSON()}));
   expect(data.overflow).toBe(false);if(width>1120)expect(data.inspector.x).toBeGreaterThan(data.register.x+data.register.width-1);
   const axe=await new AxeBuilder({page}).include('[data-testid="history-workspace"]').analyze();expect(axe.violations).toEqual([]);
   measurements.push({width,height,tab,...data,axeViolations:axe.violations.length});
   await page.getByTestId("history-workspace").evaluate(el=>{el.scrollTop=0;});
   await page.screenshot({path:path.join(out,`${tab.toLowerCase().replaceAll(" ","-")}-${width}.png`)});
  }
 expect(writes).toEqual([]);expect(errors).toEqual([]);
 await writeFile(path.join(out,`responsive-accessibility-${width}.json`),JSON.stringify({measurements,writes,errors,fixtureOnly:true},null,2));
});

test("C07 search, roving tabs, repeated selection and audit source remain synchronized",async({page},info)=>{
 const out=await output(info);await installC07Fixture(page);await page.goto("/history");
 const eventTab=page.getByRole("tab",{name:"Event History",exact:true});await eventTab.focus();await page.keyboard.press("ArrowRight");
 await expect(page.getByRole("tab",{name:"Incident Archive",exact:true})).toBeFocused();
 const list=page.getByRole("list",{name:"History records"}), inspector=page.getByTestId("history-inspector");
 await expect(list.getByRole("listitem")).toHaveCount(11);
 await expect(inspector.getByRole("list",{name:"Returned record timeline"})).toBeVisible();
 await list.getByRole("button").first().click();await expect(page.getByText("Loading selected record detail…",{exact:true})).toHaveCount(0);
 await page.getByRole("searchbox").fill("SIM-INC-0117");await expect(list.getByRole("listitem")).toHaveCount(1);await expect(inspector).toContainText("SIM-INC-0117");
 await page.getByRole("searchbox").fill("no-such-record");await expect(inspector).toContainText("No record selected");await page.screenshot({path:path.join(out,"zero-search.png")});
 await page.getByRole("button",{name:"Reset",exact:true}).click();
 await page.getByRole("tab",{name:"Operator Audit",exact:true}).click();await expect(list.getByRole("listitem")).toHaveCount(2);await expect(list).not.toContainText("INCIDENT_OPENED");
 await page.getByRole("searchbox").fill("synthetic-c07-2");await expect(list.getByRole("listitem")).toHaveCount(1);await expect(inspector).toContainText("synthetic-c07-2");
 await page.getByRole("button",{name:"Reset",exact:true}).click();await page.getByRole("tab",{name:"Operator Audit",exact:true}).focus();await page.keyboard.press("Home");await expect(eventTab).toBeFocused();await page.keyboard.press("End");await expect(page.getByRole("tab",{name:"Operator Audit",exact:true})).toBeFocused();
 await page.getByRole("tab",{name:"Dispatch History",exact:true}).click();await list.getByRole("button",{name:/SIM-DSP-223/}).click();await expect(inspector).toContainText("Unassigned");await expect(inspector.getByRole("list",{name:"Returned record timeline"})).toContainText("Time unavailable");await page.screenshot({path:path.join(out,"dispatch-missing-assignment.png")});
 await page.getByRole("tab",{name:"Operator Audit",exact:true}).click();await expect(list.getByRole("listitem")).toHaveCount(1);await expect(inspector).toContainText("SIM-DSP-223");await expect(inspector).toContainText("Actor not recorded");
});

test("C07 late detail responses never replace a newer selected record or audit source",async({page},info)=>{
 const out=await output(info);await installC07Fixture(page);
 let release=()=>{};const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/api/incidents/7100",async route=>{await held;await route.fallback();});
 await page.goto("/history");await page.getByRole("tab",{name:"Incident Archive",exact:true}).click();await expect(page.getByText("Loading selected record detail…",{exact:true})).toBeVisible();await page.screenshot({path:path.join(out,"detail-loading.png")});
 const list=page.getByRole("list",{name:"History records"});await list.getByRole("button",{name:/SIM-INC-0117/}).click();const inspector=page.getByTestId("history-inspector");await expect(inspector.getByRole("list",{name:"Returned record timeline"})).toBeVisible();
 release();await page.getByRole("tab",{name:"Operator Audit",exact:true}).click();await expect(inspector).toContainText("SIM-INC-0117");await expect(inspector).not.toContainText("SIM-INC-0118");
});

test("C07 detail failure is truthful and retry restores only the selected returned timeline",async({page},info)=>{
 const out=await output(info);await installC07Fixture(page);let fail=true;
 await page.route("**/api/incidents/7100",async route=>{if(!fail)return route.fallback();await route.fulfill({status:503,json:{message:"Synthetic detail unavailable"},headers:{"access-control-allow-origin":route.request().headers().origin||"*"}});});
 await page.goto("/history");await page.getByRole("tab",{name:"Incident Archive",exact:true}).click();await expect(page.getByTestId("history-inspector").getByRole("alert")).toBeVisible();await page.screenshot({path:path.join(out,"detail-error.png")});
 fail=false;await page.getByRole("button",{name:"Retry detail",exact:true}).click();await expect(page.getByRole("list",{name:"Returned record timeline"})).toBeVisible();
 expect(c07IncidentDetail(C07_INCIDENTS[0]).timeline).toHaveLength(4);
});

test("C07 empty scopes and selected-source audit absence remain explicit",async({page},info)=>{
 const out=await output(info);await installC07Fixture(page,{empty:true});await page.goto("/history");
 for(const tab of ["Incident Archive","Dispatch History","Operator Audit"]){await page.getByRole("tab",{name:tab,exact:true}).click();await expect(page.getByText("No records to display",{exact:true})).toBeVisible();await page.screenshot({path:path.join(out,`empty-${tab.replaceAll(" ","-")}.png`)});}
 await page.unrouteAll({behavior:"wait"});await installC07Fixture(page,{noAudit:true});await page.reload();await page.getByRole("tab",{name:"Incident Archive",exact:true}).click();await expect(page.getByRole("list",{name:"Returned record timeline"})).toBeVisible();await page.getByRole("tab",{name:"Operator Audit",exact:true}).click();await expect(page.getByText("No audit rows were returned for the selected record.",{exact:true})).toBeVisible();await page.screenshot({path:path.join(out,"empty-source-audit.png")});
});

test("C07 honors signed-out landing and snapshot failure boundaries",async({page},info)=>{
 const out=await output(info);await installResQCityFixture(page,{operatorSession:null});const protectedReads:string[]=[];page.on("request",request=>{if(/\/api\/(incidents|dispatches)/.test(request.url()))protectedReads.push(request.url());});await page.goto("/history");await expect(page.getByTestId("operator-login")).toBeVisible();await expect(page.getByTestId("history-workspace")).toHaveCount(0);expect(protectedReads).toEqual([]);await page.screenshot({path:path.join(out,"signed-out-boundary.png")});
 await page.unrouteAll({behavior:"wait"});await installC07Fixture(page);await page.route("**/api/operations/snapshot",route=>route.fulfill({status:503,json:{message:"Synthetic outage"},headers:{"access-control-allow-origin":route.request().headers().origin||"*"}}));await page.reload();await expect(page.getByRole("heading",{name:"Event snapshot unavailable",exact:true})).toBeVisible();await page.screenshot({path:path.join(out,"public-snapshot-error.png")});
 await page.route("**/api/incidents",route=>route.fulfill({status:503,json:{message:"Synthetic outage"},headers:{"access-control-allow-origin":route.request().headers().origin||"*"}}));await page.reload();await page.getByRole("tab",{name:"Incident Archive",exact:true}).click();await expect(page.getByRole("heading",{name:"History data unavailable",exact:true})).toBeVisible();await page.screenshot({path:path.join(out,"protected-snapshot-error.png")});
});


test("C07 snapshot loading and partial timeline stay truthful under long text and zoom",async({page},info)=>{
 const out=await output(info);await installC07Fixture(page);
 let release=()=>{};const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/api/operations/snapshot",async route=>{await held;await route.fallback();});
 await page.goto("/history",{waitUntil:"domcontentloaded"});
 try { await expect(page.getByRole("heading",{name:"Loading event snapshot",exact:true})).toBeVisible();await page.screenshot({path:path.join(out,"public-snapshot-loading.png")}); } finally {release();}
 await expect(page.getByRole("list",{name:"History records"})).toBeVisible();
 await page.route("**/api/incidents/7100",route=>route.fulfill({json:{...c07IncidentDetail(C07_INCIDENTS[0]),summary:"Synthetic long returned description. ".repeat(50),timeline:[{...c07IncidentDetail(C07_INCIDENTS[0]).timeline[3],actorUsername:null,occurredAt:null,reason:"Synthetic returned reason. ".repeat(25)}]},headers:{"access-control-allow-origin":route.request().headers().origin||"*"}}));
 await page.getByRole("tab",{name:"Incident Archive",exact:true}).click();
 const inspector=page.getByTestId("history-inspector"),timeline=inspector.getByRole("list",{name:"Returned record timeline"});await expect(timeline.getByRole("listitem")).toHaveCount(1);await expect(timeline).toContainText("Time unavailable");await expect(timeline).toContainText("Actor not recorded");
 await page.screenshot({path:path.join(out,"partial-timeline-long-text.png")});
 await page.evaluate(()=>{document.documentElement.style.zoom="2";});
 await expect(page.getByRole("tab",{name:"Incident Archive",exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)).toBe(false);
 await inspector.scrollIntoViewIfNeeded();await inspector.focus();await page.keyboard.press("PageDown");await page.screenshot({path:path.join(out,"history-200-percent.png")});
 await page.evaluate(()=>{document.documentElement.style.zoom="";});
});

test("C07 preserves C05 and C06 shell, materials, selection and navigation",async({page},info)=>{
 const out=await output(info);await installC05Fixture(page);await page.goto("/resources");await expect(page.getByRole("tab",{name:/Response Teams/})).toHaveAttribute("aria-selected","true");
 await page.screenshot({path:path.join(out,"regression-c05.png")});
 const shell=()=>page.getByTestId("top-status-bar").evaluate(el=>el.getBoundingClientRect().toJSON());const before=await shell();
 await page.unrouteAll({behavior:"wait"});await installC06Fixture(page);await page.getByRole("link",{name:"Facilities",exact:true}).click();await expect(page.getByRole("tab",{name:/Hospitals/})).toHaveAttribute("aria-selected","true");await expect(page.locator('[data-map-idle="true"]')).toBeVisible({timeout:60_000});
 await page.screenshot({path:path.join(out,"regression-c06.png")});expect(await shell()).toEqual(before);
 await page.getByRole("link",{name:"History",exact:true}).click();await expect(page.getByRole("tab",{name:"Event History",exact:true})).toHaveAttribute("aria-selected","true");expect(await shell()).toEqual(before);
});
