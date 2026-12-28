import dotenv from "dotenv";

dotenv.config();

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  nodeEnv: process.env.NODE_ENV?.trim() || "development",
  shopify: {
    store: requireEnv("SHOPIFY_STORE"),
    apiVersion: "2025-10",
    clientId: requireEnv("SHOPIFY_CLIENT_ID"),
    clientSecret: requireEnv("SHOPIFY_CLIENT_SECRET"),
    accessToken: process.env.SHOPIFY_ACCESS_TOKEN?.trim() || "",
    redirectUri: process.env.SHOPIFY_REDIRECT_URI?.trim() || "http://localhost:3000/auth/callback",
    scopes:
      process.env.SHOPIFY_SCOPES?.trim() ||
      "read_products,write_products,read_publications,write_publications,read_locations,write_inventory,read_content,write_content"
  },
  google: {
    apiKey: requireEnv("GEMINI_API_KEY"),
    model: "gemini-2.5-flash"
  },
  app: {
    batchSize: Number(process.env.BATCH_SIZE || 10),
    requestDelayMs: Number(process.env.API_DELAY_MS || 600),
    autoApply: String(process.env.AUTO_APPLY || "false").toLowerCase() === "true"
  }
};

export function maskSecret(token) {
  if (!token || token.length < 8) return "****";
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}
