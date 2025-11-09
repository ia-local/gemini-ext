import express from 'express';
import cors from 'cors';
import Groq from 'groq-sdk';
import DeepSeek from 'deepseek'; 
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express'; 
import YAML from 'yamljs'; 
import axios from 'axios'; 
import path from 'path'; 
import { fileURLToPath } from 'url'; 
import { generateImage } from './image_generator.js'; 
import { generateVideo } from './video_generator.js'; // Assurez-vous que ce fichier existe

// Configuration des chemins absolus pour le chargement des fichiers
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Charger les variables d'environnement. On remonte à la racine pour trouver le .env
dotenv.config({ path: path.resolve(__dirname, '../.env') }); 

const app = express();
const PORT = process.env.PORT || 3000;

// --- Clés et Initialisations des Clients LLM ---
const GROQ_API_KEY = process.env.GROQ_API_KEY; 
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY; 
const GEMINI_API_KEY = process.env.GEMINI_API_KEY; 

// Initialisation des clients LLM (si les clés sont présentes)
const groq = GROQ_API_KEY ? new Groq({ apiKey: GROQ_API_KEY }) : null;
const deepseek = DEEPSEEK_API_KEY ? new DeepSeek({ apiKey: DEEPSEEK_API_KEY }) : null;

// Charger le fichier Swagger YAML. Il est dans le même répertoire que server.js.
const swaggerPath = path.resolve(__dirname, 'swagger.yaml'); 
const swaggerDocument = YAML.load(swaggerPath); 

// --- Middleware ---
app.use(cors({
    origin: '*', 
    methods: ['POST'],
}));
app.use(express.json());

// Servir la documentation Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));


/**
 * Fonction centrale pour appeler l'API LLM spécifiée (Groq, DeepSeek, Gemini-sim).
 */
async function callExternalApi(finalSystemInstruction, prompt, modelId, apiUrlKey) {
    const messages = [
        { role: "system", content: finalSystemInstruction },
        { role: "user", content: prompt }
    ];
    
    // Routage vers le bon client API
    if (apiUrlKey === 'groq' && groq) {
        console.log(`Routing to GROQ: ${modelId}`);
        const chatCompletion = await groq.chat.completions.create({
            messages: messages,
            model: modelId, 
            temperature: 0.7,
            max_tokens: 1500,
        });
        return chatCompletion.choices[0]?.message?.content;
        
    } else if (apiUrlKey === 'deepseek' && deepseek) {
        console.log(`Routing to DEEPSEEK: ${modelId}`);
        const chatCompletion = await deepseek.chat.completions.create({
            messages: messages,
            model: modelId, 
            temperature: 0.7,
            max_tokens: 1500,
        });
        return chatCompletion.choices[0]?.message?.content;
        
    } else if (apiUrlKey === 'gemini') {
        // Logique Gemini (Simulation)
        if (!GEMINI_API_KEY) {
             throw new Error(`Clé API Gemini manquante. Impossible de simuler l'appel à ${modelId}.`);
        }
        return `RÉPONSE SIMULÉE (Gemini/${modelId}): L'intégration de la génération d'images/multimodalité est en cours de développement.`;
        
    } else {
        throw new Error(`Assistant '${apiUrlKey}' non configuré ou clé API manquante. Veuillez vérifier les variables d'environnement (.env).`);
    }
}


/**
 * Endpoint principal pour la génération de contenu (LLM).
 * Route: /generate
 */
app.post('/generate', async (req, res) => {
    const { prompt, systemInstruction, modelId, apiUrl } = req.body; 

    if (!prompt || !systemInstruction || !modelId || !apiUrl) {
        console.error("Erreur 400: Paramètres manquants.", req.body);
        return res.status(400).json({ 
            success: false, 
            error: "Requête mal formatée. Paramètres critiques (prompt, instruction, modèle ou API) sont manquants." 
        });
    }

    try {
        const generatedText = await callExternalApi(systemInstruction, prompt, modelId, apiUrl);

        if (!generatedText) {
            throw new Error("Contenu généré vide. L'API a peut-être échoué silencieusement.");
        }
        
        res.json({ 
            success: true, 
            content: generatedText.trim(),
            assistant: `${apiUrl}/${modelId}`
        });

    } catch (error) {
        console.error("Erreur critique de l'API:", error);
        
        res.status(500).json({ 
            success: false, 
            error: "Erreur lors de l'appel à l'API du modèle.",
            details: error.message
        });
    }
});


/**
 * 🚨 ENDPOINT CORRIGÉ : Génération d'image
 * Route: /generate_image
 */
app.post('/generate_image', async (req, res) => {
    const { prompt } = req.body;

    if (!GEMINI_API_KEY) {
        return res.status(503).json({ 
            success: false, 
            error: "Service indisponible. Clé API Gemini (GEMINI_API_KEY) non configurée dans le backend." 
        });
    }
    if (!prompt) {
        return res.status(400).json({ success: false, error: "Prompt manquant pour la génération d'image." });
    }

    try {
        // 🚨 MODIFICATION : Récupère l'objet complet (nom du fichier ET base64)
        const result = await generateImage(prompt); 

        res.json({
            success: true,
            content: `Image générée avec succès. Fichier sauvegardé: ${result.fileName}`,
            asset_type: 'image',
            filename: result.fileName,
            base64_data: result.base64Image // 🚨 AJOUT : Base64 pour l'affichage Frontend
        });

    } catch (error) {
        console.error("Erreur lors de la génération d'image:", error);
        res.status(500).json({
            success: false,
            error: "Erreur lors de l'appel à l'API de génération d'image.",
            details: error.message
        });
    }
});


/**
 * 🚨 NOUVEL ENDPOINT : Génération de vidéo (tel que fourni)
 * Route: /generate_video
 */
app.post('/generate_video', async (req, res) => {
    const { prompt } = req.body;

    if (!GEMINI_API_KEY) {
        return res.status(503).json({ 
            success: false, 
            error: "Service indisponible. Clé API Gemini (GEMINI_API_KEY) non configurée dans le backend." 
        });
    }
    if (!prompt) {
        return res.status(400).json({ success: false, error: "Prompt manquant pour la génération de vidéo." });
    }

    try {
        // La fonction génère et télécharge le fichier localement
        const fileNames = await generateVideo(prompt);

        res.json({
            success: true,
            content: `Vidéo générée avec succès. Fichier(s) sauvegardé(s): ${fileNames}`,
            asset_type: 'video',
            filename: fileNames
        });

    } catch (error) {
        console.error("Erreur lors de la génération de vidéo:", error);
        res.status(500).json({
            success: false,
            error: "Erreur lors de l'appel à l'API de génération de vidéo.",
            details: error.message
        });
    }
});



app.listen(PORT, () => {
    console.log(`Backend Groq démarré sur http://localhost:${PORT}`);
    console.log(`Documentation Swagger disponible sur http://localhost:${PORT}/api-docs`);
});