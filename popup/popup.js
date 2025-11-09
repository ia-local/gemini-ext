// popup/popup.js
// Logique principale de l'interface utilisateur.

document.addEventListener('DOMContentLoaded', () => {
    // --- Déclarations des Éléments DOM ---
    const sendButton = document.getElementById('send-button');
    const promptInput = document.getElementById('user-prompt');
    const appIcons = document.querySelectorAll('.app-icon');
    const assistantIcons = document.querySelectorAll('.assistant-icon'); 
    const chatHistory = document.getElementById('chat-history');
    const appPagesContainer = document.getElementById('app-pages-container');
    const appPagesWrapper = document.getElementById('app-pages-wrapper');
    const toggleViewButton = document.getElementById('toggle-view-button'); 
    const activeAssistantSpan = document.getElementById('active-assistant'); 
    const paginationDots = document.querySelectorAll('.dot');
    
    // État Global (Initialisation avec valeurs par défauts)
    let sessions = {};
    let currentSessionId = 'global'; 
    let selectedAssistant = 'Groq Llama 8B (Vitesse)'; 
    let selectedModelId = 'llama-3.1-8b-instant';       
    let selectedApiUrl = 'groq';                        
    let currentPage = 1;
    const totalPages = 3; 
    
    // 🚨 RECOMMENDED_MODELS (Pour le routage Multimodal)
    const RECOMMENDED_MODELS = {
        "/image": { model: 'gemini-2.5-flash-image', api: 'gemini', name: 'Gemini (Image)', endpoint: '/generate_image' },
        "/video": { model: 'veo-2.0-generate-001', api: 'gemini', name: 'Gemini (Vidéo)', endpoint: '/generate_video' },
    };


    // ------------------- FONCTIONS D'ACTION (Déplacées dans ui-tools.js) -------------------
    
    function editInstruction(rawText) {
        if (!promptInput || !appPagesContainer || !chatHistory) return;
        promptInput.value = rawText.trim();
        promptInput.focus();
        if (appPagesContainer.classList.contains('visible')) {
            toggleView(false);
        }
    }

    function regenerateContent(rawText) {
        if (!promptInput || !chatHistory) return;
        promptInput.value = rawText.trim();
        handlePromptSend();
    }
    
    function clearConversation(messageIndex) {
        const currentSession = sessions[currentSessionId];
        if (!currentSession) return;
        sessions[currentSessionId].splice(messageIndex);
        loadSession(currentSessionId, true); 

        if (sessions[currentSessionId].length === 0) {
            const welcomeMsg = { 
                content: markdownToHtml(`Bienvenue dans la Mini-App Gemini! Veuillez **sélectionner un Assistant** pour commencer.`), 
                className: "system-message", 
                rawPrompt: "" 
            };
            sessions[currentSessionId].push(welcomeMsg);
            loadSession(currentSessionId);
        } else {
             saveSessions(sessions);
        }
    }

    function buildMessageElement(content, className, rawPrompt, index) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('chat-message', className);
        
        if (className === 'system-message' || className === 'error-message') {
            // Utilise la fonction importée pour ajouter les boutons d'outils
            messageDiv.innerHTML = addToolButtons(
                content, 
                rawPrompt, 
                index, 
                editInstruction, 
                regenerateContent, 
                clearConversation
            ); 
        } else {
            messageDiv.textContent = content; // Message utilisateur ou chargement
        }
        
        chatHistory.appendChild(messageDiv);
        return messageDiv;
    }


    // ------------------- GESTION DE LA PERSISTANCE MULTI-CANAL -------------------
    
    async function loadSession(sessionId, skipSave = false) {
        currentSessionId = sessionId;
        const messages = sessions[sessionId] || [];
        
        chatHistory.innerHTML = '';
        
        messages.forEach((msg, index) => {
            buildMessageElement(msg.content, msg.className, msg.rawPrompt, index);
        });
        
        if (messages.length === 0 && sessionId !== 'global') {
            const welcomeMsg = { 
                content: markdownToHtml(`Session pour la commande ${sessionId} démarrée. Assistant actif: ${selectedAssistant}.`), 
                className: "system-message", 
                rawPrompt: "" 
            };
            sessions[sessionId].push(welcomeMsg);
            buildMessageElement(welcomeMsg.content, welcomeMsg.className, welcomeMsg.rawPrompt, 0); 
        }

        scrollToBottom();
        if (!skipSave) { saveSessions(sessions); }
    }
    

    // ------------------- Vues et Navigation -------------------
    
    function toggleView(showApps) {
        if (!chatHistory || !appPagesContainer || !toggleViewButton) return; 

        if (showApps) {
            chatHistory.classList.remove('view-active');
            appPagesContainer.classList.add('visible');
            toggleViewButton.innerHTML = '<i class="fas fa-comment"></i>';
            toggleViewButton.title = 'Afficher le chat';
            goToPage(currentPage); 
        } else {
            chatHistory.classList.add('view-active');
            appPagesContainer.classList.remove('visible');
            toggleViewButton.innerHTML = '<i class="fas fa-grip-horizontal"></i>';
            toggleViewButton.title = 'Afficher les applications';
            scrollToBottom();
        }
    }

    function goToPage(pageIndex) {
        const appPagesWrapper = document.getElementById('app-pages-wrapper');
        const paginationDots = document.querySelectorAll('.dot');

        if (!appPagesWrapper) return;
        
        let newPage = pageIndex;
        if (pageIndex < 1) { newPage = totalPages; } 
        else if (pageIndex > totalPages) { newPage = 1; }

        const offset = (newPage - 1) * -33.3333;
        appPagesWrapper.style.transform = `translateX(${offset}%)`;
        currentPage = newPage;

        paginationDots.forEach(dot => dot.classList.remove('active'));
        if (paginationDots[newPage - 1]) {
            paginationDots[newPage - 1].classList.add('active');
        }
    }


    // ------------------- SÉLECTION D'ASSISTANT ET ROUTAGE -------------------

    function handleAssistantSelection(iconElement, assistantName, modelId, apiUrl) {
        selectedAssistant = assistantName;
        selectedModelId = modelId;
        selectedApiUrl = apiUrl;
        
        // Sauvegarde de l'état
        saveAssistantState(selectedAssistant, selectedModelId, selectedApiUrl);

        activeAssistantSpan.textContent = `Assistant: ${assistantName}`;
        promptInput.placeholder = `Taper une commande pour ${assistantName}...`;
        
        document.querySelectorAll('.assistant-icon').forEach(i => i.classList.remove('selected'));
        if (iconElement) {
            iconElement.classList.add('selected');
        }
    }
    
    function handleIconSelection(command) {
        
        let initialModelName = selectedAssistant; 
        
        if (RECOMMENDED_MODELS[command]) {
            const reco = RECOMMENDED_MODELS[command];
            initialModelName = reco.name; 
        }

        if (!sessions[command]) {
            sessions[command] = [];
            const welcomeMsg = { 
                content: markdownToHtml(`Session pour la commande ${command} démarrée. Assistant actif: ${initialModelName}.`), 
                className: "system-message", 
                rawPrompt: "" 
            };
            sessions[command].push(welcomeMsg);
        }

        loadSession(command);
        toggleView(false);
        promptInput.value = command + " ";
        promptInput.focus();
    }
    
    /**
     * Crée le message HTML pour l'affichage des assets générés.
     * @param {string} assetType 'image' ou 'video'.
     * @param {string} filename Le nom du ou des fichiers sauvegardés.
     * @param {string} baseText Le message de confirmation du backend.
     * @param {string|null} base64Data L'image encodée en Base64 (seulement pour l'image). 🚨 NOUVEL ARGUMENT
     * @returns {string} Le HTML formaté.
     */
    function createAssetMessage(assetType, filename, baseText, base64Data) { // 🚨 MISE À JOUR : Ajout de base64Data
        // NOTE: Puisque Chrome n'autorise pas les liens locaux dans les extensions (file:///), 
        // nous indiquons l'emplacement du fichier sauvegardé sur le disque dur.
        
        let headerText;
        let imageDisplay = ''; // 🚨 NOUVEAU: Pour l'affichage de l'image
        
        if (assetType === 'image') {
            headerText = `<p style="color:#00e676; margin: 0 0 5px 0; font-weight: bold;">✅ Image générée avec succès.</p>`;
            
            // 🚨 AFFICHAGE DE L'IMAGE VIA BASE64 DATA URI
            if (base64Data) {
                 imageDisplay = `
                     <div class="image-preview-container">
                        <img class="generated-asset" src="data:image/jpeg;base64,${base64Data}" alt="Image générée par l'IA" />
                     </div>
                 `;
            }
            
        } else if (assetType === 'video') {
            // Ici, baseText peut contenir les messages d'erreur de téléchargement si l'URI est manquante
            if (baseText.includes('Échec du téléchargement')) {
                headerText = `<p style="color:#ffcc00; margin: 0 0 5px 0; font-weight: bold;">⚠️ Génération vidéo terminée, mais le téléchargement a échoué. Détails ci-dessous.</p>`;
            } else {
                headerText = `<p style="color:#00e676; margin: 0 0 5px 0; font-weight: bold;">✅ Vidéo(s) générée(s) avec succès.</p>`;
            }
        }

        let fileDisplay = '';
        if (filename && filename.includes(';')) {
            // Cas de multiples fichiers (vidéo avec résumé)
            fileDisplay = filename.split(';').map(f => {
                const isFailed = f.includes('Échec du téléchargement');
                return `<li style="font-size: 11px; ${isFailed ? 'color: #ffcc00;' : ''}">${f.trim()}</li>`;
            }).join('');
            fileDisplay = `<ul style="list-style-type: none; padding-left: 0; margin-bottom: 5px;">${fileDisplay}</ul>`;
        } else if (filename) {
             // Cas d'un seul fichier (image)
             fileDisplay = `<p style="font-size: 13px; margin-bottom: 5px;">Fichier: <b>${filename}</b></p>`;
        } else {
             fileDisplay = `<p style="font-size: 13px; margin-bottom: 5px;">Aucun fichier à afficher.</p>`;
        }
        
        const assetHtml = `
            <div style="background-color: #3f3f3f; padding: 10px; border-radius: 8px; margin-top: 10px;">
                ${headerText}
                ${imageDisplay} 
                ${fileDisplay}
                <p style="font-size: 11px; color: #ccc; margin-top: 5px;">(Fichiers sauvegardés dans le dossier: <b>generated_assets</b> de votre projet backend)</p>
            </div>
        `;
        
        return assetHtml;
    }


    // ------------------- Logique d'Envoi de Prompt & API -------------------

    function handlePromptSend() {
        if (!promptInput || !chatHistory) return;
        
        if (!selectedModelId) {
             console.warn("Modèle non sélectionné, utilisation de l'assistant par défaut.");
        }

        const prompt = promptInput.value.trim();
        if (prompt.length === 0) return;

        // 1. Afficher le message utilisateur
        const userMessageData = { content: prompt, className: 'user-message', rawPrompt: prompt };
        sessions[currentSessionId].push(userMessageData);
        buildMessageElement(prompt, 'user-message', prompt, sessions[currentSessionId].length - 1);
        
        // 2. Message de chargement
        const rawPromptForHistory = prompt;
        const loadingMessageElement = buildMessageElement('⚙️ Traitement en cours par l\'IA experte...', 'loading-message', prompt, sessions[currentSessionId].length);
        
        const commandMatch = prompt.match(/^\/(\w+)/);
        const command = commandMatch ? `/${commandMatch[1]}` : 'default';
        const query = prompt.replace(commandMatch ? commandMatch[0] : '', '').trim();

        // 🚨 DÉTERMINATION DU ROUTAGE ET DU MODÈLE (Multi-Agent/Multimodal)
        let modelToSend = selectedModelId; 
        let apiToSend = selectedApiUrl;
        let endpoint = '/generate'; // Endpoint par défaut (LLM)

        if (RECOMMENDED_MODELS[command]) {
            const reco = RECOMMENDED_MODELS[command];
            modelToSend = reco.model;
            apiToSend = reco.api;
            
            if (reco.endpoint) {
                endpoint = reco.endpoint;
            }
        }
        
        // 3. Communication Asynchrone vers le Service Worker
        chrome.runtime.sendMessage({ 
            action: "processPrompt", 
            command: command,
            query: query,
            modelId: modelToSend, 
            apiUrl: apiToSend,     
            endpoint: endpoint,
        }, (response) => {
            
            let finalContent;
            let finalClass;
            let rawTextForTools = rawPromptForHistory;
            
            if (response && response.success) {
                
                // Vérifie si la réponse contient des données structurées d'asset
                if (response.asset && response.asset.type) { 
                     // 🚨 MISE À JOUR: Passage du Base64 à la fonction
                     finalContent = createAssetMessage(
                         response.asset.type, 
                         response.asset.filename, 
                         response.content,
                         response.base64_data // 🚨 AJOUT DE LA DATA BASE64
                     );
                     rawTextForTools = response.content; // On conserve le texte brut pour la copie
                } else {
                    // Traitement LLM standard
                    finalContent = markdownToHtml(response.content);
                    rawTextForTools = response.content;
                }
                finalClass = 'system-message';
                
            } else {
                const errorText = response && response.error ? response.error : 'La connexion au Backend (localhost:3000) a échoué.';
                finalContent = `❌ ERREUR: ${errorText}`;
                finalClass = 'error-message';
                rawTextForTools = errorText; // Le texte de l'erreur
            }

            // Mise à jour du message de chargement avec la réponse/erreur finale
            const messageIndexInHistory = sessions[currentSessionId].length; 
            updateMessage(loadingMessageElement, finalContent, finalClass, rawTextForTools, messageIndexInHistory);
            
            // Ajout de la réponse à l'historique de la session
            const messageData = { 
                content: finalContent, 
                className: finalClass, 
                rawPrompt: rawTextForTools 
            };
            sessions[currentSessionId].push(messageData);
            
            saveSessions(sessions); 
        });
        
        promptInput.value = '';
    }
    
    function updateMessage(element, newContent, newClass, rawTextForTools, historyIndex) {
        if (!element) return; 
        element.classList.remove('loading-message', 'user-message', 'system-message', 'error-message'); 
        element.classList.add(newClass);
        
        if (newClass === 'system-message' || newClass === 'error-message') {
            const finalHTML = addToolButtons(
                newContent, 
                rawTextForTools, 
                historyIndex,
                editInstruction, 
                regenerateContent, 
                clearConversation
            );
            element.innerHTML = finalHTML;
        } else {
            element.textContent = newContent; 
        }

        scrollToBottom();
    }
    

    // ------------------- ÉCOUTEURS ET INITIALISATION -------------------
    
    async function initialize() {
        // 1. Charger les sessions et l'état de l'assistant
        sessions = await loadAllSessions();
        const lastState = await loadAssistantState();

        if (lastState) {
             selectedAssistant = lastState.name;
             selectedModelId = lastState.modelId;
             selectedApiUrl = lastState.apiUrl;
        } else {
            // Si aucun état sauvegardé, force la sélection du premier assistant (Groq Llama 8B)
            const defaultIcon = document.querySelector('.assistant-icon[data-api-url="groq"][data-model-id="llama-3.1-8b-instant"]');
            handleAssistantSelection(defaultIcon, selectedAssistant, selectedModelId, selectedApiUrl);
            saveAssistantState(selectedAssistant, selectedModelId, selectedApiUrl);
        }
        
        activeAssistantSpan.textContent = `Assistant: ${selectedAssistant}`;
        promptInput.placeholder = `Taper une commande pour ${selectedAssistant}...`;

        // 2. Sélectionne l'icône active (visuel)
        document.querySelectorAll('.assistant-icon').forEach(icon => {
            const modelId = icon.getAttribute('data-model-id');
            const apiUrl = icon.getAttribute('data-api-url');
            if (modelId === selectedModelId && apiUrl === selectedApiUrl) {
                icon.classList.add('selected');
            }
        });

        // 3. Charger la session 'global' par défaut
        loadSession(currentSessionId);
        toggleView(true); // Démarrage : COMMENCE TOUJOURS PAR LA GRILLE D'ICÔNES
        
        // 4. Lancer la mise à jour de l'heure
        updateStatusBarTime();
        setInterval(updateStatusBarTime, 60000); 
    }
    
    // Attachement des écouteurs... (inchangé)

    paginationDots.forEach(dot => {
        dot.addEventListener('click', (e) => {
            const page = parseInt(e.target.getAttribute('data-page'));
            goToPage(page);
        });
    });

    document.addEventListener('keydown', (e) => {
        if (appPagesContainer && appPagesContainer.classList.contains('visible')) {
            if (e.key === 'ArrowLeft') {
                goToPage(currentPage - 1);
                e.preventDefault();
            } else if (e.key === 'ArrowRight') {
                goToPage(currentPage + 1);
                e.preventDefault();
            }
        }
    });

    assistantIcons.forEach(icon => {
        icon.addEventListener('click', () => {
            const name = icon.querySelector('p').textContent;
            const modelId = icon.getAttribute('data-model-id');
            const apiUrl = icon.getAttribute('data-api-url');
            handleAssistantSelection(icon, name, modelId, apiUrl);
        });
    });
    
    appIcons.forEach(icon => {
        icon.addEventListener('click', () => {
            const command = icon.getAttribute('data-command');
            if (command) {
                handleIconSelection(command);
            }
        });
    });

    if (sendButton) { sendButton.addEventListener('click', handlePromptSend); }
    if (promptInput) { promptInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') { handlePromptSend(); } }); }
    if (toggleViewButton) {
        toggleViewButton.addEventListener('click', () => {
            const isAppPagesVisible = appPagesContainer.classList.contains('visible');
            toggleView(!isAppPagesVisible);
        });
    }

    chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
        if (request.action === "fillPrompt" && request.command) {
            handleIconSelection(request.command);
            sendResponse({ success: true });
        }
        return true;
    });

    // Démarrage
    initialize();
    
});