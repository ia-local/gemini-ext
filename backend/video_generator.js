// backend/video_generator.js
// ------------------------------------------------------------
// Description: Module principal de génération et de gestion des vidéos (asynchrone).
// 🚨 CORRECTION : Intégration du logging de debug et vérification de la structure du résultat.

import { GoogleGenAI, PersonGeneration } from '@google/genai';
import { downloadAndSaveVideo } from './utils/utils.js';
import { promisify } from 'util';

const sleep = promisify(setTimeout);

/**
 * Lance la génération d'une vidéo, attend la fin de l'opération, puis la télécharge.
 * @param {string} prompt Le texte décrivant la vidéo à générer.
 * @returns {Promise<{content: string, filename: string|null}>} Objet contenant le message et le nom du fichier.
 */
export async function generateVideo(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Clé API Gemini non définie.");
  }
  
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = 'veo-2.0-generate-001';
  const apiKey = process.env.GEMINI_API_KEY;
  let summaryContent = [];
  let savedFileNames = []; 

  console.log(`🎬 Soumission de la demande de vidéo pour: "${prompt}"`);

  try {
    // 1. Soumission de l'opération de génération
    let operation = await ai.models.generateVideos({
      model: model,
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        aspectRatio: '16:9',
        durationSeconds: 8,
        personGeneration: PersonGeneration.ALLOW_ALL,
      },
    });

    console.log(`⏳ Opération démarrée. Nom de l'opération: ${operation.name}`);
    
    // 2. Boucle de Polling
    while (!operation.done) {
      console.log(`Video ${operation.name} en cours de génération. Vérification dans 10 secondes...`);
      await sleep(10000); 
      
      operation = await ai.operations.getVideosOperation({
        operation: operation,
        // NOTE: Certains SDK nécessitent cette option, mais nous laissons l'implémentation par défaut.
        // On se concentre sur l'accès correct au résultat final.
      });

      if (operation.error) {
        throw new Error(`Erreur API pendant la génération: ${operation.error.message}`);
      }
    }

    // 3. Traitement des résultats
    // Les résultats sont dans generatedVideos, contenant les objets Media.
    const generatedVideos = operation.response?.generatedVideos;
    
    if (!generatedVideos || generatedVideos.length === 0) {
      const errorMessage = operation.response?.error?.message || "La génération s'est terminée, mais aucune vidéo n'a été trouvée.";
      throw new Error(errorMessage);
    }

    summaryContent.push(`✅ Génération terminée! ${generatedVideos.length} vidéo(s) générée(s).`);

    // 4. Téléchargement des vidéos
    for (const [i, videoAsset] of generatedVideos.entries()) {
      // videoAsset est l'objet Media. On compte sur lui pour avoir 'uri'.
      const savedFileName = await downloadAndSaveVideo(videoAsset, i, apiKey);
      
      if (savedFileName) {
        summaryContent.push(`[Vidéo ${i + 1}] Téléchargée: ${savedFileName}`);
        savedFileNames.push(savedFileName);
      } else {
        // Log plus informatif pour le frontend si l'URI est manquante
        summaryContent.push(`[Vidéo ${i + 1}] ⚠️ Échec du téléchargement: URI manquante ou non-téléchargeable.`);
      }
    }
    
    if (savedFileNames.length === 0) {
        if (summaryContent.length === 1) { 
            summaryContent.push("Aucun fichier vidéo n'a pu être sauvegardé sur le disque.");
        }
    }

    return {
        content: summaryContent.join('\n'),
        filename: savedFileNames.length > 0 ? savedFileNames.join('; ') : "N/A"
    };

  } catch (error) {
    console.error("💥 Erreur lors de la génération de la vidéo:", error.message);
    throw error;
  } 
}