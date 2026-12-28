import { google } from "googleapis";
import { pathToFileURL } from "url";

export const GA4_PROPERTY_ID = "406573996";

function getClient() {
  const auth = new google.auth.GoogleAuth({
    keyFile: "secrets/zentech-seo-367ee925621c.json",
    scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
  });
  return google.analyticsdata({ version: "v1beta", auth });
}

export async function runReport(requestBody, propertyId = GA4_PROPERTY_ID) {
  const analyticsdata = getClient();
  const res = await analyticsdata.properties.runReport({
    property: `properties/${propertyId}`,
    requestBody,
  });
  return res.data;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [summary, channels, pages, events] = await Promise.all([
    runReport({
      dateRanges: [
        { startDate: "7daysAgo", endDate: "yesterday", name: "last7" },
        { startDate: "14daysAgo", endDate: "8daysAgo", name: "prev7" },
      ],
      metrics: [
        { name: "sessions" },
        { name: "activeUsers" },
        { name: "screenPageViews" },
        { name: "engagementRate" },
        { name: "ecommercePurchases" },
        { name: "totalRevenue" },
      ],
    }),
    runReport({
      dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "sessions" }, { name: "activeUsers" }, { name: "engagementRate" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 10,
    }),
    runReport({
      dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
      dimensions: [{ name: "landingPagePlusQueryString" }],
      metrics: [{ name: "sessions" }, { name: "activeUsers" }, { name: "engagementRate" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    }),
    runReport({
      dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 15,
    }),
  ]);

  console.log("=== 1. 7-DAY WoW SUMMARY ===");
  for (const row of summary.rows || []) {
    const [s, u, pv, er, purch, rev] = row.metricValues.map((m) => m.value);
    console.log(`  ${row.dimensionValues?.[0]?.value || "range"} | sessions:${s} | users:${u} | views:${pv} | engRate:${(Number(er)*100).toFixed(1)}% | purchases:${purch} | rev:${rev}`);
  }

  console.log("\n=== 2. TRAFFIC CHANNELS (LAST 28 DAYS) ===");
  for (const row of channels.rows || []) {
    const ch = row.dimensionValues[0].value;
    const [s, u, er] = row.metricValues.map((m) => m.value);
    console.log(`  ${ch.padEnd(22)} | sessions:${String(s).padStart(5)} | users:${String(u).padStart(5)} | engRate:${(Number(er)*100).toFixed(1)}%`);
  }

  console.log("\n=== 3. TOP LANDING PAGES (LAST 28 DAYS) ===");
  for (const row of pages.rows || []) {
    const p = row.dimensionValues[0].value;
    const [s, u, er] = row.metricValues.map((m) => m.value);
    console.log(`  sessions:${String(s).padStart(4)} | users:${String(u).padStart(4)} | eng:${(Number(er)*100).toFixed(0)}% | ${p}`);
  }

  console.log("\n=== 4. TOP EVENTS TRACKED (LAST 28 DAYS) ===");
  for (const row of events.rows || []) {
    console.log(`  ${row.dimensionValues[0].value.padEnd(28)} : ${row.metricValues[0].value}`);
  }
}
