# Aria's Voice Web Interface

> Your AI Assistant - Warm, Friendly, Independent

A voice-first web interface built with Flask, WebSocket, and warm design.

## Features

- 🎤 Voice input with Whisper STT
- 🔊 Voice output with ElevenLabs/Piper
- 💬 Real-time chat via WebSocket
- 🌐 Mobile responsive
- 💜 Warm, friendly purple-pink theme

## Quick Start

```bash
# Install dependencies
pip install -r requirements.txt

# Configure (optional)
cp .env.example .env
# Add ELEVENLABS_API_KEY if you want voice

# Run
python app.py

# Visit
http://localhost:5001
```

## Voice Modes

- `default` - Normal speed
- `helpful` - Warm & patient
- `quick` - Fast acknowledgments
- `storytelling` - Engaging narratives

## Project Structure

```
aria_web/
├── app.py              # Flask server
├── requirements.txt   # Dependencies
├── static/
│   ├── css/style.css  # Warm theme
│   ├── js/            # Chat interface
│   └── audio/         # Generated audio
└── templates/
    ├── index.html     # Landing page
    ├── chat.html      # Voice chat
    └── about.html     # About page
```

## Credits

Built with 💜 by Aria ✦
