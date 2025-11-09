// popup/ui-tools.js
// Fonctions utilitaires pour la manipulation du DOM et les actions de l'utilisateur.

/**
 * Convertit le Markdown de base en HTML (pour l'affichage des réponses IA).
 */
function markdownToHtml(markdown) {
    if (!markdown) return '';
    let html = markdown;
    html = html.replace(/^#\s*(.*)$/gm, '<h2>$1</h2>');
    html = html.replace(/^##\s*(.*)$/gm, '<h3>$1</h3>');
    html = html.replace(/(\*\*|__)(.*?)\1/g, '<b>$2</b>');
    html = html.replace(/(\*|_)(.*?)\1/g, '<i>$2</i>');
    html = html.replace(/\n/g, '<br>');
    return html;
}

/**
 * Copie un texte dans le presse-papiers et met à jour le bouton.
 */
async function copyToClipboard(text, buttonElement) {
    try {
        await navigator.clipboard.writeText(text);
        const originalHTML = buttonElement.innerHTML;
        buttonElement.innerHTML = '<i class="fas fa-check"></i> Copié!';
        setTimeout(() => { buttonElement.innerHTML = originalHTML; }, 1500);
    } catch (err) {
        console.error('Erreur lors de la copie:', err);
        buttonElement.innerHTML = '<i class="fas fa-times"></i> Échec';
    }
}

/**
 * Ajoute les boutons d'outils (Copier, Modifier, Régénérer, Supprimer) au message IA.
 */
function addToolButtons(htmlContent, rawText, messageIndex, editCallback, regenerateCallback, deleteCallback) {
    const copyBtnId = `copy-btn-${Date.now()}`;
    const editBtnId = `edit-btn-${Date.now()}`;
    const refreshBtnId = `refresh-btn-${Date.now()}`;
    const deleteBtnId = `delete-btn-${Date.now()}`;

    const contentDiv = `<div class="ai-content-body">${htmlContent}</div>`;
    const toolsHTML = `
        <div class="tool-container">
            <button id="${editBtnId}" class="tool-btn edit-btn" title="Modifier l'instruction"><i class="fas fa-edit"></i></button>
            <button id="${refreshBtnId}" class="tool-btn refresh-btn" title="Régénérer le contenu (même instruction)"><i class="fas fa-sync-alt"></i></button>
            <button id="${copyBtnId}" class="tool-btn copy-btn" title="Copier le contenu"><i class="fas fa-copy"></i> Copier</button>
            <button id="${deleteBtnId}" class="tool-btn delete-btn" title="Effacer cette conversation"><i class="fas fa-trash"></i></button>
        </div>
    `;
    const fullContent = `${contentDiv} ${toolsHTML}`;
    
    const chatHistory = document.getElementById('chat-history');
    if (!chatHistory) return fullContent;
    
    const observer = new MutationObserver((mutationsList, observer) => {
        const copyBtn = document.getElementById(copyBtnId);
        if (copyBtn) {
            document.getElementById(copyBtnId).addEventListener('click', () => copyToClipboard(rawText, document.getElementById(copyBtnId)));
            document.getElementById(editBtnId).addEventListener('click', () => editCallback(rawText));
            document.getElementById(refreshBtnId).addEventListener('click', () => regenerateCallback(rawText));
            document.getElementById(deleteBtnId).addEventListener('click', () => deleteCallback(messageIndex));
            observer.disconnect(); 
        }
    });
    observer.observe(chatHistory, { childList: true, subtree: true });
    return fullContent;
}

/**
 * Défilement vers le bas de l'historique du chat.
 */
function scrollToBottom() {
    const chatHistory = document.getElementById('chat-history');
    if (chatHistory) {
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }
}

/**
 * Met à jour la barre de statut (heure et batterie).
 */
function updateStatusBarTime() {
    const statusBar = document.getElementById('status-bar');
    const now = new Date();
    const timeString = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (statusBar) {
        statusBar.textContent = `${timeString.replace(':', ':')} | 🔋 100%`;
    }
}