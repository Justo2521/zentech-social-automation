import 'dotenv/config';

async function gql(query, variables = {}) {
  const res = await fetch('https://api.buffer.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

async function main() {
  const acc = await gql(`query { account { id email organizations { id name } } }`);
  console.log('Account:', JSON.stringify(acc, null, 2));
  const orgId = acc?.data?.account?.organizations?.[0]?.id;
  if (!orgId) return;

  const ch = await gql(
    `query($orgId: OrganizationId!) {
      channels(input: { organizationId: $orgId }) {
        id name service displayName isLocked
      }
    }`,
    { orgId }
  );
  console.log('Channels:', JSON.stringify(ch, null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
