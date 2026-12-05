import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [listening, setListening] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [transcript, setTranscript] = useState('Copilot is inactive.');
  const [answer, setAnswer] = useState('Click start to begin AI analysis.');
  const [codeSolution, setCodeSolution] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!listening) return;

    let isCancelled = false;
    let stream;
    let audioContext;
    let analyser;
    let microphone;
    let mediaRecorder;
    let audioChunks = [];
    let silenceTimer;
    let animationFrameId;
    let isRecordingChunk = false;

    const startVADCopilot = async () => {
      try {
        setTranscript('Connecting stealth audio capture...');
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (isCancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        
        analyser.fftSize = 256;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        setTranscript('Listening... (Parakeet VAD Active)');
        setAnswer('Waiting for a question to be spoken...');

        const processAudio = async (blob) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = async () => {
            const base64Audio = reader.result.split(',')[1];
            try {
              setAnswer('Analyzing question with Gemini...');
              const response = await fetch('http://localhost:5000/api/copilot/audio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ audioData: base64Audio, mimeType: 'audio/webm' })
              });
              if (!response.ok) {
                throw new Error(`Audio analysis failed (${response.status})`);
              }
              const data = await response.json();
              if (data.success && !isCancelled) {
                setError(null);
                if (data.transcript && data.transcript !== "(Silence or unrecognized audio)") {
                  setTranscript(data.transcript);
                }
                if (data.answer) setAnswer(data.answer);
              }
            } catch (err) {
              console.error("Backend error", err);
              if (!isCancelled) {
                setError('Unable to reach audio analysis service on localhost:5000.');
              }
            }
          };
        };

        const startChunk = () => {
          if (isRecordingChunk) return;
          isRecordingChunk = true;
          audioChunks = [];
          mediaRecorder = new MediaRecorder(stream);
          mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
          mediaRecorder.onstop = () => {
            isRecordingChunk = false;
            if (audioChunks.length > 0) {
              const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
              processAudio(audioBlob);
            }
          };
          mediaRecorder.start();
        };

        const stopChunk = () => {
          if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
          }
        };

        const detectSilence = () => {
          if (isCancelled) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) { sum += dataArray[i]; }
          let average = sum / bufferLength;

          if (average > 15) {
            // Voice detected
            if (!isRecordingChunk) startChunk();
            clearTimeout(silenceTimer);
            silenceTimer = setTimeout(() => {
              // 1.5 seconds of silence -> they finished the question
              stopChunk();
            }, 1500);
          }
          animationFrameId = requestAnimationFrame(detectSilence);
        };

        detectSilence();

      } catch (err) {
        console.error('Microphone access error:', err);
        if (!isCancelled) {
          setTranscript('Error: Microphone access denied.');
        }
      }
    };

    startVADCopilot();

    return () => {
      isCancelled = true;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (audioContext) audioContext.close();
      clearTimeout(silenceTimer);
    };
  }, [listening]);

  const handleToggleListening = () => {
    setError(null);
    if (listening) {
      setListening(false);
      setTranscript('Copilot is inactive.');
      setAnswer('Click start to begin VAD tracking.');
    } else {
      setListening(true);
    }
  };

  const handleScanScreen = async () => {
    setScanning(true);
    setCodeSolution(null);
    setError(null);
    try {
      // In production, this triggers Electron's desktopCapturer
      const response = await fetch('http://localhost:5000/api/copilot/vision', { method: 'POST' });
      if (!response.ok) {
        throw new Error(`Vision scan failed (${response.status})`);
      }
      const data = await response.json();
      if (data.success) {
        setCodeSolution(data);
      } else {
        setError('Screen scan did not return a solution.');
      }
    } catch (err) {
      console.error(err);
      setError('Unable to reach vision service on localhost:5000.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="copilot-shell">
      <header className="copilot-header">
        <h1 className="copilot-title">
          <span aria-hidden="true">🎙️ </span>AI Copilot
        </h1>

        <div className="copilot-actions">
          <button
            type="button"
            onClick={handleScanScreen}
            disabled={scanning}
            className="copilot-btn copilot-btn-scan"
          >
            {scanning ? 'Scanning...' : '📸 Scan Code'}
          </button>

          <button
            type="button"
            onClick={handleToggleListening}
            aria-pressed={listening}
            className={`copilot-btn copilot-btn-audio${listening ? ' is-listening' : ''}`}
          >
            {listening ? 'Stop Listening' : 'Start Audio'}
          </button>

          <button
            type="button"
            onClick={() => window.close()}
            className="copilot-btn copilot-btn-close"
            aria-label="Close Copilot"
            title="Close Copilot"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      </header>

      <main className="copilot-main">
        {error && (
          <div className="copilot-panel copilot-panel-error" role="alert">
            {error}
          </div>
        )}

        <section className="copilot-panel copilot-panel-transcript" aria-live="polite">
          <p className="copilot-label">TRANSCRIPT</p>
          <p className="copilot-transcript-text">{transcript}</p>
        </section>

        <section className="copilot-panel copilot-panel-answer" aria-live="polite">
          <p className="copilot-label copilot-label-answer">SUGGESTED ANSWER</p>
          <p className="copilot-answer-text">{answer}</p>
        </section>

        {codeSolution && (
          <section className="copilot-panel copilot-panel-code">
            <p className="copilot-label copilot-label-code">
              <span aria-hidden="true">✨ </span>CODE SOLUTION DETECTED
            </p>
            <pre className="copilot-code-block">{codeSolution.codeSolution}</pre>
            <p className="copilot-code-explanation">{codeSolution.explanation}</p>
          </section>
        )}
      </main>

      <footer className="copilot-footer">Hold drag from anywhere to move window</footer>
    </div>
  );
}

export default App;
