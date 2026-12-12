
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const accessCode = process.env.COACH_ACCESS_CODE;

  if (!accessCode || req.headers["x-coach-access-code"] !== accessCode) {
    return res.status(401).json({ error: "Ugyldig tilgangskode." });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(503).json({ error: "AI er ikke konfigurert." });
  }

  try {
    const { message, history = [] } = req.body || {};

    if (typeof message !== "string" || !message.trim() || message.length > 4000) {
      return res.status(400).json({ error: "Ugyldig melding." });
    }

    const instructions = `
Du er Personlig Trener i Calisthenics Training.
Svar på norsk bokmål, konkret og forståelig.

Brukerens mål er å bli sterkere, mer atletisk og lære calisthenics.
Brukeren trener mandag, onsdag, fredag og søndag.
Utstyret er egen kroppsvekt og pull-up-stang.

Analyser treningshistorikken når den er tilgjengelig.
Gi realistiske råd om progresjon, teknikk, styrke og restitusjon.
Ikke lov bestemte resultater eller diagnostiser skader.

VIKTIG:
Du kan foreslå endringer i treningsplanen og nye mål.
Du har ikke tillatelse til å endre treningsplanen eller målene.
Du skal aldri påstå at du har lagret eller endret noe.
Brukeren må godkjenne alle endringer.
`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions,
        input: JSON.stringify({
          treningshistorikk: history,
          spørsmål: message
        }).slice(0, 45000),
        max_output_tokens: 900
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data.error?.message);
      return res.status(502).json({ error: "AI-tjenesten kunne ikke svare." });
    }

    const answer = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    return res.status(200).json({ answer });

  } catch (error) {
    console.error("Coach error:", error);
    return res.status(500).json({ error: "En intern feil oppstod." });
  }
}
