# GameForge Web — version Vercel corrigée

Cette version place `index.html` directement à la racine du dépôt afin que Vercel serve la page comme du HTML au lieu de renvoyer un objet Buffer JSON.

Structure attendue à la racine GitHub :
- index.html
- styles.css
- app.js
- api/generate.js
- package.json
- vercel.json
- confidentialite.html
- mentions-legales.html
- robots.txt
- sitemap.xml

Après remplacement des fichiers sur GitHub, Vercel redéploie automatiquement. Vérifier ensuite les variables `OPENAI_API_KEY` et `OPENAI_MODEL`.
