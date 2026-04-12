import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = import.meta.env.VITE_OPENROUTER_MODEL || 'openai/gpt-4o-mini';
const OPENROUTER_BASE_URL = import.meta.env.VITE_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';

export const apiClient = axios.create({
  baseURL: BASE_URL
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('transit_pulse_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  register: async (userName, password) => {
    const { data } = await apiClient.post('/api/auth/register', { user_name: userName, password });
    return data;
  },
  login: async (userName, password) => {
    const { data } = await apiClient.post('/api/auth/login', { user_name: userName, password });
    return data;
  },
  me: async () => {
    const { data } = await apiClient.get('/api/auth/me');
    return data;
  }
};

export const liveTrackingApi = {
  busLive: async (busId) => {
    const { data } = await apiClient.get(`/api/live-tracking/${busId}/live`);
    return data;
  },
  allLive: async () => {
    const { data } = await apiClient.get('/api/live-tracking/live/all');
    return data;
  },
  routeLive: async (routeId) => {
    const { data } = await apiClient.get(`/api/live-tracking/route/${routeId}/live`);
    return data;
  },
  reverseGeocode: async (lat, lng) => {
    const { data } = await apiClient.get('/api/live-tracking/reverse-geocode', { params: { lat, lng } });
    return data;
  },
  guruAsk: async (question, routeCards = [], userAddress = '') => {
    const { data } = await apiClient.post('/api/live-tracking/guru/ask', {
      question,
      route_cards: routeCards,
      user_address: userAddress
    });
    return data;
  },
  guruAskOpenRouter: async (question, routeCards = [], userAddress = '') => {
    if (!OPENROUTER_API_KEY) return null;

    const payload = {
      model: OPENROUTER_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are Bus Guru AI for Transit Pulse, a Bengaluru bus assistant. Use only provided live data and never hallucinate route facts. Write plain text only (no markdown symbols like **, -, or numbered markdown). Keep responses concise and practical: one short summary plus a few lines with route, ETA, occupancy, status, and next action. If no exact route exists, say that clearly and suggest best alternatives.'
        },
        {
          role: 'user',
          content: JSON.stringify(
            {
              user_question: question,
              user_address: userAddress || 'Unknown',
              top_routes: (routeCards || []).slice(0, 10)
            },
            null,
            2
          )
        }
      ],
      temperature: 0.2
    };

    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Transit Pulse'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    return content ? { answer: content, source: 'openrouter' } : null;
  }
};

export const crowdApi = {
  predict: async (busId) => {
    const { data } = await apiClient.get('/api/crowd/predict', { params: { bus_id: busId } });
    return data;
  },
  forecast: async (routeId) => {
    const { data } = await apiClient.get(`/api/crowd/forecast/${routeId}`);
    return data;
  },
  trends: async (routeId) => {
    const { data } = await apiClient.get(`/api/crowd/trends/${routeId}`);
    return data;
  }
};

export const busApi = {
  search: async (busNumber) => {
    const { data } = await apiClient.get(`/api/buses/search/${busNumber}`);
    return data;
  },
  currentStop: async (busId) => {
    const { data } = await apiClient.get(`/api/buses/${busId}/current-stop`);
    return data;
  },
  upcomingStops: async (busId) => {
    const { data } = await apiClient.get(`/api/buses/${busId}/upcoming-stops`);
    return data;
  }
};
