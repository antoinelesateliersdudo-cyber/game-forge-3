const buckets = new Map();

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  return String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
}

function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const limit = 5;
  const recent = (buckets.get(ip) || []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) return true;
  recent.push(now);
  buckets.set(ip, recent);
  return false;
}

function extractHtml(value) {
  if (typeof value !== "string") return "";
  let html = value.trim();
  html = html.replace(/^```(?:html)?\s*/i, "").replace(/\s*```$/i, "");
  const start = html.search(/<!doctype html>|<html/i);
  if (start > 0) html = html.slice(start);
  return html.trim();
}

function validateGame(html) {
  if (html.length < 1500 || html.length > 120000) {
    return "Le code produit a une taille incorrecte.";
  }
  const required = [/<html/i, /<body/i, /<script/i, /<\/html>/i];
  if (!required.every((rule) => rule.test(html))) {
    return "Le jeu généré est incomplet.";
  }
  if (/<script[^>]+src=/i.test(html) || /<link[^>]+href=/i.test(html)) {
    return "Le jeu tente de charger des ressources externes.";
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({
      error: "Le site n’est pas encore relié à l’IA. Ajoute OPENAI_API_KEY dans les variables Vercel."
    });
  }

  const ip = clientIp(req);
  if (rateLimited(ip)) {
    return res.status(429).json({
      error: "Limite atteinte : 5 créations toutes les 10 minutes. Réessaie plus tard."
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const prompt = String(body.prompt || "").trim();
  const difficulty = String(body.difficulty || "normale").slice(0, 20);
  const style = String(body.style || "moderne").slice(0, 30);

  if (prompt.length < 20) {
    return res.status(400).json({ error: "Décris ton jeu avec au moins 20 caractères." });
  }
  if (prompt.length > 1800) {
    return res.status(400).json({ error: "La description est trop longue (1 800 caractères maximum)." });
  }

  const instructions = `
Tu es un concepteur et programmeur expert de petits jeux web.
Crée un jeu ORIGINAL et JOUABLE qui respecte réellement l'intention de l'utilisateur.

CONTRAINTES ABSOLUES :
- Réponds uniquement avec un document HTML complet commençant par <!DOCTYPE html>.
- Un seul fichier autonome : HTML, CSS et JavaScript intégrés.
- Aucune bibliothèque, police, image, son, API ou ressource externe.
- Le jeu doit fonctionner hors ligne dans un navigateur moderne.
- Utilise Canvas 2D ou des éléments HTML/CSS selon le besoin.
- Ne te contente pas de changer des icônes ou des couleurs d'un modèle.
- Programme réellement les mécaniques demandées : déplacements, collisions, objectifs, ennemis,
  collecte, attaques, niveaux, victoire et défaite lorsque ces éléments sont demandés.
- Ajoute un écran d'accueil avec les commandes, un bouton démarrer et un bouton recommencer.
- Ajoute score, progression ou objectif visible.
- Compatible clavier. Ajoute des boutons tactiles si le jeu utilise des déplacements.
- Animations fluides avec requestAnimationFrame.
- Empêche le défilement avec les touches de jeu.
- Prévois les redimensionnements et un affichage convenable sur ordinateur et téléphone.
- Jeu familial : pas de contenu sexuel, haineux, extrémiste, réaliste et sanglant.
- N'utilise jamais eval, Function(), document.cookie, localStorage, fetch, WebSocket,
  window.open, navigation externe, téléchargement automatique ou accès au parent.
- Le code doit être clair, robuste et immédiatement exécutable.
- Style visuel demandé : ${style}.
- Difficulté demandée : ${difficulty}.

Avant d'écrire le code, conçois mentalement une boucle de jeu cohérente et choisis les mécaniques
les plus adaptées. Puis fournis uniquement le HTML final, sans explication ni bloc Markdown.
`;

  try {
    const apiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5-mini",
        instructions,
        input: `Crée ce jeu :\n${prompt}`,
        reasoning: { effort: "medium" },
        max_output_tokens: 18000
      })
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      console.error("OpenAI API error:", data);
      return res.status(502).json({
        error: data?.error?.message || "L’IA n’a pas pu générer le jeu."
      });
    }

    const html = extractHtml(data.output_text || "");
    const validationError = validateGame(html);

    if (validationError) {
      return res.status(502).json({ error: validationError + " Relance la génération." });
    }

    return res.status(200).json({
      html,
      title: prompt.split(/[.!?]/)[0].slice(0, 70) || "Jeu généré"
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Erreur interne pendant la génération." });
  }
}
