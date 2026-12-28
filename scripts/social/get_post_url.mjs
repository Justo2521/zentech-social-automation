import 'dotenv/config';

const r = await fetch('https://api.buffer.com/graphql', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
  body: JSON.stringify({
    query: `query($id: PostId!) { post(input: { id: $id }) { id status externalLink sentAt } }`,
    variables: { id: '6b2bd35999c01d442d5819eb' },
  }),
});
console.log(await r.text());
