import 'dotenv/config';

async function main() {
  const q = `query {
    assetInput: __type(name: "AssetInput") {
      inputFields { name type { name kind ofType { name kind } } }
    }
    docInput: __type(name: "DocumentAssetInput") {
      inputFields { name type { name kind ofType { name kind } } }
    }
    docMeta: __type(name: "DocumentMetadataInput") {
      inputFields { name type { name kind ofType { name kind } } }
    }
  }`;
  const res = await fetch('https://api.buffer.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
    body: JSON.stringify({ query: q }),
  });
  console.log(JSON.stringify(await res.json(), null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
