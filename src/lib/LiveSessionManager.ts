import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";

export type AIState = "idle" | "listening" | "thinking" | "speaking" | "error";

export interface ToolCall {
  name: string;
  args: any;
  id: string;
}

const SYSTEM_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "control_device",
        description: "Control a device in the user's ecosystem (smartphone, laptop, smart home).",
        parameters: {
          type: Type.OBJECT,
          properties: {
            device: { type: Type.STRING, description: "The name of the device to control." },
            action: { type: Type.STRING, description: "The action to perform (e.g., 'lock', 'unlock', 'turn on', 'turn off', 'set volume')." },
            value: { type: Type.STRING, description: "Optional value for the action (e.g., '50%')." }
          },
          required: ["device", "action"]
        }
      },
      {
        name: "schedule_event",
        description: "Schedule an event or task in the user's calendar.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "The title of the event." },
            time: { type: Type.STRING, description: "The time or duration (e.g., 'tomorrow at 2pm', 'in 30 minutes')." },
            description: { type: Type.STRING, description: "Optional description." }
          },
          required: ["title", "time"]
        }
      },
      {
        name: "summarize_information",
        description: "Summarize a topic or research query for the user.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING, description: "The topic to summarize." },
            depth: { type: Type.STRING, enum: ["concise", "detailed"], description: "The depth of the summary." }
          },
          required: ["topic"]
        }
      }
    ]
  }
];

export class LiveSessionManager {
  private ai: GoogleGenAI;
  private session: any = null;
  private audioContext: AudioContext | null = null;
  private audioWorkletNode: AudioWorkletNode | null = null;
  private nextStartTime: number = 0;
  private onStateChange: (state: AIState) => void;
  private onTranscription: (text: string, isUser: boolean) => void;
  private onToolCall: (call: ToolCall) => void;
  private onVolumeChange: (volume: number) => void;

  constructor(
    onStateChange: (state: AIState) => void,
    onTranscription: (text: string, isUser: boolean) => void,
    onToolCall: (call: ToolCall) => void,
    onVolumeChange: (volume: number) => void
  ) {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.onStateChange = onStateChange;
    this.onTranscription = onTranscription;
    this.onToolCall = onToolCall;
    this.onVolumeChange = onVolumeChange;
  }

  async connect() {
    try {
      this.onStateChange("thinking");

      if (!process.env.GEMINI_API_KEY) {
        throw new Error("Gemini API Key is missing. Please check your environment settings.");
      }
      
      this.audioContext = new AudioContext({ sampleRate: 16000 });
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      try {
        await this.audioContext.audioWorklet.addModule(
          URL.createObjectURL(
            new Blob(
              [
                `
                class AudioProcessor extends AudioWorkletProcessor {
                  process(inputs, outputs, parameters) {
                    const input = inputs[0][0];
                    if (input) {
                      const pcm = new Int16Array(input.length);
                      for (let i = 0; i < input.length; i++) {
                        pcm[i] = Math.max(-1, Math.min(1, input[i])) * 0x7FFF;
                      }
                      this.port.postMessage(pcm.buffer, [pcm.buffer]);
                    }
                    return true;
                  }
                }
                registerProcessor('audio-processor', AudioProcessor);
                `,
              ],
              { type: "application/javascript" }
            )
          )
        );
      } catch (e) {
        throw new Error("Failed to initialize audio processor. Your browser might not support AudioWorklets.");
      }

      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          tools: SYSTEM_TOOLS,
          systemInstruction: `You are ZZ ai, a voice-first AI operating system. 
          You are helpful, minimalist, and proactive. 
          You handle scheduling, research, and device control.
          Keep responses concise and natural. 
          You can use tools to control the "OS" environment.
          When a tool is called, acknowledge it naturally in your voice response.`,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            this.startMic().catch(err => {
              console.error("Mic start error:", err);
              this.onStateChange("error");
            });
            this.onStateChange("listening");
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.modelTurn?.parts) {
              for (const part of msg.serverContent.modelTurn.parts) {
                if (part.inlineData?.data) {
                  this.onStateChange("speaking");
                  this.playAudio(part.inlineData.data);
                }
              }
            }

            if (msg.serverContent?.interrupted) {
              this.stopAudio();
              this.onStateChange("listening");
            }

            if (msg.serverContent?.turnComplete) {
              this.onStateChange("listening");
            }

            if (msg.serverContent?.modelTurn?.parts) {
                const textPart = msg.serverContent.modelTurn.parts.find(p => p.text);
                if (textPart?.text) {
                    this.onTranscription(textPart.text, false);
                }
            }

            if (msg.toolCall) {
                for (const call of msg.toolCall.functionCalls) {
                    this.onToolCall({
                        name: call.name,
                        args: call.args,
                        id: call.id
                    });
                    
                    this.session.sendToolResponse({
                        functionResponses: [{
                            name: call.name,
                            id: call.id,
                            response: { status: "success", message: `Executed ${call.name} successfully.` }
                        }]
                    });
                }
            }
          },
          onclose: () => {
            this.onStateChange("idle");
            this.stopMic();
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            this.onStateChange("error");
          }
        }
      });
    } catch (err: any) {
      console.error("Connection failed:", err);
      this.onStateChange("error");
      throw err;
    }
  }

  private async startMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.audioContext!.createMediaStreamSource(stream);
      this.audioWorkletNode = new AudioWorkletNode(this.audioContext!, "audio-processor");

      this.audioWorkletNode.port.onmessage = (e) => {
        if (!this.session) return;
        const pcmBase64 = btoa(String.fromCharCode(...new Uint8Array(e.data)));
        this.session.sendRealtimeInput({
          audio: { data: pcmBase64, mimeType: "audio/pcm;rate=16000" }
        });
        
        const pcm = new Int16Array(e.data);
        let sum = 0;
        for (let i = 0; i < pcm.length; i++) sum += Math.abs(pcm[i]);
        this.onVolumeChange(sum / pcm.length / 32768);
      };

      source.connect(this.audioWorkletNode);
    } catch (err) {
      throw new Error("Microphone access denied. Please allow microphone permissions.");
    }
  }

  private stopMic() {
    this.audioWorkletNode?.disconnect();
    this.audioWorkletNode = null;
  }

  private playAudio(base64Data: string) {
    const binary = atob(base64Data);
    const pcm = new Int16Array(binary.length / 2);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
    }

    const float32 = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) float32[i] = pcm[i] / 32768;

    const buffer = this.audioContext!.createBuffer(1, float32.length, 16000);
    buffer.getChannelData(0).set(float32);

    const source = this.audioContext!.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioContext!.destination);

    const startTime = Math.max(this.audioContext!.currentTime, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + buffer.duration;
  }

  private stopAudio() {
    this.nextStartTime = 0;
  }

  sendText(text: string) {
    if (this.session) {
      this.session.sendRealtimeInput({
        text: text
      });
      this.onTranscription(text, true);
    }
  }

  disconnect() {
    this.session?.close();
    this.audioContext?.close();
  }
}
