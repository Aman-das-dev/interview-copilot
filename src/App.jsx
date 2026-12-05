import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [listening, setListening] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [transcript, setTranscript] = useState('Copilot is inactive.');
  const [answer, setAnswer] = useState('Click start to begin AI analysis.');
  const [codeSolution, setCodeSolution] = useState(null);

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
              const data = await response.json();
              if (data.success && !isCancelled) {
                if (data.transcript && data.transcript !== "(Silence or unrecognized audio)") {
                  setTranscript(data.transcript);
                }
                if (data.answer) setAnswer(data.answer);
              }
            } catch (err) {
              console.error("Backend error", err);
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
    try {
      // In production, this triggers Electron's desktopCapturer
      const response = await fetch('http://localhost:5000/api/copilot/vision', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        setCodeSolution(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div style={{
      height: '100vh',
      width: '100vw',
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
      color: 'white',
      display: 'flex',
      flexDirection: 'column',
      padding: '20px',
      boxSizing: 'border-box',
      WebkitAppRegion: 'drag',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, fontSize: '18px', color: '#10b981' }}>🎙️ AI Copilot</h2>
        
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            onClick={handleScanScreen}
            disabled={scanning}
            style={{
              WebkitAppRegion: 'no-drag',
              padding: '6px 12px',
              backgroundColor: '#8b5cf6',
              border: 'none',
              borderRadius: '6px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {scanning ? 'Scanning...' : '📸 Scan Code'}
          </button>
          
          <button 
            onClick={handleToggleListening}
            style={{
              WebkitAppRegion: 'no-drag',
              padding: '6px 12px',
              backgroundColor: listening ? '#ef4444' : '#3b82f6',
              border: 'none',
              borderRadius: '6px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {listening ? 'Stop Listening' : 'Start Audio'}
          </button>
          
          <button 
            onClick={() => window.close()}
            style={{
              WebkitAppRegion: 'no-drag',
              width: '30px',
              height: '30px',
              backgroundColor: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              borderRadius: '6px',
              color: '#ef4444',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '14px'
            }}
            title="Close Copilot"
          >
            ✕
          </button>
        </div>
      </div>

      <div style={{ marginTop: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <div style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '15px' }}>
          <p style={{ margin: 0, fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>TRANSCRIPT</p>
          <p style={{ margin: 0, fontSize: '14px', fontStyle: 'italic', color: '#d1d5db' }}>
            {transcript}
          </p>
        </div>

        <div style={{ flex: 1.5, backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '10px', padding: '15px', overflowY: 'auto' }}>
          <p style={{ margin: 0, fontSize: '12px', color: '#34d399', marginBottom: '8px', fontWeight: 'bold' }}>SUGGESTED ANSWER</p>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: '1.5' }}>
            {answer}
          </p>
        </div>

        {codeSolution && (
          <div style={{ flex: 2, backgroundColor: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.3)', borderRadius: '10px', padding: '15px', overflowY: 'auto' }}>
            <p style={{ margin: 0, fontSize: '12px', color: '#a78bfa', marginBottom: '8px', fontWeight: 'bold' }}>✨ CODE SOLUTION DETECTED</p>
            <pre style={{ margin: 0, padding: '10px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '6px', color: '#e2e8f0', fontSize: '13px', overflowX: 'auto' }}>
              {codeSolution.codeSolution}
            </pre>
            <p style={{ marginTop: '8px', fontSize: '13px', color: '#d8b4fe', fontStyle: 'italic' }}>
              {codeSolution.explanation}
            </p>
          </div>
        )}
      </div>
      
      <div style={{ marginTop: 'auto', paddingTop: '10px', textAlign: 'center', fontSize: '10px', color: '#6b7280' }}>
        Hold drag from anywhere to move window
      </div>
    </div>
  );
}

export default App;
