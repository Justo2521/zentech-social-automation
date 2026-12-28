import 'dotenv/config';

async function main() {
  const q = `query {
    shareMode: __type(name: "ShareMode") { enumValues { name } }
    schedType: __type(name: "SchedulingType") { enumValues { name } }
    createPostInput: __type(name: "CreatePostInput") {
      inputFields {
        name
        type { name kind ofType { name kind ofType { name kind ofType { name kind } } } }
      }
    }
  }`;
  const res = await fetch('https://api.buffer.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
    body: JSON.stringify({ query: q }),
  });
  const j = await res.json();
  console.log('ShareMode:', j.data.shareMode.enumValues.map(e => e.name));
  console.log('SchedulingType:', j.data.schedType.enumValues.map(e => e.name));
  const assetsField = j.data.createPostInput.inputFields.find(f => f.name === 'assets');
  console.log('assets field:', JSON.stringify(assetsField));
}

main().catch(e => { console.error(e); process.exit(1); });
