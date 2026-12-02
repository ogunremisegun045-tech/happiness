export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const { email, phone } = req.body || {};
  if (!email) return res.status(400).end();

  const r = await fetch("https://connect.mailerlite.com/api/subscribers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${process.env.MAILERLITE_API_KEY}`,
    },
    body: JSON.stringify({
      email,
      fields: { phone },
      groups: ["191279908546152068"],
    }),
  });

  return res.status(r.ok ? 200 : 500).end();
}
