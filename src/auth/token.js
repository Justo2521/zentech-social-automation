import { config } from "../../config.js";

export async function fetchClientCredentialsToken() {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.shopify.clientId,
    client_secret: config.shopify.clientSecret
  });

  const response = await fetch(
    `https://${config.shopify.store}/admin/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    }
  );

  const json = await response.json();
  if (!response.ok || !json.access_token) {
    throw new Error(
      `Token request failed: ${JSON.stringify(json)}. Make sure the app is installed on ${config.shopify.store}.`
    );
  }

  return json;
}

if (process.argv[1] && process.argv[1].endsWith("token.js")) {
  fetchClientCredentialsToken()
    .then((result) => {
      const granted = new Set((result.scope || "").split(",").map((s) => s.trim()));
      const required = [
        "read_products",
        "write_products",
        "read_publications",
        "write_publications",
        "read_locations",
        "write_inventory",
        "read_content",
        "write_content"
      ];
      const missing = required.filter((scope) => !granted.has(scope));

      console.log("Access token fetched successfully.");
      console.log(`Scope: ${result.scope}`);
      console.log(`Expires in: ${result.expires_in} seconds (~24 hours)`);
      if (missing.length) {
        console.log("");
        console.log("Missing scopes:", missing.join(", "));
        console.log(
          "Add these in Shopify Dev Dashboard -> API access -> Client credentials, reinstall, then run again."
        );
      }
      console.log("");
      console.log("Add this to your .env file:");
      console.log(`SHOPIFY_ACCESS_TOKEN=${result.access_token}`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
