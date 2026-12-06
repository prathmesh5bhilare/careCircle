# CareCircle

CareCircle gives families one workspace for an elderly parent's medication schedule, IVR reminders, intake history, vitals, documents, and doctor visits. The patient can use a keypad phone. A nurse can confirm a due dose using the QR sticker on the medicine strip.

## Project structure

```text
client/
  src/
    App.jsx                   Browser routing and authenticated workspace
    api.js                    REST client and session handling
    index.css                 Layout and clinical palette tokens
    components/               Schedule, analytics, vault, visits, safety and public views
  .env.example
  vercel.json
  vite.config.js
server/
  models/                     Accounts, sessions, families, patients, doses and clinical records
  routes/                     Auth, workspace/public APIs, validation and signed IVR webhooks
  services/                   Scheduling, dose transactions, OCR and document storage
  .env.example
  server.js                   HTTP and Socket.io entry point
render.yaml
```

## Investor demo and CareSaathi

Open the public home page and select **Launch Demo**. Each guest receives a separate family workspace with fictional Marathi patient records and a two-week intake history. Guest profiles use the keypad simulator. Browser audio and dictation depend on the voices and speech features installed on the device. The personal profile, Aai, and Baba have separate records.

The workspace routes include `/app/my-health`, `/app/family`, `/app/consult-doctor`, `/app/medications`, `/app/scanner`, `/app/history`, `/app/vitals-labs`, `/app/family-refills`, and `/app/emergency`. Doctor visits remain accessible from Overview.

Open CareSaathi with Ctrl+K or Cmd+K. Public pages provide navigation help. Authenticated workspaces can query their patient's records. The local fallback answers common questions from MongoDB. To enable generative answers, set `CARE_AI_KEY`, `CARE_AI_URL`, and `CARE_AI_MODEL` in the backend deployment environment. Use a trusted chat-completions endpoint authorized to process patient records. Enabling it sends the caregiver's question, medication records, recent intake, vitals, allergies, and lab notes to that provider. When asked about a lab report, CareSaathi reads the latest upload and caches a short excerpt. It reads selectable text from the first three PDF pages and uses English OCR for images. Image-only PDFs fall back to recorded notes.

## Personal profiles and consultations

Registration creates a personal profile and a family workspace. Existing accounts receive a personal profile on first use. Existing parent profiles are listed under Family Circle Mates. Signed-in requests select a member using the X-Care-Member header. The API checks access on each request. Personal profiles are private to their account. Family mates are shared with family caregivers.

Consultation specialists, fees, availability and video stages are simulated. Room chat uses authenticated Socket.io updates and persists messages in MongoDB. The share toggle records the active tablets, allergies and recent lab references at booking. Only consented rooms expose their snapshot and report downloads. Guest prescriptions use fictional ingredients. In a real profile, a caregiver must enter and verify an existing clinician-issued prescription. Allergy and duplicate-salt checks run before it enters the medication schedule.

For password reset email, configure RESET_EMAIL_KEY and RESET_EMAIL_FROM on Render with a Resend API key and verified sender. Reset links target CLIENT_URL and expire in 15 minutes. Set VITE_SUPPORT_PHONE on Vercel if the public call button should dial a support line.

## Local development

Use Node.js 24 and MongoDB in replica-set mode. Signup and dose confirmation use MongoDB transactions.

1. Start a local replica set. For a new local instance, create an empty data directory, run `mongod --dbpath <data-directory> --replSet rs0 --bind_ip localhost`, then run `mongosh --eval "rs.initiate()"` once. You can also use a development Atlas cluster.
2. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Set `MONGO_URI` and generate a secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
3. In `server`, run `npm ci` and `npm run dev`. In a second terminal, run `npm ci` and `npm run dev` in `client`.
4. Open `http://localhost:5173` and create a family workspace. The owner creates the patient profile and can generate a six-digit, single-use, 30-minute invite code. The invitee enters the code in the registration form.
5. With Twilio disabled, use **Simulate IVR** to practice the keypad flow. Use **Mark taken** to record a dose. The public strip link presents a dose only once its scheduled time arrives and for up to 90 minutes afterward.

The owner controls the patient profile, public emergency card, invite codes, and medication archiving. Caregivers share routine care changes. The browser uses a JWT bearer token (tab storage by default, persistent browser storage with Remember me) with an eight-hour server-side session. Socket.io authorizes the same session and sends events to its family room.

## Deploy to MongoDB Atlas, Render, and Vercel

### 1. MongoDB Atlas

1. Create a cluster and a dedicated database user with read/write access to the `carecircle` database.
2. In Atlas Network Access, add the Render service's outbound IP ranges. Add your development IP only if you plan to connect from your machine.
3. Copy Atlas's Node.js driver URI. Use the dedicated credentials, URL-encode password characters as needed, and include `/carecircle` before the query string.

[Atlas connection setup](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)

### 2. Render backend

1. Push this project to a Git repository. Use the included Blueprint or create a **Node Web Service**. Set the root directory to `server`, build command to `npm ci`, start command to `npm start`, and health check path to `/api/health`.
2. Set `NODE_VERSION=24`, `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, and `TRUST_PROXY_HOPS=1` for the standard Render proxy. Render supplies `PORT`. Set `CLIENT_URL` to the final Vercel origin, such as `https://carecircle.example.com`. Update it after creating the Vercel project if needed.
3. Configure a private S3 bucket for clinical files. Set `S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` for a storage identity with object read, put, and delete access to that bucket. For compatible object storage, set `S3_ENDPOINT` as well. A mounted persistent disk is supported through `FILE_DIRECTORY`. In production, uploads require one of these two storage configurations.
4. For real calls, set `PUBLIC_URL` to the Render HTTPS origin and supply `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VIRTUAL_NUMBER`. Test **Call now** with a verified recipient. Set `ENABLE_SCHEDULED_CALLS=true` after testing the reminder prompts, keypad confirmation, and completion callback. Keep one always-on backend instance for the in-process scheduler and Socket.io rooms.
5. Verify that `https://<render-host>/api/health` returns HTTP 200 and `{"status":"ok"}`.

[Render deploy health checks](https://render.com/docs/health-checks)

#### Scheduled Exotel calls

In Exotel, create a call flow with a Greeting applet followed by Hangup. Copy its flow URL and get an outbound-capable ExoPhone plus your Account SID, API Key and API Token. For a college demo, ask Exotel to confirm that your trial account can call a verified Indian test number using its outbound call API. Outbound API access may require KYC.

Choose how your callers hear the reminder:

- **One Marathi recording for everyone:** Add the Marathi recording in the Greeting applet. Set `EXOTEL_MESSAGE_MODE=recorded`. Use a generic demo message. No speech API key is required.
- **Read the saved spoken description:** In the Greeting applet, choose **Read text like a robot** and enter `https://YOUR-RENDER-HOST/api/exotel/greeting`. Set `EXOTEL_MESSAGE_MODE=dynamic`, `PUBLIC_URL` to your HTTPS Render backend origin, and add `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` from your Azure Speech resource. CareCircle sends the spoken description to Azure to create the audio and provides Exotel a short-lived link to play it. The phone number goes to Exotel. Select Marathi on the profile and write the description in Marathi.

In Render, set `CALL_PROVIDER=exotel`, `EXOTEL_ACCOUNT_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_CALLER_ID`, and `EXOTEL_FLOW_URL`. Set `EXOTEL_REGION=in` for Mumbai or `sg` for Singapore. Leave `ENABLE_SCHEDULED_CALLS=false` for the first live test and redeploy. Deploy the matching client to Vercel.

Test **Call now** on a practice dose for your own verified +91 mobile number. After the recording plays, enable `ENABLE_SCHEDULED_CALLS=true` and redeploy. Under **Medication & IVR → Regional calls**, enable automatic calls for that profile and schedule a fresh practice reminder a few minutes ahead. The scheduler requests one Exotel call per dose. Playback leaves intake pending so a caregiver can record what actually happened. Use an always-on backend for unattended calls.

**To collect keypad responses**, put a **Gather** applet after **Greeting**. Record the prompt “औषध घेतले असेल तर एक दाबा. अजून घेतले नसेल तर दोन दाबा.” Configure Gather to accept one digit. Under its input-received branch, add a **Passthru** applet with `https://YOUR-RENDER-HOST/api/exotel/keypress`, followed by **Hangup**. Set the no-input branch to **Hangup**. In Render, set `PUBLIC_URL` to the HTTPS backend origin and set `EXOTEL_KEYPAD_ENABLED=true`. Leave this flag off until the updated flow is saved.

Pressing **1** records the dose as taken and cancels the retry. Pressing **2** leaves the dose pending and schedules another call 30 minutes after the keypress. A call with no response leaves the next attempt due 30 minutes after dispatch. CareCircle makes at most three attempts per dose within its 90-minute reminder window, then marks an unconfirmed dose missed. Test on an opted-in practice profile and leave real doses on their prescribed schedule. [Exotel Gather setup](https://support.exotel.com/support/solutions/articles/3000084635-working-with-gather-applet)

[Exotel outbound call API](https://developer.exotel.com/docs/agentstream/connect-voice-ai-flow) · [Exotel dynamic greeting](https://support.exotel.com/support/solutions/articles/48285-greeting-using-dynamic-text-or-audio-from-url) · [Azure speech synthesis](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech)

### 3. Vercel frontend

For an outbound trial call, set `TWILIO_CALL_MODE=trial-template` on the backend with your Twilio credentials and voice number. This mode uses Twilio's sample greeting and does not require a public voice webhook. Test **Call now (trial)** on a pending dose in a non-demo profile with your verified phone number. To automate future calls, set `ENABLE_SCHEDULED_CALLS=true`, restart the backend, then select **Automatically call this profile’s phone at medication times** under **Regional calls**. Each dose gets one trial call attempt. Use **Mark taken** to record actual intake. To use CareCircle’s Marathi prompts and keypad confirmation with a supported account, select `TWILIO_CALL_MODE=custom` and configure the public HTTPS backend origin.

1. Import the repository as a Vite project and set the root directory to `client`. Use Node.js 24, install with `npm ci`, build with `npm run build`, and publish `dist`.
2. Set both `VITE_API_URL` and `VITE_SOCKET_URL` to the Render HTTPS origin with no path suffix. Deploy the frontend and confirm that Render's `CLIENT_URL` matches its exact origin.
3. Create a test family, join from a second browser session with an invite, and verify live status from both sessions. Create a separate family to verify isolation.
4. Upload and preview a sample lab PDF. Export a doctor visit brief and open its embedded lab attachments in a PDF viewer that supports attachments. Print a test strip sticker and refresh its public route directly. Enable a sample emergency card and refresh its route directly as well.

A Railway deployment can use the same `server` root, start command, health path, and environment. Set proxy hops according to that service's network configuration.

[Vercel SPA routing](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404)

## Existing data

The old demo used a database-wide bootstrap and had no authenticated owner. Existing data remains in MongoDB. Enroll a legacy profile by creating its destination owner account, leaving that workspace's patient profile empty, and running the adoption command below with the legacy patient ID and owner email. The command reassigns the patient while preserving medication and dose references and rotates its public links. Reprint medicine stickers after adoption.

```sh
cd server
node adopt-legacy-patient.js <patient-object-id> <owner-email>
```

Review the patient's time zone, prescribed salts, contact permissions, and stock before enabling scheduled calls. Adopt from a database backup or development copy first when working with existing patient records.

## Clinical data behavior

- The medication check compares entered generic salts with recorded allergy and active-medication ingredients. OCR and brand lookups are suggestions that caregivers verify against the prescription.
- The dashboard computes adherence from doses due so far. The calendar and trends use the patient time zone. The dose table exposes the available intake history and exports its current filter.
- The one-page visit brief includes the latest recorded BP/glucose readings, active medications, checklist, and recent lab report references. The four most recent labs are embedded as attachments. The printed page includes the visible summary.
- The refill message uses each medication's configured strip size and current stock. Review the resulting message before sharing it with a pharmacy.
- The emergency card starts disabled. Its public payload includes the patient name, blood group, listed allergies, conditions, active salts, and the contacts selected for sharing.

