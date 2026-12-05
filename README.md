# ✨ Terra AI

### Intelligent Assistant — Chat, Code, Analyze

A full-stack AI chatbot powered by **Groq LPU inference**, with multi-file analysis, image understanding, voice input, and Hindi / Hinglish support.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel)](https://terra-ai-agqz.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](#-deployment)
[![TypeScript](https://img.shields.io/badge/TypeScript-96.4%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Database-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

**[🚀 Live Demo](https://terra-ai-agqz.vercel.app)** · **[🐞 Report a Bug](https://github.com/umeshgadakar/TERRA--AI/issues)** · **[💡 Request a Feature](https://github.com/umeshgadakar/TERRA--AI/issues)**

![Terra AI Screenshot](docs/screenshot.png)

---

## 📖 Table of Contents

- [About the Project](#-about-the-project)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Running Tests](#-running-tests)
- [Deployment](#-deployment)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌍 About the Project

**Terra AI** is a modern, responsive AI chat assistant built with a React + TypeScript frontend and a Node.js + TypeScript backend. It uses the **Groq API** for extremely fast LLM inference and lets users go beyond plain text by uploading documents, spreadsheets, and photos and asking questions about them.

Whether you want to understand a tricky concept, debug production code, or chat in Hinglish, Terra AI gives you a clean, distraction-free interface to do it.

---

## 🚀 Features

| Feature | Description |
| --- | --- |
| 💬 **Intelligent Chat** | Fast, streaming-quality responses powered by Groq LPU inference |
| 🤖 **Multiple Models** | Switch between models (e.g. GPT-OSS 120B) from the model selector |
| 📎 **Multi-file Analysis** | Upload and analyze PDF, DOC/DOCX, XLS/XLSX, CSV, and TXT files |
| 🖼️ **Image Understanding** | Upload PNG, JPG, JPEG, or WEBP images — or take a photo with your device camera |
| 🎙️ **Voice Input** | Dictate your prompts using the built-in microphone button |
| 🗣️ **Hindi / Hinglish Support** | Natural multilingual conversations and explanations |
| 🗂️ **Conversation History** | Save, revisit, and search past chats from the sidebar |
| 🌗 **Dark / Light Theme** | Comfortable reading in any environment |
| 📱 **Responsive UI** | Works smoothly on desktop and mobile |

---

## 🛠 Tech Stack

**Frontend**
- [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) — build tooling
- [Tailwind CSS](https://tailwindcss.com/) — styling

**Backend**
- [Node.js](https://nodejs.org/) + TypeScript
- [Groq SDK](https://github.com/groq/groq-typescript) — LLM inference
- REST API with modular routes, controllers, middleware, and services

**Database**
- [Supabase](https://supabase.com/) (PostgreSQL) — schema in `supabase/schema.sql`

**Hosting**
- Frontend → [Vercel](https://vercel.com/)
- Backend → [Render](https://render.com/)

---

## 📁 Project Structure

```
TERRA--AI/
├── client/                  # Frontend (React + Vite + TypeScript)
│   ├── src/
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── .env.example
│
├── server/                  # Backend (Node.js + TypeScript)
│   ├── src/
│   │   ├── config/          # App & environment configuration
│   │   ├── controllers/     # Request handlers
│   │   ├── db/              # Database access layer
│   │   ├── middleware/      # Auth, validation, error handling, etc.
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # Business logic (Groq service, file parsing, ...)
│   │   ├── tests/           # API tests
│   │   ├── types/           # Shared TypeScript types
│   │   ├── utils/           # Helper utilities
│   │   ├── app.ts
│   │   └── index.ts
│   ├── tsconfig.json
│   └── .env.example
│
├── supabase/
│   └── schema.sql           # Database schema
│
├── .gitignore
└── package.json
```

---

## 🏁 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) **v18 or higher**
- [npm](https://www.npmjs.com/)
- A free [Groq API key](https://console.groq.com/keys)
- *(Optional)* A [Supabase](https://supabase.com/) project

### 1. Clone the repository

```bash
git clone https://github.com/umeshgadakar/TERRA--AI.git
cd TERRA--AI
```

### 2. Set up the backend

```bash
cd server
npm install
cp .env.example .env     # then fill in your values
npm run dev
```

The API will start on the port defined in your `.env` file.

### 3. Set up the frontend

Open a new terminal:

```bash
cd client
npm install
cp .env.example .env     # then point it to your backend URL
npm run dev
```

The app will be available at **http://localhost:5173** (Vite default).

### 4. (Optional) Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com/).
2. Open the **SQL Editor** and run the contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Add your Supabase URL and keys to `server/.env`.

---

## 🔐 Environment Variables

Copy each `.env.example` file to `.env` and fill in the values. Typical variables:

**`server/.env`**

```env
PORT=5000
GROQ_API_KEY=your_groq_api_key_here
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
CLIENT_URL=http://localhost:5173
```

**`client/.env`**

```env
VITE_API_URL=http://localhost:5000
```

> ⚠️ **Never commit your `.env` files or API keys.** They are already listed in `.gitignore`.
>
> The variable names above are examples — check the `.env.example` files in `client/` and `server/` for the exact names this project uses.

---

## 🧪 Running Tests

```bash
cd server
npm test
```

To verify the TypeScript build:

```bash
cd server
npm run build
```

---

## ☁️ Deployment

Terra AI is deployed as two separate services:

| Layer | Platform | Notes |
| --- | --- | --- |
| **Frontend** | [Vercel](https://vercel.com/) | Root directory: `client` · Build command: `npm run build` · Output: `dist` |
| **Backend** | [Render](https://render.com/) | Root directory: `server` · Build command: `npm install && npm run build` · Start command: `npm start` |

**Deployment checklist**

1. Deploy the backend on Render and add all server environment variables in the Render dashboard.
2. Copy the Render service URL and set it as `VITE_API_URL` in your Vercel project settings.
3. Set `CLIENT_URL` on Render to your Vercel URL so CORS allows requests from the frontend.
4. Redeploy both services.

> 💡 Render's free tier spins services down after inactivity, so the first request may take 30–60 seconds to wake the backend.

**🔗 Live app:** [terra-ai-agqz.vercel.app](https://terra-ai-agqz.vercel.app)

---

## 🗺 Roadmap

- [x] Groq-powered chat with model selection
- [x] Multi-file and image analysis
- [x] Voice input
- [x] Dark / light theme
- [ ] User authentication
- [ ] Persistent chat history with Supabase
- [ ] Streaming responses
- [ ] Export conversations
- [ ] Custom system prompts per chat

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the project
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m "Add amazing feature"`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👤 Author

**Your Name**
- GitHub: [@umeshgadakar](https://github.com/umeshgadakar)

---

⭐ If you found Terra AI useful, consider giving the repo a star!
