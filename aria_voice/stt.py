#!/usr/bin/env python3
"""
Aria's Speech-to-Text Pipeline
Whisper-based transcription
"""

import os
import base64
import tempfile
import logging
logger = logging.getLogger(__name__)

class SpeechToText:
    def __init__(self, model_size='tiny', compute_type='int8'):
        self.model_size = model_size
        self.compute_type = compute_type
        self.model = None
        try:
            self._load_model()
            logger.info(f"Whisper {model_size} loaded")
        except Exception as e:
            logger.warning(f"Whisper not available: {e}")
            self.model = None
    
    def _load_model(self):
        import whisper
        self.model = whisper.load_model(self.model_size, device='cpu', compute_type=self.compute_type)
    
    def transcribe(self, audio_file):
        if self.model is None:
            raise RuntimeError("STT model not loaded")
        try:
            if hasattr(audio_file, 'read'):
                with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
                    f.write(audio_file.read())
                    temp_path = f.name
            else:
                temp_path = str(audio_file)
            
            import whisper
            result = self.model.transcribe(temp_path, language='en')
            
            if hasattr(audio_file, 'read'):
                os.unlink(temp_path)
            
            return result['text'].strip()
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            raise
    
    def transcribe_base64(self, audio_base64):
        if self.model is None:
            raise RuntimeError("STT model not loaded")
        try:
            audio_data = base64.b64decode(audio_base64)
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
                f.write(audio_data)
                temp_path = f.name
            
            import whisper
            result = self.model.transcribe(temp_path, language='en')
            os.unlink(temp_path)
            return result['text'].strip()
        except Exception as e:
            logger.error(f"Base64 transcription error: {e}")
            raise
    
    def get_info(self):
        return {
            'model_size': self.model_size,
            'compute_type': self.compute_type,
            'device': 'cpu',
            'loaded': self.model is not None
        }
