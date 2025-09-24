class AarogyaSahayak {
    constructor() {
        // We only need the emergency keywords now, as the AI handles the rest.
        this.emergencyKeywords = [
            'chest pain', 'difficulty breathing', 'severe bleeding', 'unconscious', 'stroke', 'heart attack',
            'सीने में दर्द', 'सांस लेने में कठिनाई', 'बहुत खून', 'बेहोश', 'दिल का दौरा', 'हार्ट अटैक', 'paralysis', 'लकवा'
        ];

        this.currentLanguage = 'hi';
        this.isRecording = false;
        this.speechSynthesis = window.speechSynthesis;
        this.speechRecognition = null;
        this.isListening = false;
        this.voices = {};
        this.introductionComplete = false;
        this.languageSelectionMode = false;
        this.voiceEnabled = true;
        this.punjabiFallback = false;
        this.voicesLoaded = false;
        
        this.initializeElements();
        this.initializeSpeechAPIs();
        this.bindEvents();
    }

    initializeElements() {
        this.elements = {
            startScreen: document.getElementById('startScreen'),
            startButton: document.getElementById('startButton'),
            chatMessages: document.getElementById('chatMessages'),
            recordBtn: document.getElementById('recordBtn'),
            recordBtnText: document.getElementById('recordBtnText'),
            recordingStatus: document.getElementById('recordingStatus'),
            recordingStatusText: document.getElementById('recordingStatusText'),
            textInput: document.getElementById('textInput'),
            sendBtn: document.getElementById('sendBtn'),
            welcomeMessage: document.getElementById('welcomeMessage'),
            disclaimerTitle: document.getElementById('disclaimerTitle'),
            disclaimerText: document.getElementById('disclaimerText'),
            emergencyTitle: document.getElementById('emergencyTitle'),
            emergencyText: document.getElementById('emergencyText'),
            voiceHint: document.getElementById('voiceHint'),
            languageStatus: document.getElementById('languageStatus'),
            currentLangText: document.getElementById('currentLangText'),
            voiceToggle: document.getElementById('voiceToggle')
        };
    }

    bindEvents() {
        this.elements.startButton.addEventListener('click', () => {
            this.elements.startScreen.style.opacity = '0';
            setTimeout(() => {
                this.elements.startScreen.style.display = 'none';
            }, 500);
            this.startHindiIntroduction();
        });

        this.elements.recordBtn.addEventListener('click', () => {
            if (this.languageSelectionMode || this.introductionComplete) {
                this.startListening();
            }
        });

        this.elements.sendBtn.addEventListener('click', () => {
            if (this.languageSelectionMode || this.introductionComplete) {
                this.sendTextMessage();
            }
        });

        this.elements.textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && (this.languageSelectionMode || this.introductionComplete)) {
                this.sendTextMessage();
            }
        });

        this.elements.voiceToggle.addEventListener('click', () => {
            this.voiceEnabled = !this.voiceEnabled;
            this.elements.voiceToggle.innerHTML = this.voiceEnabled 
                ? '<i class="fas fa-volume-up"></i><span>Voice On</span>'
                : '<i class="fas fa-volume-mute"></i><span>Voice Off</span>';
            
            if (!this.voiceEnabled) {
                this.speechSynthesis.cancel();
            }
        });
    }

    // ===================================================================
    // AI INTEGRATION WITH REFINED LANGUAGE PROMPT
    // ===================================================================

    async callGeminiAPI(userMessage, language) {
        // A much more precise system prompt to control language and script.
        const systemPrompt = `You are "Aarogya Sahayak," a friendly and professional AI health assistant from India.

        **CRITICAL RULE: You MUST respond in the user's chosen language.**
        - If the user's language is 'hi' (Hindi), you MUST reply ONLY in Hindi using the Devanagari script (e.g., 'नमस्ते'). DO NOT use English letters for Hindi words.
        - If the user's language is 'en' (English), you MUST reply ONLY in English.
        - If the user's language is 'pa' (Punjabi), you MUST reply ONLY in Punjabi using the Gurmukhi script (e.g., 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ').

        Your role is to:
        1. Understand the user's health symptoms.
        2. Provide a possible diagnosis based on the users symptoms.
        3. Give 3 simple preliminary suggestions related to the diagnosis.
        4. Suggest the type of doctor to consult.
        5. ALWAYS end your response with a clear disclaimer in the user's language. For Hindi: 'महत्वपूर्ण: मैं एक AI सहायक हूं, डॉक्टर नहीं। कोई भी दवा लेने से पहले डॉक्टर से सलाह लें।' For English: 'Important: I am an AI assistant, not a doctor. Please consult a qualified medical professional before taking any action.' For Punjabi: 'ਮਹੱਤਵਪੂਰਨ: ਮੈਂ ਇੱਕ AI ਸਹਾਇਕ ਹਾਂ, ਡਾਕਟਰ ਨਹੀਂ। ਕੋਈ ਵੀ ਦਵਾਈ ਲੈਣ ਤੋਂ ਪਹਿਲਾਂ ਡਾਕਟਰ ਨਾਲ ਸਲਾਹ ਕਰੋ।'`;

        // IMPORTANT: Make sure you have pasted your API key here.
        const apiKey = "AIzaSyClIK874O6OnfiBN81jH3N3adxkjGgqMeo"; 
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

        // We explicitly tell the AI the user's language with every message.
        const fullUserPrompt = `The user's chosen language is '${language}'. The user says: "${userMessage}"`;

        const payload = {
            systemInstruction: {
                parts: [{ text: systemPrompt }]
            },
            contents: [{
                parts: [{ text: fullUserPrompt }]
            }],
            tools: [{ "google_search": {} }]
        };

        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`API call failed with status: ${response.status}`);
            }

            const result = await response.json();
            const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (text) {
                return text;
            } else {
                return "Sorry, I received an empty response. Could you please rephrase?";
            }
        } catch (error) {
            console.error("Gemini API call error:", error);
            return "I'm having trouble connecting right now. Please check the API key and try again.";
        }
    }

    async processSymptoms(symptomsText) {
        const typingIndicator = this.showTypingIndicator();

        if (this.isEmergency(symptomsText)) {
            this.elements.chatMessages.removeChild(typingIndicator);
            this.handleEmergency();
            return;
        }

        const aiResponse = await this.callGeminiAPI(symptomsText, this.currentLanguage);
        
        this.elements.chatMessages.removeChild(typingIndicator);

        this.showMessage(aiResponse, 'bot');
        if (this.voiceEnabled) {
            await this.speakWithDelay(aiResponse, this.currentLanguage, false);
        }
    }
    
    isEmergency(text) {
        const lowerText = text.toLowerCase();
        return this.emergencyKeywords.some(keyword => lowerText.includes(keyword));
    }

    // ===================================================================
    // GENERAL APPLICATION LOGIC
    // ===================================================================

    initializeSpeechAPIs() {
        if ('webkitSpeechRecognition' in window) {
            this.speechRecognition = new webkitSpeechRecognition();
        } else if ('SpeechRecognition' in window) {
            this.speechRecognition = new SpeechRecognition();
        }

        if (this.speechRecognition) {
            this.speechRecognition.continuous = false;
            this.speechRecognition.interimResults = false;
            this.speechRecognition.maxAlternatives = 1;
            this.speechRecognition.lang = 'hi-IN'; // Default to Hindi initially

            this.speechRecognition.onstart = () => {
                this.isListening = true;
                this.elements.recordBtn.classList.add('recording');
                this.elements.recordingStatus.classList.remove('hidden');
            };

            this.speechRecognition.onend = () => {
                this.isListening = false;
                this.elements.recordBtn.classList.remove('recording');
                this.elements.recordingStatus.classList.add('hidden');
            };

            this.speechRecognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                this.handleSpeechInput(transcript);
            };

            this.speechRecognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.isListening = false;
                this.elements.recordBtn.classList.remove('recording');
                this.elements.recordingStatus.classList.add('hidden');
            };
        }
        this.loadVoices();
        if (this.speechSynthesis.onvoiceschanged !== undefined) {
            this.speechSynthesis.onvoiceschanged = () => this.loadVoices();
        }
    }

    loadVoices() {
        const availableVoices = this.speechSynthesis.getVoices();
        if (availableVoices.length > 0) {
            this.voices = {
                en: availableVoices.find(voice => voice.lang.startsWith('en-GB') || voice.lang.startsWith('en-US')) || availableVoices.find(voice => voice.lang.startsWith('en')),
                hi: availableVoices.find(voice => voice.lang.startsWith('hi-IN'))
            };
            this.voicesLoaded = true;
        } else {
            setTimeout(() => this.loadVoices(), 100);
        }
    }

    async startHindiIntroduction() {
        this.elements.recordBtn.disabled = true;
        this.elements.textInput.disabled = true;
        this.elements.sendBtn.disabled = true;

        this.elements.welcomeMessage.parentElement.parentElement.style.display = 'none';
        await this.waitForVoices();
        
        const intro1 = "नमस्ते! मैं आरोग्य सहायक हूं, आपका AI स्वास्थ्य सहायक।";
        this.showMessage(intro1, 'bot');
        await this.speakWithDelay(intro1, 'hi', false);
        
        await this.delay(500);
        
        const intro2 = "बातचीत शुरू करने के लिए, कृपया अपनी भाषा चुनें। आप 'हिंदी', 'English', या 'Punjabi' कह या लिख सकते हैं।";
        this.showMessage(intro2, 'bot');
        await this.speakWithDelay(intro2, 'hi', false);
        
        if (this.speechRecognition) {
            this.speechRecognition.lang = 'en-IN';
        }

        this.languageSelectionMode = true;
        this.elements.recordBtn.disabled = false;
        this.elements.textInput.disabled = false;
        this.elements.sendBtn.disabled = false;
        this.updateUIForLanguageSelection();
    }
    
    updateUIForLanguageSelection() {
        this.elements.recordBtnText.textContent = "भाषा चुनने के लिए क्लिक करें";
        this.elements.voiceHint.textContent = "🎤 Click and say 'Hindi', 'English', or 'Punjabi'";
        this.elements.textInput.placeholder = "Or type your language here...";
    }

    async waitForVoices() {
        let attempts = 0;
        while (!this.voicesLoaded && attempts < 20) {
            await this.delay(100);
            this.loadVoices();
            attempts++;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    handleSpeechInput(transcript) {
        const lowerTranscript = transcript.toLowerCase();
        this.showMessage(transcript, 'user');
        
        if (this.languageSelectionMode) {
            this.handleLanguageSelection(lowerTranscript);
        } else {
            this.processSymptoms(transcript);
        }
    }

    sendTextMessage() {
        const message = this.elements.textInput.value.trim();
        if (message) {
            this.elements.textInput.value = '';
            this.showMessage(message, 'user');
            if (this.languageSelectionMode) {
                this.handleLanguageSelection(message.toLowerCase());
            } else {
                this.processSymptoms(message);
            }
        }
    }

    handleLanguageSelection(transcript) {
        let selectedLang = null;
        if (transcript.includes('hindi') || transcript.includes('हिंदी')) selectedLang = 'hi';
        else if (transcript.includes('english')) selectedLang = 'en';
        else if (transcript.includes('punjabi')) selectedLang = 'pa';
        
        if (selectedLang) {
            this.setLanguage(selectedLang);
        } else {
            const msg = 'I did not understand. Please choose "Hindi", "English", or "Punjabi".';
            this.showMessage(msg, 'bot');
            this.speakWithDelay(msg, 'en', false);
        }
    }

    async setLanguage(lang) {
        this.languageSelectionMode = false;
        this.introductionComplete = true;
        
        let confirmationMessage = '';
        this.currentLanguage = lang;

        if (lang === 'pa') {
            this.speechRecognition.lang = 'hi-IN';
            confirmationMessage = "ਠੀਕ ਹੈ! ਪੰਜਾਬੀ ਚੁਣੀ ਗਈ ਹੈ। ਹੁਣ ਤੁਸੀਂ ਆਪਣੇ ਸਿਹਤ ਦੇ ਲੱਛਣ ਦੱਸ ਸਕਦੇ ਹੋ।";
        } else {
            this.speechRecognition.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
            confirmationMessage = lang === 'hi'
                ? "बहुत अच्छा! भाषा हिंदी में सेट हो गई है। अब कृपया अपने स्वास्थ्य के लक्षण बताएं।"
                : "Great! Language set to English. Please describe your health symptoms now.";
        }
        
        this.elements.languageStatus.classList.remove('hidden');
        this.elements.currentLangText.textContent = `Language: ${lang === 'hi' ? 'हिंदी' : (lang === 'en' ? 'English' : 'ਪੰਜਾਬੀ')}`;
        
        this.showMessage(confirmationMessage, 'bot');
        await this.speakWithDelay(confirmationMessage, this.currentLanguage, false);
        
        this.updateUIText();
    }
    
    updateUIText() {
        const translations = this.getTranslations();
        this.elements.recordBtnText.textContent = translations.clickToSpeak;
        this.elements.voiceHint.textContent = translations.voiceHint;
        this.elements.textInput.placeholder = translations.typeHere;
        this.elements.disclaimerTitle.textContent = translations.disclaimerTitle;
        this.elements.disclaimerText.textContent = translations.disclaimerText;
        this.elements.emergencyTitle.textContent = translations.emergencyTitle;
        this.elements.emergencyText.textContent = translations.emergencyText;
    }

    getTranslations() {
        const lang = this.currentLanguage;
        const allTranslations = {
            en: {
                clickToSpeak: "Click to Speak",
                voiceHint: "🎤 Click the button and describe your symptoms",
                typeHere: "Or type your symptoms here...",
                disclaimerTitle: "Important Disclaimer",
                disclaimerText: "This AI provides general info and is not a substitute for professional medical advice. Always consult a qualified doctor.",
                emergencyTitle: "Emergency?",
                emergencyText: "For medical emergencies, call 102 or 112 immediately or visit the nearest hospital.",
            },
            hi: {
                clickToSpeak: "बोलने के लिए क्लिक करें",
                voiceHint: "🎤 बटन दबाएं और अपने लक्षण बताएं",
                typeHere: "या यहाँ अपने लक्षण टाइप करें...",
                disclaimerTitle: "महत्वपूर्ण अस्वीकरण",
                disclaimerText: "यह AI केवल सामान्य जानकारी प्रदान करता है और यह पेशेवर चिकित्सा सलाह का विकल्प नहीं है। हमेशा एक योग्य डॉक्टर से सलाह लें।",
                emergencyTitle: "आपातकाल?",
                emergencyText: "चिकित्सा आपातकाल के लिए, तुरंत 102 या 112 पर कॉल करें या निकटतम अस्पताल जाएं।",
            },
            pa: {
                clickToSpeak: "ਬੋਲਣ ਲਈ ਕਲਿੱਕ ਕਰੋ",
                voiceHint: "🎤 ਬਟਨ ਦਬਾਓ ਅਤੇ ਆਪਣੇ ਲੱਛਣ ਦੱਸੋ",
                typeHere: "ਜਾਂ ਇੱਥੇ ਆਪਣੇ ਲੱਛਣ ਟਾਈਪ ਕਰੋ...",
                disclaimerTitle: "ਮਹੱਤਵਪੂਰਨ ਬੇਦਾਅਵਾ",
                disclaimerText: "ਇਹ AI ਸਿਰਫ਼ ਆਮ ਸਿਹਤ ਜਾਣਕਾਰੀ ਪ੍ਰਦਾਨ ਕਰਦਾ ਹੈ। ਇਹ ਕਿਸੇ ਡਾਕਟਰ ਦੀ ਸਲਾਹ ਦਾ ਬਦਲ ਨਹੀਂ ਹੈ।",
                emergencyTitle: "ਐਮਰਜੈਂਸੀ?",
                emergencyText: "ਮੈਡੀਕਲ ਐਮਰਜੈਂਸੀ ਲਈ, ਤੁਰੰਤ 102 ਜਾਂ 112 'ਤੇ ਕਾਲ ਕਰੋ।",
            }
        };
        return allTranslations[lang] || allTranslations.hi;
    }
    
    startListening() {
        if (!this.speechRecognition) {
            this.showMessage("Sorry, Speech Recognition is not supported in your browser.", 'bot');
            return;
        }
        try {
            this.speechRecognition.start();
        } catch (error) {
            console.error("Error starting speech recognition:", error);
        }
    }
    
    showMessage(message, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        const icon = document.createElement('i');
        icon.className = sender === 'user' ? 'fas fa-user' : 'fas fa-robot';
        const text = document.createElement('span');
        text.innerHTML = message.replace(/\n/g, '<br>');
        messageContent.append(icon, text);
        messageDiv.appendChild(messageContent);
        this.elements.chatMessages.appendChild(messageDiv);
        this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
    }

    showTypingIndicator() {
        const indicatorDiv = document.createElement('div');
        indicatorDiv.className = 'message bot-message';
        indicatorDiv.innerHTML = `
            <div class="message-content">
                <i class="fas fa-robot"></i>
                <div class="typing-indicator">
                    <span></span><span></span><span></span>
                </div>
            </div>`;
        this.elements.chatMessages.appendChild(indicatorDiv);
        this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
        return indicatorDiv;
    }
    
    // UPDATED AND MORE ROBUST SPEECH FUNCTION
    async speakWithDelay(text, language, showInChat = true) {
        if (showInChat) this.showMessage(text, 'bot');
        if (!this.voiceEnabled || !this.speechSynthesis) return Promise.resolve();

        return new Promise(resolve => {
            const cleanText = text.replace(/<[^>]*>/g, '').replace(/[•*]/g, '');
            if (!cleanText.trim()) {
                return resolve();
            }

            const utterance = new SpeechSynthesisUtterance(cleanText);

            let voiceLang = language;
            let voiceToUse = this.voices[language];

            if (language === 'pa') {
                voiceLang = 'hi';
                voiceToUse = this.voices['hi'];
            }
            
            utterance.lang = voiceLang === 'hi' ? 'hi-IN' : 'en-US';
            if (voiceToUse) {
                utterance.voice = voiceToUse;
            } else {
                console.warn(`Speech voice not found for language: ${language}. Using browser default for ${utterance.lang}.`);
            }

            // Safety timeout to prevent the application from freezing
            const utteranceDuration = cleanText.length * 80;
            const maxDuration = Math.max(utteranceDuration, 4000); 
            const timeoutId = setTimeout(() => {
                console.warn('Speech synthesis timed out.');
                this.speechSynthesis.cancel();
                resolve();
            }, maxDuration);

            utterance.onend = () => {
                clearTimeout(timeoutId);
                resolve();
            };

            utterance.onerror = (e) => {
                clearTimeout(timeoutId);
                console.error('Speech synthesis error:', e);
                resolve();
            };
            
            try {
                this.speechSynthesis.cancel();
                this.speechSynthesis.speak(utterance);
            } catch (error) {
                clearTimeout(timeoutId);
                console.error("Error calling speechSynthesis.speak:", error);
                resolve();
            }
        });
    }

    handleEmergency() {
        const lang = this.currentLanguage;
        const emergencyResponses = {
            en: "Emergency detected! This seems serious. Please call 102 or 112 immediately or visit the nearest hospital. Do not delay.",
            hi: "आपातकाल का पता चला! यह गंभीर लगता है। कृपया तुरंत 102 या 112 पर कॉल करें या निकटतम अस्पताल जाएं। देर न करें।",
            pa: "ਐਮਰਜੈਂਸੀ ਦਾ ਪਤਾ ਲੱਗਿਆ! ਇਹ ਗੰਭੀਰ ਲੱਗਦਾ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਤੁਰੰਤ 102 ਜਾਂ 112 'ਤੇ ਕਾਲ ਕਰੋ ਜਾਂ ਨਜ਼ਦੀਕੀ ਹਸਪਤਾਲ ਜਾਓ।"
        };
        const responseText = emergencyResponses[lang] || emergencyResponses.hi;
        this.showMessage(responseText, 'bot');
        if (this.voiceEnabled) {
            this.speakWithDelay(responseText, lang, false);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new AarogyaSahayak();
});

