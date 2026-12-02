module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const { email, phone } = req.body || {};
  if (!email) return res.status(400).json({ error: "Email required" });

  if (!process.env.MAILERLITE_API_KEY) {
    console.error("MAILERLITE_API_KEY is not set");
    return res.status(500).json({ error: "MAILERLITE_API_KEY is not set" });
  }

  const payload = { email, groups: ["191279908546152068"] };
  if (phone) payload.fields = { phone };

  try {
    const r = await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${process.env.MAILERLITE_API_KEY.trim()}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await r.text();
    console.log("MailerLite status", r.status, text.slice(0, 300));
    return res.status(r.ok ? 200 : 500).send(text);
  } catch (e) {
    console.error("Subscribe crashed", e);
    return res.status(500).json({ error: String(e) });
  }
};
