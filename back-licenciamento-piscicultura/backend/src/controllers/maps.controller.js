const fs = require("fs");
const path = require("path");
const axios = require("axios");
const sharp = require("sharp");

// ================= CONFIG =================
const WMS_HIDRO = "https://geoserver.pr.gov.br/geoserver/wms";
const WMS_SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export";
const IMAGE_SIZE = 800; 
const DOWNLOAD_SIZE_METERS = 800; 
const FINAL_AREA_M2 = 100000;
const TMP_DIR = path.join(process.cwd(), "tmp");

if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR);

// ================= UTILIDADES =================
function latLonTo3857(lat, lon) {
  const x = (lon * 20037508.34) / 180;
  let y = Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180);
  y = (y * 20037508.34) / 180;
  return { x, y };
}

function createBBox(x, y, sizeMeters) {
  const half = sizeMeters / 2;
  return { minX: x - half, minY: y - half, maxX: x + half, maxY: y + half };
}

function buildHydroURL(bbox) {
  const bboxParam = `${bbox.minX},${bbox.minY},${bbox.maxX},${bbox.maxY}`;
  return `${WMS_HIDRO}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=sema_aguasparana:hidrografia_integrada_lin_p4674_e50_a2015&STYLES=&FORMAT=image/png&TRANSPARENT=TRUE&SRS=EPSG:3857&BBOX=${bboxParam}&WIDTH=${IMAGE_SIZE}&HEIGHT=${IMAGE_SIZE}`;
}

function buildSatURL(bbox) {
  const bboxParam = `${bbox.minX},${bbox.minY},${bbox.maxX},${bbox.maxY}`;
  return `${WMS_SAT}?bbox=${bboxParam}&bboxSR=3857&imageSR=3857&size=${IMAGE_SIZE},${IMAGE_SIZE}&format=png&f=image`;
}

async function downloadImage(url, file) {
  const response = await axios.get(url, { 
    responseType: "arraybuffer",
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "image/webp,image/apng,image/*,*/*;q=0.8"
    }
  });
  fs.writeFileSync(file, response.data);
}

async function cropCenter(input, output, cropMeters, bboxSizeMeters) {
  const pixelsPerMeter = IMAGE_SIZE / bboxSizeMeters;
  const cropPixels = Math.round(cropMeters * pixelsPerMeter);
  const left = Math.round((IMAGE_SIZE - cropPixels) / 2);
  await sharp(input)
    .extract({ left, top: left, width: cropPixels, height: cropPixels })
    .toFile(output);
}

async function mergeImages(base, overlay, output) {
  await sharp(base)
    .composite([{ input: overlay }])
    .png()
    .toFile(output);
}

// ================= PIPELINE PRINCIPAL =================
async function generateMap(lat, lon, userId) {
  const { x, y } = latLonTo3857(lat, lon);
  const bbox = createBBox(x, y, DOWNLOAD_SIZE_METERS);
  
  const timestamp = Date.now();
  const satPath = path.join(TMP_DIR, `sat_${userId}_${timestamp}.png`);
  const hydroPath = path.join(TMP_DIR, `hydro_${userId}_${timestamp}.png`);
  const mergedPath = path.join(TMP_DIR, `merged_${userId}_${timestamp}.png`);
  const finalPath = path.join(TMP_DIR, `final_${userId}_${timestamp}.png`);

  try {
    await downloadImage(buildSatURL(bbox), satPath);
    await downloadImage(buildHydroURL(bbox), hydroPath);
    await mergeImages(satPath, hydroPath, mergedPath);
    
    const finalSideMeters = Math.sqrt(FINAL_AREA_M2);
    await cropCenter(mergedPath, finalPath, finalSideMeters, DOWNLOAD_SIZE_METERS);
    
    [satPath, hydroPath, mergedPath].forEach(file => {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    });

    return finalPath; 
  } catch (error) {
    console.error("Erro na geração do mapa:", error);
    throw error;
  }
}

module.exports = { generateMap };