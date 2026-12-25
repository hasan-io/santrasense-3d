#!/usr/bin/env node
// Validate the HuggingFace plant disease model by running a test inference.
// Run: npm run validate:model

const hfApiKey = process.env.HUGGINGFACE_API_KEY;
const modelId = process.env.HF_MODEL_ID || "linkanjarad/plant-disease-model";

if (!hfApiKey) {
  console.error("❌ Missing HUGGINGFACE_API_KEY in environment");
  process.exit(1);
}

const apiUrl = `https://api-inference.huggingface.co/models/${modelId}`;

async function validate() {
  console.log(`🔍 Validating model: ${modelId}\n`);

  // Use a real test image URL (PlantVillage healthy citrus)
  const testImageUrl = "https://raw.githubusercontent.com/spMohanty/PlantVillage-Dataset/master/color/Citrus___Healthy/0001.JPG";
  
  try {
    // First fetch the test image
    const imageRes = await fetch(testImageUrl);
    if (!imageRes.ok) {
      console.error(`❌ Could not download test image (${imageRes.status})`);
      process.exit(1);
    }
    const imageBuffer = await imageRes.arrayBuffer();
    
    console.log("✓ Test image downloaded\n");

    // Now call HF API
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${hfApiKey}`,
        "Content-Type": "image/jpeg",
      },
      body: Buffer.from(imageBuffer),
    });

    console.log(`📊 HF API Response Status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Model validation failed (${response.status}):`);
      console.error(errorText.slice(0, 500));
      process.exit(1);
    }

    const result = await response.json();
    console.log("\n✅ Model is accessible and responding");
    console.log("\n📋 RAW MODEL OUTPUT (before keyword mapping):");
    console.log(JSON.stringify(result, null, 2));
    
    console.log("\n🏷️  Model Classes (raw labels):");
    if (Array.isArray(result)) {
      result.forEach((pred, i) => {
        console.log(`  ${i + 1}. ${pred.label} (confidence: ${(pred.score * 100).toFixed(2)}%)`);
      });
    } else if (result && Array.isArray(result[0])) {
      result[0].forEach((pred, i) => {
        console.log(`  ${i + 1}. ${pred.label} (confidence: ${(pred.score * 100).toFixed(2)}%)`);
      });
    }
  } catch (err) {
    console.error("❌ Model validation failed:", err.message);
    process.exit(1);
  }
}

validate();
