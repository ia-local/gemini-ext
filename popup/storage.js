// popup/storage.js
// Gère toutes les interactions avec chrome.storage.local pour les sessions et les préférences.

const SESSIONS_KEY = 'gemini_sessions';
const LAST_ASSISTANT_KEY = 'last_assistant_state';

/**
 * Charge toutes les sessions depuis le stockage local.
 */
async function loadAllSessions() {
    const result = await chrome.storage.local.get([SESSIONS_KEY]);
    let sessions = result[SESSIONS_KEY] || { 'global': [] };
    
    if (!sessions['global'] || sessions['global'].length === 0) {
         sessions['global'] = [{ 
             content: "Bienvenue dans la Mini-App Gemini! Veuillez sélectionner un Assistant pour commencer.", 
             className: "system-message", 
             rawPrompt: "" 
         }];
    }
    return sessions;
}

/**
 * Sauvegarde les sessions dans le stockage local.
 */
async function saveSessions(sessions) {
    for (const sessionId in sessions) {
        sessions[sessionId] = sessions[sessionId].slice(-50); 
    }
    await chrome.storage.local.set({ [SESSIONS_KEY]: sessions });
}

/**
 * Sauvegarde l'état de l'assistant actif (pour la persistance au redémarrage).
 */
async function saveAssistantState(name, modelId, apiUrl) {
    const state = { name, modelId, apiUrl };
    await chrome.storage.local.set({ [LAST_ASSISTANT_KEY]: state });
}

/**
 * Charge l'état de l'assistant actif.
 */
async function loadAssistantState() {
    const result = await chrome.storage.local.get([LAST_ASSISTANT_KEY]);
    return result[LAST_ASSISTANT_KEY] || null;
}