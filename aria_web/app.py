#!/usr/bin/env python3
"""
Aria's Voice Web Interface
Your AI Assistant - Warm, Friendly, Independent
"""

import os
import json
import asyncio
import logging
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_socketio import SocketIO, emit
from flask_cors import CORS

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__, 
            static_folder='static',
            template_folder='templates')
app.config['SECRET_KEY'] = os.environ.get('ARIA_SECRET_KEY', 'aria-is-awesome')

CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

from aria_voice.stt import SpeechToText
from aria_voice.tts import TextToSpeech

try:
    stt = SpeechToText()
    tts = TextToSpeech()
    logger.info("Voice pipeline initialized")
except Exception as e:
    logger.warning(f"Voice pipeline not available: {e}")
    stt = None
    tts = None

@app.route('/')
def index():
    return render_template('index.html',
                         title="Aria - Your AI Assistant",
                         tagline="Warm, friendly, and here to help")

@app.route('/chat')
def chat():
    return render_template('chat.html',
                         title="Chat with Aria",
                         tagline="Just speak, I'll listen")

@app.route('/about')
def about():
    return render_template('about.html',
                         title="About Aria",
                         tagline="Who am I?")

@app.route('/api/health')
def health():
    return jsonify({
        'status': 'online',
        'name': 'Aria',
        'version': '1.0.0',
        'voice_enabled': tts is not None,
        'stt_enabled': stt is not None
    })

@app.route('/api/voice/synthesize', methods=['POST'])
def synthesize_voice():
    if tts is None:
        return jsonify({'error': 'TTS not available'}), 503
    
    data = request.json
    text = data.get('text', '')
    voice_mode = data.get('voice_mode', 'default')
    
    try:
        audio_path = tts.synthesize(text, voice_mode)
        return jsonify({
            'audio_url': f'/static/audio/{os.path.basename(audio_path)}',
            'text': text
        })
    except Exception as e:
        logger.error(f"TTS error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/voice/transcribe', methods=['POST'])
def transcribe_audio():
    if stt is None:
        return jsonify({'error': 'STT not available'}), 503
    
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    
    try:
        audio_file = request.files['audio']
        text = stt.transcribe(audio_file)
        return jsonify({'text': text, 'confidence': 0.95})
    except Exception as e:
        logger.error(f"STT error: {e}")
        return jsonify({'error': str(e)}), 500

@socketio.on('connect')
def handle_connect():
    logger.info(f'Client connected: {request.sid}')
    emit('status', {'message': 'Connected to Aria', 'ready': True})

@socketio.on('disconnect')
def handle_disconnect():
    logger.info(f'Client disconnected: {request.sid}')

@socketio.on('voice_input')
def handle_voice_input(data):
    if stt is None:
        emit('error', {'message': 'Speech recognition not available'})
        return
    
    try:
        text = stt.transcribe_base64(data.get('audio'))
        emit('transcription', {'text': text})
        emit('response', {'text': f"You said: {text}", 'type': 'echo'})
    except Exception as e:
        logger.error(f"Voice processing error: {e}")
        emit('error', {'message': str(e)})

@socketio.on('text_input')
def handle_text_input(data):
    text = data.get('text', '')
    if not text.strip():
        return
    
    emit('processing', {'message': 'Thinking...'})
    response_text = f"I heard: {text}"
    
    audio_url = None
    if tts is not None:
        try:
            audio_path = tts.synthesize(response_text, 'default')
            audio_url = f'/static/audio/{os.path.basename(audio_path)}'
        except Exception as e:
            logger.warning(f"TTS failed: {e}")
    
    emit('response', {'text': response_text, 'audio_url': audio_url})

@app.route('/static/audio/<path:filename>')
def serve_audio(filename):
    return send_from_directory('static/audio', filename)

if __name__ == '__main__':
    port = int(os.environ.get('ARIA_PORT', 5001))
    host = os.environ.get('ARIA_HOST', '0.0.0.0')
    
    logger.info(f"Aria's Web Interface starting on {host}:{port}")
    logger.info(f"   Visit: http://{host}:{port}")
    
    socketio.run(app, 
                 host=host, 
                 port=port, 
                 debug=os.environ.get('ARIA_DEBUG', 'false').lower() == 'true')
