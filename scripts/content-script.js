// scripts/content-script.js
// Ce script s'exécute dans le contexte de la page web active.
// Il est chargé uniquement de l'extraction de contenu textuel en réponse à un message,
// et est rendu robuste pour éviter les erreurs de DOM.

/**
 * Extrait le contenu textuel principal de la page web, en ignorant les éléments de navigation, publicités, etc.
 * 🚨 VERSION MINIMALE DE DIAGNOSTIC: Renvoie le titre et les 5 premiers paragraphes.
 * @returns {string} Le texte nettoyé et tronqué (max 15000 caractères).
 */
function extractMainContent() {
    try {
        let contentArray = [];
        
        // 1. Récupération du titre
        const titleElement = document.querySelector('h1') || document.querySelector('title');
        if (titleElement) {
            contentArray.push(`Titre de la page: ${titleElement.textContent.trim()}`);
        }

        // 2. Récupération des 5 premiers paragraphes pour un contenu rapide
        const paragraphs = document.querySelectorAll('p');
        paragraphs.forEach((p, index) => {
            if (index < 5) {
                let text = p.textContent || p.innerText || '';
                text = text.replace(/[\n\r\t]/g, ' ').replace(/\s{2,}/g, ' ').trim();
                if (text.length > 50) {
                    contentArray.push(text);
                }
            }
        });

        let fullContent = contentArray.join('\n\n');
        
        const MAX_LENGTH = 15000;
        if (fullContent.length > MAX_LENGTH) {
            fullContent = fullContent.substring(0, MAX_LENGTH) + ' [CONTENU TRONQUÉ]';
        }
        
        // S'assure de renvoyer une chaîne, même vide
        return fullContent;

    } catch (e) {
        // Si une erreur se produit, on retourne une chaîne vide
        console.error("Erreur de Content Script:", e);
        return ''; 
    }
}


// --- GESTION DES MESSAGES ---
// Écoute les messages provenant du Service Worker qui demande le contenu
chrome.runtime.onMessage.addListener(
    (request, sender, sendResponse) => {
        if (request.action === "getContent") {
            const pageContent = extractMainContent();
            
            // Renvoie TOUJOURS une réponse, qu'elle soit vide ou non
            sendResponse({ 
                success: true, 
                content: pageContent 
            });
        }
    }
);