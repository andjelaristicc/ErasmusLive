# ErasmusLive 🎓

Interactive polling & quiz platform for Erasmus+ projects. A free, open-source alternative to Mentimeter.

## Features

### 📊 Polls & Feedback
- **Multiple Choice** – Vote on options with live bar chart
- **Word Cloud** – Collect keywords, visualised as a word cloud
- **Star Rating** – 5 or 10 star scale with average
- **Scale / NPS** – Agreement scale (1–10)
- **Open Question** – Free text responses streamed live
- **Emoji Reaction** – Quick mood check

### 🎮 Games & Quizzes (Kahoot-style)
- **Classic Quiz** – Multiple choice with a correct answer revealed at the end
- **Speed Quiz** – Countdown timer, Kahoot-style with colours per option
- **True / False** – Quick binary decisions with reveal
- **Ranking** – Drag-and-drop items into order
- **Random Picker** – Spin wheel to randomly select a participant

### 📁 Templates
- **Evening Reflection** – Daily debrief for Erasmus+ groups
- **Icebreaker** – Getting-to-know-you activity
- **Kahoot-Style Game** – Pre-built speed quiz about Erasmus+

## How it works

1. **Build** a session using the editor
2. **Present** on your laptop – a session code + QR code is generated
3. **Participants** join on their phones by scanning the QR code or entering the code at your hosted URL
4. **Results** are saved locally and can be exported as JSON or CSV for your final report

## Deployment on Netlify

### Option 1 – Netlify Drop (easiest, ~30 seconds)
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag the entire `erasmuslive` folder onto the page
3. Done! Copy the URL and share with participants

### Option 2 – Netlify CLI
```bash
npm install -g netlify-cli
netlify deploy --prod --dir .
```

### Option 3 – GitHub + Netlify
1. Push this folder to a GitHub repo
2. Go to [app.netlify.com](https://app.netlify.com) → "Add new site" → "Import from Git"
3. Select your repo, set publish directory to `.`
4. Deploy

## Important note on real-time sync

ErasmusLive uses `localStorage` for data storage, which means:

- **Same device, same browser**: Presenter and participant views sync perfectly (great for demos)
- **Across devices on the same network**: Works when hosted on Netlify (or any web server) — all devices share the same hosted URL and the app uses `localStorage` polling
- **Cross-device sync**: For full multi-device real-time sync (participants on their own phones), all participants must visit the **same hosted URL** (e.g. `https://your-site.netlify.app`)

> For a classroom/group setting: host on Netlify, project your screen, participants open the URL on their phones.

## Export for final report

Go to **Results → Export CSV** to download a spreadsheet-ready file with all sessions, slides, participant names, answers, and timestamps.

## License

MIT – free to use, modify, and distribute for Erasmus+ projects.
