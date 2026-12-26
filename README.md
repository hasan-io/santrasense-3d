# SantraSense - AI Orchard Intelligence Platform

A 3D digital twin platform for orange orchard management with AI-powered disease detection, irrigation control, and yield estimation.

## Features

- **3D Orchard Twin**: Interactive 3D visualization of your orchard with real-time tree health states
- **AI Disease Detection**: Upload leaf images for automatic disease classification using Hugging Face models
- **Smart Irrigation**: Zone-based irrigation control with moisture monitoring
- **Precision Spraying**: Target only affected trees with AI-guided spray recommendations
- **Multi-language Support**: English, Hindi, and Marathi
- **Mobile Responsive**: Works on desktop and mobile devices

## Tech Stack

- **Frontend**: React 19, TypeScript, Three.js, Vite
- **3D Rendering**: Three.js with custom shaders for canopy rendering
- **Backend**: Vercel Serverless Functions
- **Database**: Supabase (PostgreSQL)
- **AI/ML**: Hugging Face Inference API (PlantVillage 38-class model)
- **Styling**: Tailwind CSS v4

## Project Structure

```
santrasense-3d/
├── api/                  # Vercel serverless functions
│   └── detect.ts        # Hugging Face inference endpoint
├── src/
│   ├── lib/             # Core utilities
│   │   ├── data.ts      # Supabase data layer
│   │   ├── detectClient.ts # Client-side detection API
│   │   ├── detectMapping.ts # Model output mapping
│   │   ├── metrics.ts   # Orchard metrics & analytics
│   │   ├── report.ts    # PDF report generation
│   │   └── supabase.ts  # Supabase client
│   ├── data/            # Static farm data & types
│   ├── three/           # 3D scene & rendering
│   ├── ui/              # React components
│   └── App.tsx          # Main application
├── supabase/
│   └── migrations/      # Database migrations
├── scripts/             # Utility scripts
├── vercel.json          # Vercel configuration
└── package.json
```

## Environment Variables

### Required for Development

Create a `.env.local` file in the project root:

```env
# Supabase
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Vercel (same as Supabase for client)
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# Hugging Face Inference API (server-side only)
HUGGINGFACE_API_KEY=your-hf-api-key
HF_MODEL_ID=linkanjarad/plant-disease-model
```

### Vercel Deployment

Add these environment variables in your Vercel project settings:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `HUGGINGFACE_API_KEY` (required for AI detection)
- `HF_MODEL_ID` (optional, defaults to `linkanjarad/plant-disease-model`)

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Supabase

1. Create a new Supabase project at https://supabase.com
2. Run the database migration:
   ```bash
   npm run seed
   ```
3. Update `.env.local` with your Supabase credentials

### 3. Set Up Hugging Face API Key

1. Get your API key from https://huggingface.co/settings/tokens
2. Add it to `.env.local` as `HUGGINGFACE_API_KEY`

### 4. Run Development Server

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

### 5. Deploy to Vercel

```bash
vercel
```

The vercel.json file is pre-configured to:
- Deploy `api/**/*.ts` as serverless functions
- Deploy the rest as a static site

## Database Schema

The Supabase database uses the following tables (see `supabase/migrations/0001_schema.sql`):

- `farms` - Farm locations and metadata
- `zones` - Irrigation zones (A, B, C, D)
- `trees` - Individual trees with health states
- `detections` - AI detection results
- `spray_actions` - Spray operation history
- `irrigation_actions` - Irrigation operation history
- `alerts` - System alerts

## AI Model

The platform uses the **linkanjarad/plant-disease-model** (MobileNetV2 fine-tuned on PlantVillage dataset) with 38 classes across 14 crops.

### Important Note

The PlantVillage model has **limited citrus disease coverage**:
- ✅ **Orange___Haunglongbing_(Citrus_greening)** - Citrus Greening (HLB)
- ❌ **No Citrus Canker class** - The model does not natively detect citrus canker

The application uses keyword mapping to identify canker-related labels, but since the model doesn't have a canker class, detections will be mapped to "other" or generic disease categories.

For citrus canker detection, consider fine-tuning a model on citrus-specific disease datasets.

### Model Classes (Raw Labels)

The model returns PlantVillage-style labels such as:
- `Apple___Apple_scab`
- `Apple___Black_rot`
- `Apple___Cedar_apple_rust`
- `Apple___healthy`
- `Orange___Haunglongbing_(Citrus_greening)`
- `Tomato___Bacterial_spot`
- `Tomato___Early_blight`
- ... (38 total classes)

These are mapped to SantraSense classes:
- `healthy`
- `citrus_canker` (via keyword matching)
- `leaf_miner`
- `water_stress`
- `other`

## Mobile Support

The application is fully responsive and works on:
- Desktop (Chrome, Firefox, Safari, Edge)
- Tablets
- Mobile phones (iOS & Android)

### Mobile Features

- **Camera Access**: Use device camera to capture leaf images
- **Touch Controls**: Pan, zoom, and orbit the 3D scene with touch gestures
- **Responsive UI**: All panels and modals adapt to screen size

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run seed` | Seed Supabase database |
| `npm run validate:model` | Test Hugging Face model connection |
| `npm run typecheck` | Run TypeScript type checking |

## Troubleshooting

### "Detection failed (500)" Error

This error occurs when:

1. **HUGGINGFACE_API_KEY is not set** in Vercel environment variables
   - Solution: Add `HUGGINGFACE_API_KEY` in your Vercel project settings

2. **API route not deployed**
   - Solution: Ensure `vercel.json` exists and Vercel detects the `api/` directory

3. **Model loading** on Hugging Face
   - Solution: Wait a few minutes and retry (model loads on first request)

4. **Rate limiting** by Hugging Face
   - Solution: Use a paid tier or wait for rate limit reset

### Camera Not Working

1. **Permission denied**
   - Solution: Grant camera permissions in your browser
   - Fallback: Use the upload button instead

2. **Mobile rear camera not used**
   - Solution: The app now uses `facingMode: "environment"` for rear camera

### 3D Scene Not Loading

1. **WebGL not supported**
   - Solution: Use a modern browser with WebGL support

2. **Large model size**
   - Solution: Wait for the scene to load (may take a few seconds)

## License

MIT License - Feel free to use and modify for your orchard management needs.

## Contributing

Pull requests are welcome! Please open an issue first for major changes.

---

**Built with ❤️ for Indian orange farmers**
