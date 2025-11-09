// backend/utils/utils.js
// Fonctions utilitaires pour la manipulation de fichiers binaires et les téléchargements.

import fs from 'fs/promises';
import path from 'path';
import axios from 'axios';
import { fileURLToPath } from 'url';

// Détermination du chemin absolu du répertoire actuel
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Sauvegarde un buffer de données binaires dans un fichier local.
 * @param {string} filename Le nom complet du fichier (incluant l'extension).
 * @param {Buffer} buffer Le buffer binaire des données.
 * @returns {Promise<string>} Le nom du fichier sauvegardé.
 */
export async function saveBinaryFile(filename, buffer) {
  const projectRoot = path.resolve(__dirname, '../..'); 
  const outputDir = path.join(projectRoot, 'generated_assets');
  
  await fs.mkdir(outputDir, { recursive: true });
  
  const fullPath = path.join(outputDir, filename);
  
  await fs.writeFile(fullPath, buffer);
  console.log(`💾 Fichier sauvegardé : ${fullPath}`);
  return filename; 
}

/**
 * Détermine l'extension de fichier à partir du type MIME.
 * @param {string} mimeType Le type MIME (ex: 'image/jpeg').
 * @returns {string} L'extension de fichier (ex: 'jpeg').
 */
export function getFileExtension(mimeType) {
  const parts = mimeType.split('/');
  return parts.length > 1 ? parts[1].toLowerCase().replace('video/', '') : 'bin';
}

/**
 * Télécharge et sauvegarde une vidéo générée par l'API GenAI.
 * 🚨 CORRECTION CRITIQUE : Utilise le chemin d'URI historiquement correct pour Veo (video.uri) et ajoute la clé API comme paramètre.
 * @param {Object} video L'objet vidéo (asset) retourné par l'opération.
 * @param {number} index L'index de la vidéo.
 * @param {string} apiKey La clé API pour l'authentification lors du téléchargement.
 * @returns {Promise<string|null>} Le nom du fichier sauvegardé ou null en cas d'échec.
 */
export async function downloadAndSaveVideo(video, index, apiKey) {
  // 🚨 CORRECTION: Utilise le chemin d'accès correct selon votre historique: video.video.uri
  const videoUri = video?.video?.uri; 
  
  if (!videoUri) {
    console.warn(`⚠️ Téléchargement ignoré pour l'index ${index} : URI de vidéo manquante.`);
    // Ceci nous donnera une idée de la structure si ce chemin est encore faux
    console.warn(`[DEBUG] Objet asset vidéo reçu (Max 200 chars): ${JSON.stringify(video).substring(0, 200)}...`); 
    return null; 
  }
  
  try {
    const mimeType = video.mimeType || 'video/mp4';
    const fileExtension = getFileExtension(mimeType);
    const fileName = `generated_video_${Date.now()}_${index}.${fileExtension}`;
    
    // 🚨 CORRECTION: Ajout de la clé API comme paramètre de requête pour le téléchargement (méthode fiable pour les URIs Veo)
    const downloadUrl = `${videoUri}&key=${apiKey}`; 

    console.log(`⬇️ Démarrage du téléchargement de la vidéo ${index} (${fileName}) depuis ${downloadUrl.substring(0, 80)}...`);
    
    const response = await axios({
      method: 'GET',
      url: downloadUrl, // Utilisation de l'URL avec la clé
      responseType: 'arraybuffer',
      // Suppression du header Authorization: Bearer, car la clé est déjà dans l'URL
      headers: {}, 
    });

    const buffer = Buffer.from(response.data);
    const savedFileName = await saveBinaryFile(fileName, buffer);
    
    console.log(`✅ Vidéo ${index} téléchargée et sauvegardée.`);
    return savedFileName; 
    
  } catch (error) {
    console.error(`💥 Échec du téléchargement de la vidéo ${index} (URL de base: ${videoUri}):`, error.message);
    return null; 
  }
}