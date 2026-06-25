const promptInput = document.querySelector("#prompt");
const count = document.querySelector("#count");
const generateButton = document.querySelector("#generate");
const empty = document.querySelector("#empty");
const loading = document.querySelector("#loading");
const result = document.querySelector("#result");
const errorBox = document.querySelector("#error");
const preview = document.querySelector("#preview");
const title = document.querySelector("#gameTitle");
const downloadButton = document.querySelector("#download");
const fullscreenButton = document.querySelector("#fullscreen");

let generatedHtml = "";
let blobUrl = "";

promptInput.addEventListener("input", () => {
  count.textContent = promptInput.value.length;
});

document.querySelectorAll(".example").forEach((button) => {
  button.addEventListener("click", () => {
    promptInput.value = button.dataset.prompt || "";
    count.textContent = promptInput.value.length;
    document.querySelector("#create").scrollIntoView({ behavior: "smooth" });
    promptInput.focus();
  });
});

function show(name) {
  empty.classList.toggle("hidden", name !== "empty");
  loading.classList.toggle("hidden", name !== "loading");
  result.classList.toggle("hidden", name !== "result");
  errorBox.classList.toggle("hidden", name !== "error");
}

const loadingMessages = [
  "Conception des mécaniques et de la boucle de jeu.",
  "Programmation des déplacements et des collisions.",
  "Création des objectifs, ennemis et conditions de victoire.",
  "Finalisation de l’interface et des commandes."
];

async function generateGame() {
  const prompt = promptInput.value.trim();
  if (prompt.length < 20) {
    errorBox.textContent = "Décris davantage ton idée : au moins 20 caractères.";
    show("error");
    return;
  }

  generateButton.disabled = true;
  show("loading");
  let messageIndex = 0;
  const messageTimer = setInterval(() => {
    messageIndex = (messageIndex + 1) % loadingMessages.length;
    document.querySelector("#loadingText").textContent = loadingMessages[messageIndex];
  }, 3200);

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        difficulty: document.querySelector("#difficulty").value,
        style: document.querySelector("#style").value
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "La génération a échoué.");

    generatedHtml = data.html;
    title.textContent = data.title || "Jeu généré";

    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(new Blob([generatedHtml], { type: "text/html" }));
    preview.src = blobUrl;
    show("result");
  } catch (error) {
    errorBox.textContent = error.message || "Une erreur est survenue.";
    show("error");
  } finally {
    clearInterval(messageTimer);
    generateButton.disabled = false;
  }
}

generateButton.addEventListener("click", generateGame);

downloadButton.addEventListener("click", () => {
  if (!generatedHtml) return;
  const link = document.createElement("a");
  const safeName = (title.textContent || "mon-jeu")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  link.href = URL.createObjectURL(new Blob([generatedHtml], { type: "text/html" }));
  link.download = `${safeName || "mon-jeu"}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

fullscreenButton.addEventListener("click", () => {
  preview.requestFullscreen?.();
});
