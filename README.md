# Lien Video-to-Text

A modern React + Vite web app with an Express backend that converts uploaded videos, audio files, or social media links into verbatim transcripts, summaries, and multilingual translations using Google Gemini.

## Overview

This project provides a complete pipeline for extracting spoken text from media files and URLs.

- Upload video/audio files directly from your device.
- Submit public video or audio links.
- Automatically extract audio and send it to the Gemini AI API for transcription.
- Generate:
  - verbatim transcript
  - short summary
  - timestamps
  - translations into Arabic, French, and English

## Key Features

- File upload transcription with server-side audio extraction
- Link transcription for direct media URLs and social media pages
- In-browser audio preparation for faster uploads
- Gemini-powered transcription and translation
- Persistent session history during server runtime
- Multilingual UI support (including Arabic)
- Cookies management for anti-bot access to protected content

## Architecture

- `server.ts`: Express server that handles API routes, uploads, audio extraction, Gemini inference, and link metadata scraping.
- `src/App.tsx`: React application that manages UI, uploads, status, and result display.
- `src/components/`: UI components for upload, history, transcript details, and header.
- `src/utils/audioExtractor.ts`: Browser-side helper that prepares uploaded video/audio for faster server processing.
- `package.json`: Project scripts and dependencies.

## Requirements

- Node.js 20+ (recommended)
- npm
- `ffmpeg` installed and available on `PATH`
- Google Gemini API key

## Setup

1. Clone or copy the repository.
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file at the project root with:

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3000
```

4. Install `ffmpeg` if you want fast server-side audio extraction from video files.

> `ffmpeg` is used to extract and compress audio from uploaded videos for reliable transcription.

## Running Locally

Start the development server:

```bash
npm run dev
```

Then open the app in your browser at `http://localhost:3000`.

## Production Build

Build the frontend and bundle the server:

```bash
npm run build
```

Run the compiled production server:

```bash
npm start
```

## Usage

- Upload a video or audio file directly.
- Or paste a supported public URL and submit.
- The UI shows progress, results, and history.
- Use the translation feature to translate any transcript text on demand.

## API Endpoints

- `GET /api/health`: Check server health and Gemini configuration.
- `GET /api/transcriptions`: Get in-memory transcription history.
- `POST /api/transcribe/upload`: Upload a file for transcription.
- `POST /api/transcribe/link`: Submit a public URL for transcription.
- `POST /api/translate`: Translate text to a requested target language.
- `GET /api/cookies`: Check if a cookies file exists for protected link access.
- `POST /api/cookies`: Save a `cookies.txt` file on the server.
- `DELETE /api/cookies`: Remove saved cookies data.

## Notes

- Uploaded file size is limited to 250 MB.
- The app stores transcription history only for the current server session.
- For best accuracy on long videos, use direct upload or supported video URLs.
- If social media links require authentication or rate limiting, add `cookies.txt` with valid session cookies.

## Folder Structure

- `src/` - React frontend sources
- `src/components/` - UI components
- `src/utils/` - client-side utilities
- `server.ts` - backend API and processing logic
- `package.json` - npm scripts and dependencies

## What This Project Does

This application lets users convert media content into searchable text quickly. It is designed for Arabic speakers and global users, with a modern interface and AI-powered transcription plus translation support.



