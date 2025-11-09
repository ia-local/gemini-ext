// backend/image_generator.js
// ------------------------------------------------------------
// Description: Module principal de génération d'image utilisant GoogleGenAI.
// 🚨 CORRECTION : Intégration imageGenerationConfig et retour de la Data URI Base64.

import { GoogleGenAI } from '@google/genai';
import { saveBinaryFile, getFileExtension } from './utils/utils.js'; 

/**
 * Génère une image basée sur un prompt et la sauvegarde localement.
 * @param {string} prompt Le texte décrivant l'image à générer.
 * @returns {Promise<{fileName: string, base64Image: string}|null>} L'objet avec le nom du fichier et la chaîne Base64.
 */
export async function generateImage(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Clé API Gemini non définie. Veuillez vérifier votre fichier .env.");
  }
  
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    // 🚨 CORRECTION CRITIQUE: Ajout de la configuration de génération d'image pour forcer le workflow sur le modèle multimodal.
    const config = {
      imageGenerationConfig: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg', 
        aspectRatio: '1:1',
      },
    };

    const model = 'gemini-2.5-flash-image';
    
    const contents = [
      {
        role: 'user',
        parts: [
          {
            text: `Generate a high-resolution, multidimensional image illustrating: ${prompt}`,
          },
        ],
      },
    ];

    console.log(`🚀 Demande de génération d'image pour le prompt: "${prompt}"`);

    const response = await ai.models.generateContent({
      model,
      config,
      contents,
    });

    // 🚨 CORRECTION CRITIQUE : Parsing robuste pour extraire inlineData.data
    const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    const inlineData = imagePart?.inlineData;

    if (!inlineData || !inlineData.data) {
      const finishReason = response.candidates?.[0]?.finishReason;
      const errorMessage = finishReason === 'SAFETY' 
                           ? `L'image a été bloquée par le filtre de sécurité de l'API (Raison: ${finishReason}).`
                           : "L'API a répondu, mais aucune donnée d'image (inlineData.data) n'a été trouvée. Réponse de l'API non conforme.";
      throw new Error(errorMessage);
    }
    
    // Extraction des données Base64 pour le retour
    const base64Image = inlineData.data; 
    
    const mimeType = inlineData.mimeType || 'image/jpeg';
    const fileExtension = getFileExtension(mimeType);
    const buffer = Buffer.from(base64Image, 'base64');
    
    const fileName = `generated_image_${Date.now()}`;
    const fullFileName = `${fileName}.${fileExtension}`;

    // Sauvegarde du fichier (utilise utils.js)
    await saveBinaryFile(fullFileName, buffer);
    
    // 🚨 NOUVEAU: Retourne l'objet complet
    return { fileName: fullFileName, base64Image: base64Image }; 

  } catch (error) {
    console.error("💥 Erreur lors de la génération de l'image (module):", error.message);
    throw error; 
  }
}