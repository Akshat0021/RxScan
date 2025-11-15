const express = require('express');
const fetch = require('node-fetch'); 
const cors = require('cors');
const { RtcTokenBuilder, RtcRole } = require('agora-access-token');

const app = express();
app.use(cors()); 
app.use(express.json());


const APP_ID = 'process.env.APP_ID';
const APP_CERTIFICATE = 'process.env.APP_CERTIFICATE'; 
const AGORA_REST_API_KEY = 'process.env.AGORA_API_KEY'; 
const AGORA_REST_API_SECRET = 'process.env.AGORA_KEY_SECRET'; 

const PORT = 4000;
const TOKEN_EXPIRATION_IN_SECONDS = 3600; 

app.get('/get-rtc-token', (req, res) => {
  const channelName = req.query.channelName;
  if (!channelName) {
    return res.status(400).json({ error: 'channelName is required' });
  }

 
  const userUid = 0; 
  const role = RtcRole.PUBLISHER;

  console.log(`Generating user token for channel: ${channelName}, UID: ${userUid}`);

  const token = RtcTokenBuilder.buildTokenWithUid(
    APP_ID, 
    APP_CERTIFICATE, 
    channelName, 
    userUid, 
    role, 
    TOKEN_EXPIRATION_IN_SECONDS
  );
  
  
  return res.json({ token, uid: userUid });
});


app.post('/start-ai-agent', async (req, res) => {
  const { channelName, userUid } = req.body;
  if (!channelName || userUid === undefined) { 
    return res.status(400).json({ error: 'channelName and userUid are required' });
  }

  const agentName = `agent_${channelName}_${Date.now()}`;
  

  const agentAccount = 'ai_agent_uid'; 
  
  console.log(`Generating bot token for channel: ${channelName}, Account: ${agentAccount}`);

  const agentToken = RtcTokenBuilder.buildTokenWithUserAccount(
    APP_ID, 
    APP_CERTIFICATE, 
    channelName, 
    agentAccount, 
    RtcRole.PUBLISHER, 
    TOKEN_EXPIRATION_IN_SECONDS
  );

  const agoraApiUrl = `https://api.agora.io/api/conversational-ai-agent/v2/projects/${APP_ID}/join`;
  const authHeader = 'Basic ' + Buffer.from(`${AGORA_REST_API_KEY}:${AGORA_REST_API_SECRET}`).toString('base64');

  const body = {
    name: agentName,
    properties: {
      channel: channelName,
      token: agentToken,
      agent_rtc_uid: agentAccount, 
      remote_rtc_uids: [String(userUid)], 
      enable_string_uid: true, 
      idle_timeout: 300,

      asr: {
        vendor: 'ares',
        language: 'en-US',
        params: {},
      },
      
      tts: {
        vendor: 'microsoft',
        params: {
          voice: 'en-US-JennyNeural',
        },
      },
      
      llm: {
        vendor: 'custom',
        style: 'openai',
        url: 'https://your-gemini-backend-wrapper.com/chat', 
        api_key: 'YOUR_GEMINI_WRAPPER_API_KEY',
        greeting_message: "Hello! I am your AI health assistant. How can I help you today?",
      },

      turn_detection: {
        type: "agora_vad",
        interrupt_mode: "interrupt"
      }
    },
  };

  try {
    console.log("Sending request to Agora REST API...");
    const response = await fetch(agoraApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error('Agora API Error Data:', data);
      throw new Error(`Agora API failed with status ${response.status}: ${JSON.stringify(data)}`);
    }
    
    console.log('Agora API Success Response:', data);
    res.status(200).json(data);
  } catch (error) {
    console.error('Error starting AI agent:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});