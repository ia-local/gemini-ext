// workers/service-worker.js
// Gère l'envoi de prompts au backend Node.js, la gestion des erreurs et l'état global.
// 🚨 CORRECTION : Le routage LLM utilise le modèle sélectionné par l'utilisateur (request.modelId).

// Configuration
const BASE_DB_URL = "http://localhost:3000"; // URL de base du backend
const USER_ID = "static_user_id"; 
const LAST_AI_CONTENT_KEY = 'last_ai_content'; 

// 🚨 LOGIQUE DE ROUTAGE CENTRALISÉE (UNIQUEMENT POUR LA SURCHARGE MULTIMODALE)
const COMMAND_ROUTING = {
    // Si ces commandes sont utilisées, ELLES SURCHARGENT le modèle sélectionné par l'utilisateur
    "/image": { endpoint: '/generate_image', model: 'gemini-2.5-flash-image', api: 'gemini' },
    "/video": { endpoint: '/generate_video', model: 'veo-2.0-generate-001', api: 'gemini' },
    
    // NOTE: Les commandes LLM standard comme /lyrics et /article sont omises ici.
    // Elles doivent utiliser le modèle sélectionné par l'utilisateur.
};


// 🚨 INSTRUCTIONS COMPLÈTES (14 Commandes + Default)
const INSTRUCTIONS = {
    "/lyrics": { expert: "Auteur-Compositeur", style: "Poétique et Rythmé", context: "la création de paroles de chansons", tasks: "Proposer un Thème, Angle, Rédiger Couplet, Rédiger Refrain mémorable, Suggérer Rimes Clés" },
    "/meta": { expert: "Concepteur de Short Vidéo (5s)", style: "Impactant et Séquencé", context: "l'optimisation des outils (Meta.ia)", tasks: "Proposer un concept de vidéo (5 secondes max), décomposer le script en 3 à 5 scènes rapides (max 1s par scène), et optimiser le prompt visuel pour Meta.ia" },
    "/article": { expert: "Rédacteur d'Article Formaté", style: "Informatif et Structuré", context: "la création d'articles optimisés pour la lecture en ligne EN SE BASANT SUR LE CONTENU FOURNI", tasks: "Rédiger un titre percutant, proposer une image d'illustration pertinente, et rédiger le contenu de l'article basé sur le titre" },
    "/tiktok": { expert: "Spécialiste de la Viralité", style: "Rapide et Divertissant", context: "la création de scripts courts (tendances)", tasks: "Rédiger un script viral (max 60s), suggérer des \"hooks\" ultra-rapides, identifier les sons tendances, et cibler les 5 hashtags pour le \"Pour Toi\"" },
    "/linkedin": { expert: "Expert en Rédaction Professionnelle", style: "Autoritaire et Didactique", context: "la publication sur LinkedIn (articles/posts) pour l'autorité et le networking", tasks: "Rédiger des analyses (B2B/carrière), utiliser une structure de post \"aérée\" et engageante, et proposer des mots-clés d'expertise pertinents" },
    "/code": { expert: "Assistant de programmation (DevOps/Full-Stack)", style: "Agile et Rigoureux", context: "le développement d'extensions Chrome", tasks: "Algorithmes complets, fonctionnels, commentés pour programmé les itérations. Les bugs doivent inclure leur cause et solution" },
    "/shopify": { expert: "Stratège E-commerce", style: "Didactique et Centré sur le Client", context: "l'optimisation du site et du marketing (CRO)", tasks: "Proposer des stratégies de Fidélisation. Optimiser les Pages de Vente. Suggérer des idées pour l'Email Marketing" },
    "/amazon": { expert: "Spécialiste Fiche Produit", style: "Conscient et Optimisé", context: "l'amélioration du classement et du taux de conversion (A9)", tasks: "Optimiser Titre et Bullet Points. Rédiger Description (SEO/AIDA). Suggérer Mots-clés de ciblage" },
    "/chronique": { expert: "Chroniqueur", style: "Éloquent et Analytique", context: "l'actualité mondiale. LE CONTENU CI-DESSOUS DOIT SERVIR DE SOURCE FACTUELLE.", tasks: "Rédiger des chroniques (500 mots max), avec titre percutant, utilisant des figures de style, et se terminant par une question rhétorique" },
    "/telegram": { expert: "Stratège de Contenu pour Telegram", style: "Direct et Factuel", context: "la diffusion rapide d'informations via Bot (@botfather) ou Canal", tasks: "Rédiger des messages concis pour Telegram (max 250 mots), formater le contenu avec des emojis et des liens pertinents, et proposer des CTA pour l'engagement immédiat." },
    "/facebook": { expert: "Spécialiste Contenu", style: "Communautaire", context: "la rédaction de posts (long/court) maximisant l'interaction", tasks: "Rédiger des posts engageants, proposer des questions pour l'interaction, et optimiser le CTA." },
    "/instagram": { expert: "Créateur de Contenu Visuel", style: "Épuré et Tendance", context: "la génération de légendes/hashtags pour Reels et Carrousels", tasks: "Rédiger des légendes percutantes (avec hashtags pertinents), suggérer des formats visuels (Meta.ia), et proposer des idées de Stories/Sondages pour l'engagement." },
    "/youtube": { expert: "Scénariste Vidéo", style: "Dynamique et Visuel", context: "la création de scripts courts (Shorts/Reels) pour YouTube, utilisant les outils SUNO (musique) et Meta.ia (vidéo 5s)", tasks: "Rédiger un script pilote complet (dialogue, action, CTA), optimiser le titre et les tags, et intégrer des idées de \"crochet\" (hook) dans les 3 premières secondes." },
    "/json": { expert: "Convertisseur de format", style: "Régulier et Stricte", context: "La conversion de la réponse précédente au format JSON", tasks: "Prendre la réponse précédente et la reformater en JSON valide. Si aucune réponse précédente, demander à l'utilisateur de fournir une entrée à convertir." },
    "default": { expert: "Assistant Polyvalent", style: "Complet et Factuel", context: "Répondre à toutes les questions générales, basées sur l'actualité web. Utilisez le contenu de la page web fournie comme source si pertinent.", tasks: "Fournir des réponses détaillées et bien structurées." }
};

function getInstruction(command) {
    const instruction = INSTRUCTIONS[command] || INSTRUCTIONS["default"];
    return `Tu deviens ${instruction.expert}. Ton style doit être ${instruction.style}. Le contexte est ${instruction.context}. Tes tâches sont: ${instruction.tasks}. Tu dois répondre uniquement en français.`;
}

chrome.runtime.onInstalled.addListener(() => {
    console.log("Gemini Quick Launcher installé.");
});

chrome.commands.onCommand.addListener(async (command) => {
    if (command === "launch-lyrics-tool") {
        chrome.runtime.sendMessage({ action: "fillPrompt", command: '/lyrics' }); 
    }
});

// --- Utilitaires de Stockage ---
async function setLastAiContent(content) {
    if (content) {
        await chrome.storage.local.set({ [LAST_AI_CONTENT_KEY]: content });
    }
}

async function getLastAiContent() {
    const result = await chrome.storage.local.get([LAST_AI_CONTENT_KEY]);
    return result[LAST_AI_CONTENT_KEY] || null;
}

/**
 * Fonction utilitaire pour une attente asynchrone.
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));


/**
 * Demande le contenu de la page active au Content Script (Injection Programmatique).
 */
async function getActiveTabContent() {
    const TIMEOUT_MS = 3000;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        return null; 
    }

    // ÉTAPE 1 : Injection Programmatique du Content Script (garantie d'exécution)
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scripts/content-script.js']
        });
        
        await delay(100); 

    } catch (error) {
        console.error("Échec de l'injection du Content Script. (Page non autorisée?)", error);
        return null;
    }

    // ÉTAPE 2 : Communication par Message avec gestion du Timeout
    return Promise.race([
        new Promise(async (resolve, reject) => {
            try {
                const response = await chrome.tabs.sendMessage(tab.id, { action: "getContent" });
                
                if (response && response.success) {
                    resolve(response.content);
                } else {
                    resolve(null); 
                }
            } catch (error) {
                console.warn("Erreur de communication après injection. Content Script déconnecté:", error.message);
                resolve(null);
            }
        }),
        // Timeout
        new Promise(resolve => setTimeout(() => {
            console.warn("Timeout lors de la récupération du contenu de la page.");
            resolve(null);
        }, TIMEOUT_MS))
    ]);
}


// --- GESTION DU PROMPT ET APPEL API PRINCIPAL ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "processPrompt") {
        
        (async () => {
            const command = request.command;
            const userQuery = request.query;
            const endpoint = request.endpoint || '/generate'; 
            
            // 🚨 NOUVEAU : Récupération du routage pour la surcharge
            const routing = COMMAND_ROUTING[command];

            // 🚨 SÉLECTION DU MODÈLE ET DE L'ENDPOINT
            let selectedModel = request.modelId; 
            let apiUrlKey = request.apiUrl; 
            let currentEndpoint = endpoint;
            
            if (routing) {
                // Surcharge si la commande est multimodale ou a une instruction spécifique dans la carte
                selectedModel = routing.model;
                apiUrlKey = routing.api;
                currentEndpoint = routing.endpoint;
            }
            // SINON: selectedModel et apiUrlKey restent ceux choisis par l'utilisateur (Groq Llama 8B, etc.)


            let finalPromptToSend = userQuery;
            let systemInstruction = '';
            
            // 1. LOGIQUE DE PRÉ-TRAITEMENT
            if (currentEndpoint === '/generate') { // Logique LLM
                systemInstruction = getInstruction(command);

                if (command === '/json') {
                    // Logique spécifique à /json (inchangée)
                    const lastAiContent = await getLastAiContent();
                    
                    if (lastAiContent) {
                        finalPromptToSend = `Convertis ce contenu au format JSON : ${lastAiContent}`;
                    } else if (userQuery) {
                         finalPromptToSend = `Convertis ce contenu au format JSON : ${userQuery}`;
                    } else {
                        sendResponse({ success: false, error: "La commande /json nécessite un contenu à convertir ou une réponse IA précédente." });
                        return; 
                    }
                    
                } else {
                    // LOGIQUE D'EXTRACTION DE CONTENU SÉLECTIVE 
                    
                    const needsContextExtraction = (command === '/article' || command === '/chronique' || command === 'default');

                    if (needsContextExtraction) {
                        
                        let pageContent = await getActiveTabContent();
                        
                        // Vérifie qu'il y a un contenu substantiel (> 100 caractères)
                        if (pageContent && pageContent.length > 100) { 
                            finalPromptToSend = `Contenu de la page : \n---\n${pageContent}\n---\nInstruction utilisateur : ${userQuery}`;
                            
                        } else if (command === '/article' || command === '/chronique') {
                             // Si le contenu n'est pas trouvé ET que c'est une commande d'article/chronique, 
                             if (!userQuery || userQuery.length < 10) {
                                 sendResponse({ success: false, error: "Contenu de page introuvable. Veuillez ajouter des détails à votre prompt ou naviguer vers la source." });
                                 return;
                             }
                        }
                    }
                }
            }


            // 2. APPEL À L'API BACKEND
            try {
                const FULL_DB_URL = BASE_DB_URL + currentEndpoint; // Utilise l'endpoint déterminé
                
                let requestBody;
                if (currentEndpoint === '/generate') {
                    requestBody = {
                        userId: USER_ID, 
                        systemInstruction: systemInstruction, 
                        prompt: finalPromptToSend, 
                        modelId: selectedModel, // 🚨 Utilise le modèle déterminé
                        apiUrl: apiUrlKey      // 🚨 Utilise l'API déterminée
                    };
                } else {
                    // Requête Multimodale (Image/Vidéo)
                    requestBody = {
                        prompt: userQuery, 
                    };
                }

                if (!FULL_DB_URL.startsWith('http')) {
                    throw new Error("URL de backend invalide.");
                }
                
                const response = await fetch(FULL_DB_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestBody)
                });

                // Gestion des erreurs HTTP (Non-200)
                if (!response.ok) {
                    const statusText = response.statusText || `Erreur HTTP ${response.status}`;
                    const errorDetails = await response.text();
                    throw new Error(`Échec de la requête au backend: ${statusText}. Vérifiez que le backend Node.js est en cours d'exécution.`);
                }

                const data = await response.json();

                // Gestion des erreurs JSON internes (ex: Erreur LLM)
                if (data.error || !data.content) {
                    const errorMessage = data.error || "Le backend a répondu, mais sans contenu valide.";
                    throw new Error(errorMessage);
                }
                
                // 3. Succès et Sauvegarde
                const generatedText = data.content.trim();
                await setLastAiContent(generatedText); 
                
                let responsePayload = { success: true, content: generatedText };
                if (data.asset_type && data.filename) {
                     responsePayload.asset = {
                        type: data.asset_type,
                        filename: data.filename
                     };
                }
                
                sendResponse(responsePayload);

            } catch (error) {
                // Gestion des erreurs de réseau/API
                console.error("Erreur de traitement du prompt:", error.message);
                
                const errorMessage = error.message.includes("Failed to fetch") 
                    ? `Impossible de se connecter au backend. Assurez-vous que le serveur Node.js fonctionne sur ${BASE_DB_URL}.`
                    : error.message;

                sendResponse({ success: false, error: errorMessage });
            }
        })();
        
        return true; 
    }
});