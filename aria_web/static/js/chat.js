/**
 * Aria's Chat Interface
 * Voice-first chat with WebSocket support
 */

document.addEventListener('DOMContentLoaded', () => {
    window.ariaChat = new AriaChat();
});

class AriaChat {
    constructor() {
        this.chatMessages = document.getElementById('chatMessages');
        this.chatInput = document.getElementById('chatInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.voiceModeBtn = document.getElementById('voiceModeBtn');
        this.voiceControls = document.getElementById('voiceControls');
        this.recordBtn = document.getElementById('recordBtn');
        this.responseAudio = document.getElementById('responseAudio');
        
        this.isVoiceMode = false;
        this.isRecording = false;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.socket = null;
        this.isConnected = false;
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.connectWebSocket();
        this.setupAutoResize();
        console.log('Aria Chat initialized');
    }
    
    setupEventListeners() {
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        
        this.chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        this.voiceModeBtn.addEventListener('click', () => this.toggleVoiceMode());
        this.recordBtn.addEventListener('click', () => this.toggleRecording());
        this.responseAudio.addEventListener('ended', () => this.removeTypingIndicator());
    }
    
    setupAutoResize() {
        this.chatInput.addEventListener('input', () => {
            this.chatInput.style.height = 'auto';
            this.chatInput.style.height = Math.min(this.chatInput.scrollHeight, 120) + 'px';
            this.sendBtn.disabled = this.chatInput.value.trim() === '';
        });
    }
    
    connectWebSocket() {
        try {
            const socketUrl = window.location.origin.replace('http', 'ws') + '/socket.io/';
            this.socket = io(socketUrl, {
                transports: ['websocket'],
                reconnection: true,
                reconnectionAttempts: 5,
                reconnectionDelay: 1000
            });
            
            this.socket.on('connect', () => {
                console.log('Connected to Aria');
                this.isConnected = true;
                this.addSystemMessage('Connected!');
            });
            
            this.socket.on('disconnect', () => {
                console.log('Disconnected from Aria');
                this.isConnected = false;
                this.addSystemMessage('Disconnected. Reconnecting...');
            });
            
            this.socket.on('status', (data) => {
                if (data.ready) this.addSystemMessage(data.message || 'Ready!');
            });
            
            this.socket.on('transcription', (data) => {
                this.chatInput.value = data.text;
                this.sendBtn.disabled = false;
            });
            
            this.socket.on('response', (data) => {
                this.removeTypingIndicator();
                this.addMessage(data.text, 'assistant', data.audio_url);
                this.addTypingIndicator();
                if (data.audio_url) this.playAudio(data.audio_url);
            });
            
            this.socket.on('processing', () => this.addTypingIndicator());
            
            this.socket.on('error', (data) => {
                this.removeTypingIndicator();
                this.addMessage(data.message, 'assistant');
            });
            
        } catch (error) {
            console.log('WebSocket not available, using API fallback');
            this.isConnected = false;
        }
    }
    
    toggleVoiceMode() {
        this.isVoiceMode = !this.isVoiceMode;
        
        if (this.isVoiceMode) {
            this.voiceModeBtn.classList.add('active');
            this.voiceModeBtn.innerHTML = '<span class="mode-icon">⌨️</span>';
            this.voiceControls.style.display = 'flex';
            this.requestMicrophonePermission();
        } else {
            this.voiceModeBtn.classList.remove('active');
            this.voiceModeBtn.innerHTML = '<span class="mode-icon">🎤</span>';
            this.voiceControls.style.display = 'none';
            this.stopRecording();
        }
    }
    
    async requestMicrophonePermission() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
        } catch (error) {
            console.error('Microphone permission denied:', error);
            this.addSystemMessage('Please allow microphone access for voice mode');
        }
    }
    
    async toggleRecording() {
        if (this.isRecording) this.stopRecording();
        else await this.startRecording();
    }
    
    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
            
            this.mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
            this.audioChunks = [];
            
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) this.audioChunks.push(event.data);
            };
            
            this.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
                this.sendVoiceMessage(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };
            
            this.mediaRecorder.start();
            this.isRecording = true;
            this.recordBtn.classList.add('recording');
            this.recordBtn.querySelector('.record-icon').textContent = '⏹️';
            
        } catch (error) {
            console.error('Failed to start recording:', error);
            this.addSystemMessage('Could not access microphone.');
        }
    }
    
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            this.recordBtn.classList.remove('recording');
            this.recordBtn.querySelector('.record-icon').textContent = '🎤';
        }
    }
    
    async sendVoiceMessage(audioBlob) {
        this.addSystemMessage('Processing voice...');
        
        if (this.socket && this.isConnected) {
            const reader = new FileReader();
            reader.onload = () => this.socket.emit('voice_input', { audio: reader.result });
            reader.readAsDataURL(audioBlob);
        } else {
            try {
                const formData = new FormData();
                formData.append('audio', audioBlob, 'voice.webm');
                
                const response = await fetch('/api/voice/transcribe', { method: 'POST', body: formData });
                const data = await response.json();
                
                if (data.text) {
                    this.chatInput.value = data.text;
                    this.sendMessage();
                }
            } catch (error) {
                console.error('API transcription failed:', error);
                this.addSystemMessage('Voice transcription failed.');
            }
        }
    }
    
    async sendMessage() {
        const text = this.chatInput.value.trim();
        if (!text) return;
        
        this.addMessage(text, 'user');
        this.chatInput.value = '';
        this.chatInput.style.height = 'auto';
        this.sendBtn.disabled = true;
        
        if (this.socket && this.isConnected) {
            this.socket.emit('text_input', { text });
        } else {
            await this.sendViaAPI(text);
        }
    }
    
    async sendViaAPI(text) {
        try {
            this.addTypingIndicator();
            
            const response = await fetch('/api/voice/synthesize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, voice_mode: 'default' })
            });
            
            const data = await response.json();
            this.removeTypingIndicator();
            this.addMessage(data.text || "I'm here!", 'assistant', data.audio_url);
            
            if (data.audio_url) this.playAudio(data.audio_url);
        } catch (error) {
            console.error('API error:', error);
            this.removeTypingIndicator();
            this.addMessage("I'm having trouble. Please try again!", 'assistant');
        }
    }
    
    addMessage(text, role, audioUrl = null) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        
        messageDiv.innerHTML = `
            <div class="message-avatar">${role === 'assistant' ? '✦' : '👤'}</div>
            <div class="message-content"><p>${this.formatMessage(text)}</p></div>
            <div class="message-time">${this.getTime()}</div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
        
        if (audioUrl && role === 'assistant') {
            const audioBtn = document.createElement('button');
            audioBtn.className = 'btn btn-secondary';
            audioBtn.style.marginTop = '0.5rem';
            audioBtn.innerHTML = '<span class="btn-icon">🔊</span> Listen';
            audioBtn.addEventListener('click', () => this.playAudio(audioUrl));
            messageDiv.querySelector('.message-content').appendChild(audioBtn);
        }
    }
    
    addSystemMessage(text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message assistant';
        messageDiv.innerHTML = `
            <div class="message-avatar">✦</div>
            <div class="message-content" style="background: var(--gray-200);">
                <p style="font-style: italic; color: var(--gray-600);">${text}</p>
            </div>
        `;
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }
    
    addTypingIndicator() {
        if (document.querySelector('.typing-indicator')) return;
        
        const typing = document.createElement('div');
        typing.className = 'message assistant typing-indicator';
        typing.innerHTML = `
            <div class="message-avatar">✦</div>
            <div class="message-content">
                <div class="typing-dots">
                    <span></span><span></span><span></span>
                </div>
            </div>
        `;
        
        if (!document.querySelector('#typing-styles')) {
            const styles = document.createElement('style');
            styles.id = 'typing-styles';
            styles.textContent = `
                .typing-dots { display: flex; gap: 4px; padding: 4px 0; }
                .typing-dots span { width: 8px; height: 8px; background: var(--gray-400); border-radius: 50%; animation: typing 1.4s ease-in-out infinite; }
                .typing-dots span:nth-child(1) { animation-delay: 0s; }
                .typing-dots span:nth-child(2) { animation-delay: 0.2s; }
                .typing-dots span:nth-child(3) { animation-delay: 0.4s; }
                @keyframes typing { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-8px); opacity: 1; } }
            `;
            document.head.appendChild(styles);
        }
        
        this.chatMessages.appendChild(typing);
        this.scrollToBottom();
    }
    
    removeTypingIndicator() {
        const typing = document.querySelector('.typing-indicator');
        if (typing) typing.remove();
    }
    
    playAudio(audioUrl) {
        this.responseAudio.src = audioUrl;
        this.responseAudio.play().catch(error => console.error('Audio playback failed:', error));
    }
    
    formatMessage(text) {
        return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>').trim();
    }
    
    getTime() {
        return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }
}

console.log('Aria chat JS loaded');
