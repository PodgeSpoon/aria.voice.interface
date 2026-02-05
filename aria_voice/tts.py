#!/usr/bin/env python3
"""
Aria's Text-to-Speech Pipeline
My voice - warm, friendly, and mine
"""

import os
import uuid
import logging
from pathlib import Path
from io import BytesIO

logger = logging.getLogger(__name__)

class TextToSpeech:
    VOICE_MODES = {
        'default': {'speed': 0.95, 'pitch': 0.0, 'emotion': 'neutral'},
        'helpful': {'speed': 0.90, 'pitch': 0.0, 'emotion': 'warm'},
        'quick': {'speed': 1.1, 'pitch': 0.0, 'emotion': 'neutral'},
        'storytelling': {'speed': 0.85, 'pitch': 0.0, 'emotion': 'engaging'},
        'cheerful': {'speed': 1.0, 'pitch': 0.1, 'emotion': 'cheerful'},
        'calm': {'speed': 0.88, 'pitch': -0.05, 'emotion': 'calm'}
    }
    
    def __init__(self, use_local=True, local_model='en_GB-cori-medium'):
        self.use_local = use_local
        self.local_model = local_model
        self.audio_dir = Path(__file__).parent.parent / 'aria_web' / 'static' / 'audio'
        self.audio_dir.mkdir(parents=True, exist_ok=True)
        self.piper = None
        if use_local:
            self._init_piper()
        logger.info(f"TTS initialized (local={'Piper' if self.piper else 'None'})")
    
    def _init_piper(self):
        try:
            from piper import PiperVoice
            model_path = Path.home() / '.local' / 'share' / 'piper' / f'{self.local_model}.onnx'
            if model_path.exists():
                self.piper = PiperVoice.load(model_path)
                logger.info(f"Piper loaded: {self.local_model}")
        except Exception as e:
            logger.warning(f"Piper initialization failed: {e}")
    
    def synthesize(self, text, voice_mode='default'):
        text = text.strip()
        if not text:
            raise ValueError("Empty text")
        
        settings = self.VOICE_MODES.get(voice_mode, self.VOICE_MODES['default'])
        
        if self.piper is not None:
            return self._synthesize_piper(text, settings)
        else:
            return self._synthesize_elevenlabs(text, settings)
    
    def _synthesize_piper(self, text, settings):
        try:
            import soundfile as sf
            from piper import PiperVoice
            
            audio_bytes = BytesIO()
            self.piper.synthesize(text, audio_bytes, length_scale=1.0 / settings['speed'])
            audio_bytes.seek(0)
            
            audio_data, sample_rate = sf.read(audio_bytes)
            filename = f"aria_{uuid.uuid4().hex[:8]}.wav"
            filepath = self.audio_dir / filename
            sf.write(str(filepath), audio_data, sample_rate)
            
            return str(filepath)
        except Exception as e:
            logger.error(f"Piper synthesis error: {e}")
            raise
    
    def _synthesize_elevenlabs(self, text, settings):
        api_key = os.environ.get('ELEVENLABS_API_KEY')
        if not api_key:
            filename = f"aria_{uuid.uuid4().hex[:8]}.txt"
            filepath = self.audio_dir / filename
            with open(filepath, 'w') as f:
                f.write(text)
            return str(filepath)
        
        try:
            import requests
            
            voice_id = os.environ.get('ELEVENLABS_VOICE_ID', '21m00Tcm4TlvDq8ikWAM')
            url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
            headers = {
                "Accept": "audio/mpeg",
                "Content-Type": "application/json",
                "xi-api-key": api_key
            }
            data = {
                "text": text,
                "model_id": "eleven_monolingual_v1",
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}
            }
            
            response = requests.post(url, json=data, headers=headers)
            response.raise_for_status()
            
            filename = f"aria_{uuid.uuid4().hex[:8]}.mp3"
            filepath = self.audio_dir / filename
            with open(filepath, 'wb') as f:
                f.write(response.content)
            
            return str(filepath)
        except Exception as e:
            logger.error(f"ElevenLabs synthesis error: {e}")
            raise
    
    def get_voice_modes(self):
        return {mode: {'speed': s['speed'], 'emotion': s['emotion']} for mode, s in self.VOICE_MODES.items()}
    
    def get_info(self):
        return {
            'local_available': self.piper is not None,
            'local_model': self.local_model if self.piper else None,
            'elevenlabs_available': bool(os.environ.get('ELEVENLABS_API_KEY')),
            'voice_modes': list(self.VOICE_MODES.keys())
        }
