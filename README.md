<div align="center">

# 🍊 SantraSense 3D

### AI-powered orchard intelligence for orange (santra) growers in Vidarbha

![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

<br>

<img width="1672" height="941" alt="SantraSense 3D Smart Orchard Intelligence" src="https://github.com/user-attachments/assets/d902ae6f-3230-4e59-8172-43193dce1ce8" />


</div>

---

SantraSense is an orchard management platform for orange growers in Vidarbha, covering farms in **Nagpur, Amravati, Wardha, Narkhed, and Yavatmal**. It brings together a **3D view of the orchard**, **AI classification of leaf and fruit photos**, **live weather**, and **targeted spray and irrigation planning** in one dashboard.

> 💡 A grower sees which zones and which individual trees need attention, and acts only on those.

---

## ✨ Features

| | Feature | What it does |
|:-:|---|---|
| 🌳 | **3D orchard view** | Three.js model of the farm with 48 trees across Zones A to D, each coloured by its latest health status |
| 📷 | **Image-based detection** | Upload a leaf or fruit photo from a phone or drone camera. The result and confidence score are saved against the tree and scan date |
| 🚨 | **Automatic alerts** | A detection creates an alert with a priority level, shown in the alerts list and the mobile view |
| 🎯 | **Targeted spray approval** | Only flagged trees are included. The approval screen shows trees treated out of 48 and the estimated chemical saving |
| 💧 | **Irrigation records** | Soil moisture entered per zone. Zones below 20% are flagged. Irrigation actions are stored with zone, time, and volume |
| 🌦️ | **Live weather and spray safety** | Temperature, humidity, rain probability, and a 5-day forecast from Open-Meteo. Spray is blocked if rain is forecast within 6 hours |
| 📄 | **Farm health report** | Health score, zone breakdown, detections with photos, actions taken, and a stored report ID. Exportable as PDF |
| 📲 | **Farmer communication** | WhatsApp share through a pre-filled `wa.me` link. Alerts read aloud in English, Hindi, or Marathi |
| 🌐 | **Three languages** | English, Hindi, and Marathi across all screens and labels |
| 📱 | **Responsive** | Desktop, tablet, and mobile. Phone cameras use the rear camera for leaf capture |

<img width="1199" height="1312" alt="image" src="https://github.com/user-attachments/assets/7f4499ab-1e1c-4470-8d5e-915472f280d1" />

<img width="450" height="523" alt="Screenshot 2026-12-26 142255" src="https://github.com/user-attachments/assets/0d8dbcc5-3f2a-443c-9594-eedf71300655" />

<img width="470" height="399" alt="Screenshot 2026-12-26 150946" src="https://github.com/user-attachments/assets/0516fad2-1df6-4562-a733-6a2fa4583e66" />

<img width="448" height="525" alt="image" src="https://github.com/user-attachments/assets/ccd48ce3-d757-4296-8808-f8908395f04b" />

<img width="437" height="573" alt="Screenshot 2026-12-26 151150" src="https://github.com/user-attachments/assets/01a76e66-eca5-40f6-98e1-c9f1a6a0c169" />

---

## 🔄 How the workflow runs

| Step | Stage | What happens |
|:-:|---|---|
| 1️⃣ | **Select a farm** | Nagpur, Amravati, Wardha, Narkhed, or Yavatmal. Each farm has its own coordinates, weather, and tree and zone records |
| 2️⃣ | **Scan** | The 3D view shows the orchard grid. Drone or phone images are linked to the tree and zone they came from. The platform does not control the drone's flight |
| 3️⃣ | **Classify** | The photo goes to the AI model. The result and confidence score are saved |
| 4️⃣ | **Map** | Each tree is coloured by its latest status: 🟢 healthy, 🟡 stressed, 🔴 diseased, or ⚪ unscanned |
| 5️⃣ | **Alert** | Detections create prioritised alerts |
| 6️⃣ | **Approve spray** | Only flagged trees are included. Blocked if rain is forecast within 6 hours |
| 7️⃣ | **Log irrigation** | Logged per zone. The moisture reading updates when the next reading is entered |
| 8️⃣ | **Report** | Generated from stored data and exportable as PDF |

<img width="1536" height="1024" alt="image" src="https://github.com/user-attachments/assets/006c799e-e72f-4596-a870-38bd1d64d6ee" />

---

## 🏗️ Architecture

| Layer | Technology |
|---|---|
| 🖥️ Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| 🧊 3D rendering | Three.js with custom shaders for canopy rendering |
| ⚙️ Serverless functions | Vercel (`api/**/*.ts`) |
| 🗄️ Database | Supabase (PostgreSQL) |
| 🤖 Image classification | Hugging Face Inference API, `linkanjarad/plant-disease-model` |
| 🌤️ Weather | Open-Meteo (no API key required) |
| 🚀 Hosting | Vercel |

---

## 📁 Project structure

```
santrasense-3d/
├── 📂 api/                      # Vercel serverless functions
│   └── detect.ts                # Hugging Face inference endpoint
├── 📂 src/
│   ├── 📂 lib/                  # Core utilities
│   │   ├── data.ts              # Supabase data layer
│   │   ├── detectClient.ts      # Client-side detection API
│   │   ├── detectMapping.ts     # Model output mapping to app classes
│   │   ├── metrics.ts           # Health score, zone health, yield, and impact formulas
│   │   ├── report.ts            # PDF report generation
│   │   └── supabase.ts          # Supabase client
│   ├── 📂 data/                 # Farm data and types (farm.ts)
│   ├── 📂 three/                # 3D scene and rendering
│   ├── 📂 ui/                   # React components
│   └── App.tsx                  # Main application
├── 📂 supabase/
│   └── migrations/              # Database migrations
├── 📂 scripts/                  # Utility scripts (seed, model validation)
├── vercel.json                  # Vercel configuration
└── package.json
```

---

## 🚀 Getting started

### Prerequisites

- ✅ Node.js **[add the minimum version used in development]**
- ✅ A Supabase project → https://supabase.com
- ✅ A Hugging Face access token → https://huggingface.co/settings/tokens

### Step-by-step setup

```bash
# 1. Install dependencies
npm install

# 2. Seed the farms, zones, and trees from src/data/farm.ts
#    (apply supabase/migrations/ first, for example 0001_schema.sql in the Supabase SQL editor)
npm run seed

# 3. Create your local environment file
cp .env.example .env.local      # then fill in the values

# 4. Start the development server
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 🔐 Environment variables

> 🔒 Values are never committed to the repository.

| Variable | Used by | Required | Description |
|---|---|:-:|---|
| `VITE_SUPABASE_URL` | Browser | ✅ | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser | ✅ | Supabase anon (public) key |
| `SUPABASE_URL` | Server and seed script | ✅ | Same project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Seed script and server only | 🌱 for seeding | Service role key. **Never expose in the browser.** |
| `HUGGINGFACE_API_KEY` | Server only (`api/detect.ts`) | ✅ for AI detection | Hugging Face access token |
| `HF_MODEL_ID` | Server only | ⬜ optional | Defaults to `linkanjarad/plant-disease-model` |

---

## ☁️ Deploy to Vercel

1. Import the repository into Vercel.
2. Add these variables in **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `HUGGINGFACE_API_KEY`
   - `HF_MODEL_ID` (optional)
3. Deploy. `vercel.json` is configured to:
   - 🔧 deploy `api/**/*.ts` as serverless functions;
   - 🌐 deploy the rest of the project as a static site.

---

## 🧠 AI model

| | |
|---|---|
| **Model** | `linkanjarad/plant-disease-model`: MobileNetV2 fine-tuned on PlantVillage |
| **Coverage** | 38 classes across 14 crops |
| **Served by** | Hugging Face Inference API, called from `api/detect.ts` so the key stays on the server |
| **Label mapping** | `src/lib/detectMapping.ts` maps model labels to the five app classes |

**Why this model:** ****Why Hugging Face?** We chose Hugging Face Inference API for server-side processing, reduced device requirements, secure API key handling, and easier future model upgrades.**

**Validation:** The model was checked against the six reference images in `public/images/`.

> ⚠️ Six images are too few to establish field accuracy. This check is an initial validation only.

### 🍊 Citrus class coverage

| App class | How it is produced | Status |
|---|---|:-:|
| 🟢 Healthy | Model label for a healthy plant | ⚠️ Confirm for orange **[confirm]** |
| 🟠 Citrus canker | Keyword match on model labels | ❌ No canker class in the model |
| 🟤 Leaf miner | Keyword match on model labels | ❌ No leaf miner class in the model |
| 🔵 Water stress | Keyword match on model labels | ❌ No water stress class in the model |
| ⚪ Other | Any label that does not match the above | ✅ Used for all unmatched labels |
| 🍋 Citrus greening (HLB) | `Orange___Haunglongbing_(Citrus_greening)` | ✅ Supported. Mapped to **[confirm: "other" or a dedicated class]** |

---

## 📚 Data sources

- 🌤️ **Weather:** [Open-Meteo](https://open-meteo.com). Free, no API key.
- 🤖 **AI model:** `linkanjarad/plant-disease-model` on Hugging Face.
- 🦠 **Training dataset:** PlantVillage. Hughes, D. P. and Salathé, M. (2015). *An open access repository of images on plant health to enable the development of mobile disease diagnostics.* arXiv:1511.08060.
- 📍 **Farm coordinates and zone layout:** `src/data/farm.ts`.

---

## 🛠️ Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build |
| `npm run seed` | Seed the Supabase database from `src/data/farm.ts` |
| `npm run validate:model` | Test the Hugging Face model connection |
| `npm run typecheck` | Run TypeScript type checking |
| `npm test` | Run the Vitest suite (metrics, i18n key parity, report mapping, spray-target selection) |

> **[Confirm each script name against package.json after the package is renamed to `santrasense`.]**

---

## ⚠️ Limitations

> These are stated plainly so you know what the platform does and does not do today.

- 🦠 **Citrus canker, leaf miner, and water stress are not detected by the model.** The model has no classes for these conditions. Results mapped to these app classes come from keyword matching and are not reliable. A citrus-trained model is needed before these results can be relied on.
- 🧪 **Validation is limited.** The check on six reference images is an initial validation only. It is not a measure of field accuracy.
- 📊 **The confidence score is the model's output score.** It is not a measured accuracy for the orchard.
- 🛰️ **No NDVI.** NDVI needs near-infrared imagery, which phone and standard drone cameras do not capture. The vegetation health map uses visible-band (RGB) imagery.
- 🚁 **No drone control.** The platform works with the images. It does not fly the drone.
- 📡 **No sensor readings.** Soil moisture is entered manually. The platform does not read soil sensors and does not control irrigation valves.
- 🍎 **Yield is a planning estimate.** The app does not count fruit in images. The estimate uses tree counts and the assumptions in `src/lib/metrics.ts`.
- 👨‍🌾 **Spray is carried out by the grower or operator.** The app records the approved plan. It does not spray.
- 🧮 **Chemical saving assumes equal spray volume per tree.** The saving is calculated by tree count.
- 🌧️ **Weather forecasts vary in accuracy.** The spray-safety check is only as reliable as the Open-Meteo forecast.
- 💬 **WhatsApp sharing uses a pre-filled `wa.me` link.** The app does not send messages through the WhatsApp Business API. **[Update this line if Twilio WhatsApp sending is built.]**
- 🔊 **Voice read-out depends on the browser.** If the browser has no voice for Hindi or Marathi, the alert is shown as text.
- ⏳ **Hugging Face free tier has rate limits.** The first request after a cold start can take a few seconds while the model loads.
- 📷 **Camera capture needs HTTPS and permission.** Use the upload button if the camera is blocked.
- 🏡 **Only the five farms in the database are configured.** Other orchards need their own coordinates and tree records.
- 🌍 **Tested on orange orchards only.** The model and rules have not been tested on other citrus varieties or regions.

---

## 🗺️ Roadmap

> 🔜 The following are **planned** and are **not** part of the current build.

| | Planned feature | Summary |
|:-:|---|---|
| 📞 | **Keypad-phone access (IVR)** | A voice-call line for farmers without smartphones, with menus in English, Hindi, and Marathi |
| 🌱 | **IoT-based irrigation automation** | Soil moisture sensors in each zone feeding a controller that opens and closes zone valves |
| 🎙️ | **Voice input** | Spoken questions in Hindi and Marathi |

<img width="957" height="531" alt="ss3d" src="https://github.com/user-attachments/assets/e48b79b2-6126-4655-b3a4-e9d7d1e55634" />


---

## 🩺 Troubleshooting

<details>
<summary><b>❌ "Detection failed (500)"</b></summary>

- `HUGGINGFACE_API_KEY` is not set. Add it in the Vercel project settings, or in `.env.local` for local development.
- The API route is not deployed. Confirm that `vercel.json` exists and that Vercel detects the `api/` directory.
- The model is still loading on Hugging Face. Wait a few minutes and retry.
- Hugging Face rate limit reached. Wait for the limit to reset or use a paid tier.

</details>

<details>
<summary><b>📷 Camera not working</b></summary>

- Permission denied. Grant camera permission in the browser settings, or use the upload button.
- The rear camera is not used. The app requests `facingMode: "environment"`. Some devices ignore this request.

</details>

<details>
<summary><b>🧊 3D scene not loading</b></summary>

- WebGL is not supported. Use a current browser with WebGL enabled.
- The scene is large. Wait a few seconds on the first load.

</details>

---

## 🤝 Contributing

Pull requests are welcome. Please open an issue first for major changes.

## 📝 License

MIT License.

---

<div align="center">

**Built for Indian orange farmers 🇮🇳🍊**

</div>
