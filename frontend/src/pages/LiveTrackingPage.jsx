import { useEffect, useMemo, useRef, useState } from 'react';
import { GoogleMap, Marker, useJsApiLoader } from '@react-google-maps/api';
import { liveTrackingApi } from '../services/api';
import { getSocket } from '../services/socket';

const mapContainerStyle = {
  width: '100%',
  height: '100%'
};

function LiveTrackingPage() {
  const [busId] = useState(1);
  const [liveData, setLiveData] = useState(null);
  const [routeData, setRouteData] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [userAddress, setUserAddress] = useState('Unknown');
  const [locationStatus, setLocationStatus] = useState('idle');
  const [locationHint, setLocationHint] = useState('');
  const [error, setError] = useState('');
  const [routeSearch, setRouteSearch] = useState('');
  const [routeLocationNames, setRouteLocationNames] = useState({});
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'guru',
      text: 'Hi, I am Bus Guru AI. Ask me about nearest bus, ETA, crowd level, or route status.'
    }
  ]);
  const watchIdRef = useRef(null);
  const mapRef = useRef(null);

  const normalizeGuruReply = (text) => {
    return String(text || '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-*]\s+/gm, '- ')
      .replace(/^\s*\d+\.\s+/gm, (match) => match)
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const center = useMemo(() => {
    if (userLocation) return userLocation;
    if (liveData) return { lat: liveData.latitude, lng: liveData.longitude };
    return { lat: 12.9716, lng: 77.5946 };
  }, [liveData, userLocation]);

  const distanceInKm = (lat1, lng1, lat2, lng2) => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return 6371 * c;
  };

  const fetchAllLiveRoutes = async () => {
    try {
      const allLive = await liveTrackingApi.allLive();
      const buses = allLive.buses || [];
      if (buses.length) {
        setRouteData(buses);
      }
      return buses;
    } catch {
      return [];
    }
  };

  const loadAll = async () => {
    try {
      const live = await liveTrackingApi.busLive(busId);

      setLiveData(live);

      const buses = await fetchAllLiveRoutes();
      if (!buses.length) {
        setRouteData((prev) => (prev.length ? prev : [live]));
      }

      setError('');
    } catch (e) {
      setError(e.response?.data?.detail || 'Unable to fetch live tracking data');
    }
  };

  useEffect(() => {
    loadAll();
  }, [busId]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchAllLiveRoutes();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join_bus_room', { bus_id: busId });
    socket.emit('join_route_room', { route_id: 1 });
    socket.emit('join_route_room', { route_id: 2 });

    const onBusUpdate = (payload) => {
      if (payload.bus_id === Number(busId)) setLiveData(payload);

      setRouteData((prev) => {
        if (!prev.length) return [payload];
        const idx = prev.findIndex((item) => item.bus_id === payload.bus_id);
        if (idx === -1) return [payload, ...prev];
        const next = [...prev];
        next[idx] = payload;
        return next;
      });
    };

    const onRouteUpdate = () => {
      fetchAllLiveRoutes();
    };

    socket.on('bus_update', onBusUpdate);
    socket.on('route_update', onRouteUpdate);

    return () => {
      socket.off('bus_update', onBusUpdate);
      socket.off('route_update', onRouteUpdate);
    };
  }, [busId]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const updateAddress = async (lat, lng) => {
    try {
      const geo = await liveTrackingApi.reverseGeocode(lat, lng);
      setUserAddress(geo.address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    } catch {
      setUserAddress(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    }
  };

  const requestUserLocation = async () => {
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setLocationHint('Geolocation is not supported on this device.');
      return;
    }

    if (!window.isSecureContext) {
      setLocationStatus('error');
      setLocationHint('Location access needs HTTPS or localhost.');
      return;
    }

    setLocationStatus('requesting');
    setLocationHint('Please click Allow in browser popup to share your location.');

    const options = {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    };

    try {
      if (navigator.permissions?.query) {
        const geoPermission = await navigator.permissions.query({ name: 'geolocation' });
        if (geoPermission.state === 'denied') {
          setLocationStatus('error');
          setLocationHint('Location is blocked in browser. Enable it from site settings, then click again.');
          return;
        }
      }
    } catch {
      // Continue with getCurrentPosition for browsers that do not support permission query.
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setUserLocation({ lat, lng });
        setLocationStatus('granted');
        setLocationHint('Location enabled. Tracking your live position.');
        if (mapRef.current) {
          mapRef.current.panTo({ lat, lng });
          mapRef.current.setZoom(17);
        }
        await updateAddress(lat, lng);

        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
        }

        watchIdRef.current = navigator.geolocation.watchPosition(
          (watchPos) => {
            setUserLocation({ lat: watchPos.coords.latitude, lng: watchPos.coords.longitude });
          },
          () => {
            setLocationStatus('granted');
            setLocationHint('Using last known exact location.');
          },
          options
        );
      },
      (geoError) => {
        setLocationStatus('error');
        if (geoError.code === 1) {
          setLocationHint('Permission denied. Please allow location in browser popup or site settings.');
          setUserAddress('Location permission denied');
        } else if (geoError.code === 2) {
          setLocationHint('Location unavailable. Please ensure GPS is on.');
        } else {
          setLocationHint('Location request timed out. Try again.');
        }
      },
      options
    );
  };

  const handleLocateNow = () => {
    requestUserLocation();
  };

  const statusClassName = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('delay')) return 'delay';
    if (s.includes('time')) return 'on-time';
    return 'neutral';
  };

  const crowdLabel = (value) => {
    if (value < 35) return 'Low';
    if (value < 70) return 'Medium';
    return 'High';
  };

  const occupancyClassName = (value) => {
    if (value < 35) return 'low';
    if (value < 70) return 'medium';
    return 'high';
  };

  const getStopAliases = () => ({
    nes: 'nes office',
    'nes office': 'nes office',
    ypr: 'yeshwanthpur',
    'yelahanka newtown': 'yelahanka',
    yelanka: 'yelahanka',
    mejestic: 'majestic',
    attur: 'attur layout',
    'attur layout': 'attur layout',
    btm: 'btm layout',
    krm: 'kr market'
  });

  const applyStopAliases = (text) => {
    const aliases = getStopAliases();
    const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let out = String(text || '').toLowerCase();
    for (const key of Object.keys(aliases).sort((a, b) => b.length - a.length)) {
      out = out.replace(new RegExp(`\\b${escapeRegex(key)}\\b`, 'g'), aliases[key]);
    }
    return out;
  };

  const getGuruRouteCandidates = (question) => {
    const normalized = applyStopAliases(question);
    const cleaned = normalized.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return routeCards.slice(0, 10);

    const parts = cleaned.split(/\bto\b/i).map((part) => part.trim()).filter(Boolean);
    const fromTerm = parts.length >= 2 ? parts[0] : '';
    const toTerm = parts.length >= 2 ? parts[parts.length - 1] : '';

    const directMatches = routeCards.filter((card) => {
      const text = `${card.currentStop} ${card.routeName} ${card.via} ${card.routeCode}`.toLowerCase();
      const fromOk = fromTerm ? text.includes(fromTerm) : true;
      const toOk = toTerm ? text.includes(toTerm) : true;
      return fromOk && toOk;
    });

    if (directMatches.length) return directMatches.slice(0, 12);

    const keywordTerms = cleaned
      .split(' ')
      .filter((term) => term.length >= 3 && !['from', 'bus', 'route'].includes(term));

    const fuzzyMatches = routeCards.filter((card) => {
      const text = `${card.currentStop} ${card.routeName} ${card.via} ${card.routeCode}`.toLowerCase();
      return keywordTerms.some((term) => text.includes(term));
    });

    if (fuzzyMatches.length) return fuzzyMatches.slice(0, 12);

    return routeCards.slice(0, 12);
  };

  const routeCards = useMemo(() => {
    const source = routeData.length ? routeData : liveData ? [liveData] : [];
    const groups = new Map();

    source.forEach((item) => {
      const routeKey = item.route_id ?? item.route_code ?? item.bus_id;
      if (!groups.has(routeKey)) {
        groups.set(routeKey, {
          routeId: routeKey,
          routeCode: item.route_code || 'BMTC',
          routeName: `${item.current_stop || 'Unknown'} to ${item.upcoming_stops?.length ? item.upcoming_stops[item.upcoming_stops.length - 1] : 'Destination'}`,
          buses: [],
        });
      }
      groups.get(routeKey).buses.push(item);
    });

    const cards = Array.from(groups.values()).map((group) => {
      const sortedBuses = [...group.buses].sort(
        (a, b) => Number(a.eta_next_stop_min || 9999) - Number(b.eta_next_stop_min || 9999)
      );
      const representative = sortedBuses[0] || group.buses[0];
      const etaValues = group.buses.map((item) => Number(item.eta_next_stop_min || 0)).filter((value) => value > 0);
      const avgEvery = etaValues.length ? etaValues.reduce((sum, value) => sum + value, 0) / etaValues.length : 1;
      const nextMin = etaValues.length ? Math.min(...etaValues) : Number(representative?.eta_next_stop_min || 1);
      const occupancyValues = group.buses.map((item) => Number(item.occupancy_percent || 0));
      const avgOccupancy = occupancyValues.length
        ? occupancyValues.reduce((sum, value) => sum + value, 0) / occupancyValues.length
        : Number(representative?.occupancy_percent || 0);
      const status = group.buses.some((item) => String(item.status || '').toLowerCase().includes('delay'))
        ? 'Slight Delay'
        : 'On Time';

      return {
        routeId: group.routeId,
        routeCode: group.routeCode,
        routeName: group.routeName,
        currentStop: representative?.current_stop || 'Unknown',
        nextStop: representative?.upcoming_stops?.[0] || 'Destination',
        currentLatitude: Number(representative?.latitude || 0),
        currentLongitude: Number(representative?.longitude || 0),
        currentLabel: routeLocationNames[group.routeId] || 'Resolving live location...',
        via: representative?.upcoming_stops?.length ? representative.upcoming_stops.join(' -> ') : 'Main corridor',
        every: Math.min(30, Math.max(1, Math.round(avgEvery))),
        next: Math.max(1, Math.round(nextMin)),
        occupancy: Math.round(avgOccupancy),
        status,
        distanceKm:
          userLocation && representative
            ? distanceInKm(
                userLocation.lat,
                userLocation.lng,
                Number(representative.latitude || 0),
                Number(representative.longitude || 0)
              )
            : null,
      };
    });

    return cards.sort((a, b) => {
      if (userLocation && a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm || a.next - b.next;
      }
      return a.next - b.next || String(a.routeId).localeCompare(String(b.routeId));
    });
  }, [routeData, liveData, routeLocationNames, userLocation]);

  const displayedRouteCards = useMemo(() => {
    if (!routeSearch.trim()) return routeCards;
    const q = applyStopAliases(routeSearch);
    const cardMatches = routeCards.filter((card) => {
      return (
        card.currentStop.toLowerCase().includes(q) ||
        card.routeName.toLowerCase().includes(q) ||
        card.routeCode.toLowerCase().includes(q) ||
        card.via.toLowerCase().includes(q)
      );
    });

    if (cardMatches.length) return cardMatches;

    // Handle trip-like search text such as "A to B" or conversational input.
    const normalize = (text) =>
      applyStopAliases(
        String(text || '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\b(from|to|bus|route|show|find|please|me|i|want|go)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      );

    const splitByTo = q.split(/\bto\b/i).map((part) => normalize(part)).filter(Boolean);
    const terms = splitByTo.length >= 2 ? [splitByTo[0], splitByTo[splitByTo.length - 1]] : [normalize(q)];

    if (terms.length >= 2) {
      const fromTerm = terms[0];
      const toTerm = terms[terms.length - 1];
      const directTripMatches = routeCards.filter((card) => {
        const text = `${card.currentStop} ${card.routeName} ${card.via} ${card.routeCode}`.toLowerCase();
        return text.includes(fromTerm) && text.includes(toTerm);
      });
      if (directTripMatches.length) return directTripMatches;

      const destinationMatches = routeCards.filter((card) => {
        const text = `${card.currentStop} ${card.routeName} ${card.via} ${card.routeCode}`.toLowerCase();
        return text.includes(toTerm);
      });
      if (destinationMatches.length) return destinationMatches;
    }

    const keywordTerms = terms
      .flatMap((term) => term.split(' '))
      .filter((term) => term.length >= 3);

    if (keywordTerms.length) {
      const fuzzyMatches = routeCards.filter((card) => {
        const text = `${card.currentStop} ${card.routeName} ${card.via} ${card.routeCode}`.toLowerCase();
        return keywordTerms.some((term) => text.includes(term));
      });
      if (fuzzyMatches.length) return fuzzyMatches;
    }

    // Never show an empty panel for unclear terms like short abbreviations (e.g., NES).
    return routeCards;
  }, [routeCards, routeSearch]);

  useEffect(() => {
    const unresolved = routeCards.filter((card) => !routeLocationNames[card.routeId]);
    if (unresolved.length === 0) return;

    let cancelled = false;

    Promise.all(
      unresolved.map(async (card) => {
        try {
          const geo = await liveTrackingApi.reverseGeocode(card.currentLatitude, card.currentLongitude);
          const address = geo.address || '';
          if (address.toLowerCase().includes('google api key not configured')) {
            const approx = card.currentStop && card.currentStop !== 'Unknown' ? `Near ${card.currentStop}` : null;
            return [card.routeId, approx || `${card.currentLatitude.toFixed(6)}, ${card.currentLongitude.toFixed(6)}`];
          }
          return [card.routeId, address || `${card.currentLatitude.toFixed(6)}, ${card.currentLongitude.toFixed(6)}`];
        } catch {
          const approx = card.currentStop && card.currentStop !== 'Unknown' ? `Near ${card.currentStop}` : null;
          return [card.routeId, approx || `${card.currentLatitude.toFixed(6)}, ${card.currentLongitude.toFixed(6)}`];
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setRouteLocationNames((prev) => {
        const next = { ...prev };
        for (const [id, name] of entries) {
          next[id] = name;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [routeCards, routeLocationNames]);

  const buildGuruReply = (question) => {
    const q = question.toLowerCase().trim();
    const nearest = routeCards[0];

    if (!routeCards.length) {
      return 'Live route data is still loading. Please ask again in a few seconds.';
    }

    const clean = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const contains = (text, token) => clean(text).includes(clean(token));
    const STOP_ALIASES = getStopAliases();

    const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const applyStopAliases = (text) => {
      let out = String(text || '').toLowerCase();
      const aliases = Object.keys(STOP_ALIASES).sort((a, b) => b.length - a.length);
      for (const key of aliases) {
        out = out.replace(new RegExp(`\\b${escapeRegex(key)}\\b`, 'g'), STOP_ALIASES[key]);
      }
      return out;
    };

    const editDistance = (a, b) => {
      const x = clean(a);
      const y = clean(b);
      if (!x) return y.length;
      if (!y) return x.length;
      const dp = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
      for (let i = 0; i <= x.length; i += 1) dp[i][0] = i;
      for (let j = 0; j <= y.length; j += 1) dp[0][j] = j;
      for (let i = 1; i <= x.length; i += 1) {
        for (let j = 1; j <= y.length; j += 1) {
          const cost = x[i - 1] === y[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
      }
      return dp[x.length][y.length];
    };

    const normalizeStopPhrase = (text) =>
      applyStopAliases(
        String(text || '')
        .replace(/\b(i want to go|i want go|i want|please|give|show|tell|when will bus come|when bus come|when will|bus come|from|to)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      );

    const stripFiller = (text) =>
      String(text || '')
        .toLowerCase()
        .replace(/\b(i|me|want|need|go|going|travel|trip|route|bus|please|kindly|give|show|tell|for|the|a)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const collectStops = (card) => {
      const viaStops = String(card.via || '')
        .split('->')
        .map((s) => s.trim())
        .filter(Boolean);

      const routeStops = String(card.routeName || '')
        .split(' to ')
        .map((s) => s.trim())
        .filter(Boolean);

      return Array.from(new Set([card.currentStop, ...routeStops, ...viaStops].filter(Boolean)));
    };

    const orderedPathStops = (card) => {
      const routeTitle = String(card?.routeName || '');
      const parts = routeTitle.split(' to ').map((s) => s.trim()).filter(Boolean);
      const start = parts[0] || String(card?.currentStop || '').trim();
      const end = parts[parts.length - 1] || '';
      const viaStops = String(card?.via || '')
        .split('->')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => s.toLowerCase() !== 'main corridor' && s.toLowerCase() !== 'destination');

      const merged = [start, ...viaStops, end].filter(Boolean);
      const unique = [];
      const seen = new Set();
      for (const stop of merged) {
        const key = clean(stop);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(stop);
        }
      }
      return unique;
    };

    const findStopIndexInPath = (card, stopName) => {
      const pathStops = orderedPathStops(card);
      const exactIndex = pathStops.findIndex((s) => clean(s) === clean(stopName));
      if (exactIndex >= 0) return exactIndex;
      return pathStops.findIndex((s) => contains(s, stopName) || contains(stopName, s));
    };

    const getRouteStops = (card) => collectStops(card).map((s) => s.trim()).filter(Boolean);

    const routeServesStop = (card, stop) => {
      const stops = getRouteStops(card);
      return stops.some((s) => contains(s, stop));
    };

    const findCommonStopBetween = (cardA, cardB) => {
      const stopsA = getRouteStops(cardA);
      const stopsB = getRouteStops(cardB);
      for (const sa of stopsA) {
        const match = stopsB.find((sb) => contains(sa, sb) || contains(sb, sa));
        if (match) return sa;
      }
      return null;
    };

    const allStops = Array.from(
      new Set(
        routeCards
          .flatMap((card) => collectStops(card))
          .filter((s) => s && s.toLowerCase() !== 'unknown')
      )
    );

    const findBestStop = (raw) => {
      const value = normalizeStopPhrase(raw);
      if (!value) return null;
      const exact = allStops.find((stop) => clean(stop) === clean(value));
      if (exact) return exact;

      const partial = allStops.find((stop) => contains(stop, value) || contains(value, stop));
      if (partial) return partial;

      let best = null;
      let bestScore = Number.MAX_SAFE_INTEGER;
      for (const stop of allStops) {
        const score = editDistance(value, stop);
        if (score < bestScore) {
          best = stop;
          bestScore = score;
        }
      }

      const limit = clean(value).length <= 5 ? 2 : 3;
      return bestScore <= limit ? best : null;
    };

    const suggestStops = (raw, limit = 3) => {
      const value = normalizeStopPhrase(raw);
      if (!value) return [];
      return [...allStops]
        .map((stop) => ({ stop, score: editDistance(value, stop) }))
        .sort((a, b) => a.score - b.score)
        .slice(0, limit)
        .map((item) => item.stop);
    };

    const summarizeRoutes = (limit = 5) =>
      routeCards
        .slice(0, limit)
        .map((route) => `${route.routeCode}: ${route.routeName}`)
        .join('\n');

    const buildHelpfulFallback = (unknownText = '') => {
      const trimmed = String(unknownText || '').trim();
      const suggestions = suggestStops(trimmed, 5);
      const routeSummary = summarizeRoutes(5);

      if (suggestions.length) {
        return [
          trimmed ? `I could not match "${trimmed}".` : 'I could not match that place.',
          `Did you mean:\n\n${suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
          `Try asking: "from ${suggestions[0]} to Majestic"`
        ].join('\n\n');
      }

      return [
        trimmed ? `I could not fully understand "${trimmed}".` : 'I could not fully understand that message.',
        'I can still help with these:',
        '1. Bus route between two stops',
        '2. Next bus ETA',
        '3. Crowd / occupancy',
        '4. Route status or delay',
        '5. Nearest bus or your current location',
        '',
        `Top routes:\n${routeSummary}`,
        'Try: "from Hebbal to Majestic" or "when will bus come to Majestic"'
      ].join('\n');
    };

    const cleanStopToken = (text) => {
      if (!text) return '';
      return stripFiller(
        String(text)
          .replace(/[.,;!?]/g, ' ')
          .replace(/\b(please|suggest|advise|help|now|today|quickly|fast)\b/gi, ' ')
          .replace(/\b(when|eta|arrive|arrival|come|reach)\b.*$/i, ' ')
          .trim()
      );
    };

    const extractTripStops = (text) => {
      const normalized = String(text || '').toLowerCase();
      const patterns = [
        {
          regex: /\bfrom\s+([a-z0-9\s]+?)\s+to\s+([a-z0-9\s]+?)(?:$|[.,;!?]|\b(when|eta|arrive|come|reach|suggest|please)\b)/i,
          map: (m) => ({ from: m[1], to: m[2] })
        },
        {
          regex: /\bto\s+([a-z0-9\s]+?)\s+from\s+([a-z0-9\s]+?)(?:$|[.,;!?]|\b(when|eta|arrive|come|reach|suggest|please)\b)/i,
          map: (m) => ({ from: m[2], to: m[1] })
        },
        {
          regex: /\b(?:go|travel|trip)\s+to\s+([a-z0-9\s]+?)\s+from\s+([a-z0-9\s]+?)(?:$|[.,;!?]|\b(when|eta|arrive|come|reach|suggest|please)\b)/i,
          map: (m) => ({ from: m[2], to: m[1] })
        }
      ];

      for (const pattern of patterns) {
        const match = normalized.match(pattern.regex);
        if (match) {
          return {
            from: cleanStopToken(pattern.map(match).from),
            to: cleanStopToken(pattern.map(match).to)
          };
        }
      }

      return { from: '', to: '' };
    };

    const routeCodeTokens = q.match(/[a-z]*\d+[a-z]*/g) || [];
    const clauses = q.split(/[!?.,;]/).map((part) => part.trim()).filter(Boolean);
    const primaryClause = clauses[0] || q;

    const isGreeting = /\b(hi|hello|hey|yo|good morning|good afternoon|good evening)\b/i.test(q);
    const isHowAreYou = /\b(how are you|how r u|how are u|how do you do)\b/i.test(q);
    const isThanks = /\b(thanks|thank you|thx|ty)\b/i.test(q);
    const isWhoAreYou = /\b(who are you|what are you|your name)\b/i.test(q);
    const isHelp = /\b(help|what can you do|how to use|commands|examples)\b/i.test(q);

    if (isHowAreYou) {
      return 'I am doing great and tracking live buses for you. Tell me your trip like "Hebbal to Majestic" and I will show bus number, ETA, current location, occupancy, and status.';
    }

    if (isGreeting) {
      return 'Hi! I am Bus Guru AI. Ask me your trip (for example: "from Hebbal to Majestic") and I will give the next buses with full live details.';
    }

    if (isWhoAreYou) {
      return 'I am Bus Guru AI, your live transit assistant for route, ETA, occupancy, delay status, and nearest bus updates.';
    }

    if (isThanks) {
      return 'You are welcome. Ask anytime and I will help you with live bus details.';
    }

    if (isHelp) {
      return 'Try these: \n\n1) "Hebbal to Majestic"\n\n2) "When will bus come to Majestic"\n\n3) "Nearest bus"\n\n4) "Crowd on 500D"\n\n5) "Status of 500A"';
    }

    let fromStopInput = null;
    let toStopInput = null;

    const extractedTrip = extractTripStops(q);
    if (extractedTrip.from && extractedTrip.to) {
      fromStopInput = extractedTrip.from;
      toStopInput = extractedTrip.to;
    }

    if (!fromStopInput || !toStopInput) {
      const partsByTo = primaryClause.split(/\bto\b/i).map((part) => part.trim()).filter(Boolean);
      if (partsByTo.length >= 2) {
        fromStopInput = cleanStopToken(partsByTo[partsByTo.length - 2]);
        toStopInput = cleanStopToken(partsByTo[partsByTo.length - 1]);
      }
    }

    if (!fromStopInput || !toStopInput) {
      const fromToMatch = primaryClause.match(/(?:from\s+)?([a-z0-9\s]+?)\s+to\s+([a-z0-9\s]+)/i);
      fromStopInput = cleanStopToken(fromToMatch?.[1]?.trim());
      toStopInput = cleanStopToken(fromToMatch?.[2]?.trim());
    }

    const fromStop = findBestStop(fromStopInput);
    const toStop = findBestStop(toStopInput);

    const routeFromCode = routeCards.find((card) => {
      const code = clean(card.routeCode);
      return routeCodeTokens.some((token) => clean(token) === code);
    });

    const routeFromText = routeCards.find((card) => {
      const current = (card.currentStop || '').toLowerCase();
      const routeName = (card.routeName || '').toLowerCase();
      const via = (card.via || '').toLowerCase();
      return q.includes(current) || q.includes(routeName) || q.includes(via);
    });

    const targetRoute = routeFromCode || routeFromText;

    if (fromStopInput && toStopInput) {
      const routeByTrip = routeCards.find((card) => {
        const fromTarget = fromStop || fromStopInput;
        const toTarget = toStop || toStopInput;
        const text = `${card.routeName} ${card.via} ${card.currentStop}`;
        if (!(contains(text, fromTarget) && contains(text, toTarget))) {
          return false;
        }
        const fromIndex = findStopIndexInPath(card, fromTarget);
        const toIndex = findStopIndexInPath(card, toTarget);
        return fromIndex >= 0 && toIndex >= 0 && fromIndex < toIndex;
      });

      const formatBusDetailsSimple = (bus, routeCode) => {
        const parseRouteMainStops = (cardLike, fallbackCurrentStop) => {
          const routeTitle = String(cardLike?.routeName || '');
          const parts = routeTitle.split(' to ').map((s) => s.trim()).filter(Boolean);
          const start = parts[0] || String(fallbackCurrentStop || 'Start').trim();
          const end = parts[parts.length - 1] || 'Destination';

          const viaStops = String(cardLike?.via || '')
            .split('->')
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((s) => s.toLowerCase() !== 'main corridor' && s.toLowerCase() !== 'destination');

          const merged = [start, ...viaStops, end].filter(Boolean);
          const uniqueStops = [];
          const seen = new Set();
          for (const stop of merged) {
            const key = stop.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              uniqueStops.push(stop);
            }
          }

          // Ensure at least 4 visible stops for readability when data is sparse.
          if (uniqueStops.length < 4) {
            const nextStop = String(cardLike?.nextStop || '').trim();
            if (nextStop && !seen.has(nextStop.toLowerCase())) {
              uniqueStops.splice(Math.max(1, uniqueStops.length - 1), 0, nextStop);
              seen.add(nextStop.toLowerCase());
            }
          }

          while (uniqueStops.length < 4) {
            uniqueStops.splice(Math.max(1, uniqueStops.length - 1), 0, 'Intermediate Stop');
          }

          if (fromStop && toStop) {
            const fromIndex = uniqueStops.findIndex((s) => clean(s) === clean(fromStop) || contains(s, fromStop));
            const toIndex = uniqueStops.findIndex((s) => clean(s) === clean(toStop) || contains(s, toStop));
            if (fromIndex >= 0 && toIndex >= 0 && fromIndex < toIndex) {
              const directionalStops = uniqueStops.slice(fromIndex, toIndex + 1);
              while (directionalStops.length < 4) {
                directionalStops.splice(Math.max(1, directionalStops.length - 1), 0, 'Intermediate Stop');
              }
              return directionalStops.slice(0, 6).join(' -> ');
            }
          }

          return uniqueStops.slice(0, 6).join(' -> ');
        };

        const routeCardForBus =
          routeCards.find((card) => String(card.routeCode).toLowerCase() === String(routeCode || bus.route_code || '').toLowerCase()) ||
          routeCards.find((card) => String(card.routeId) === String(bus.route_id));
        const routePath = parseRouteMainStops(routeCardForBus, bus.current_stop);

        return [
          `Bus number: ${bus.bus_number || 'N/A'}`,
          `Route: ${routeCode || bus.route_code || 'N/A'}`,
          `Path: ${routePath}`,
          `Current location: ${bus.current_stop || 'Unknown'}`,
          `Arrives in: ${bus.eta_next_stop_min || 'N/A'} min`,
          `Occupancy: ${Math.round(bus.occupancy_percent || 0)}%`,
          `Status: ${bus.status || 'On Time'}`
        ].join('\n');
      };

      if (routeByTrip) {
        const getBusDetails = () => {
          const source = routeData.length ? routeData : liveData ? [liveData] : [];
          const routeBuses = source
            .filter((bus) => String(bus.route_id) === String(routeByTrip.routeId))
            .sort((a, b) => Number(a.eta_next_stop_min || 999) - Number(b.eta_next_stop_min || 999))
            .slice(0, 5);

          return routeBuses
            .map((bus, index) => `Bus ${index + 1}:\n${formatBusDetailsSimple(bus, routeByTrip.routeCode)}`)
            .join('\n\n');
        };

        const tripLine = [
          `Direct buses found from ${fromStop || fromStopInput} to ${toStop || toStopInput}.`,
          'Board any of these buses:',
          getBusDetails()
        ].join('\n\n');

        const arrivalClause = clauses.find((part) => /when|arrive|come|reach/.test(part)) || q;
        const arrivalCandidate =
          arrivalClause.match(/(?:to|at|for)\s+([a-z0-9\s]+)/i)?.[1]?.trim() ||
          arrivalClause.match(/(?:come|reach|arrive)\s+(?:to\s+)?([a-z0-9\s]+)/i)?.[1]?.trim();
        const arrivalStop = findBestStop(arrivalCandidate);

        if (arrivalStop) {
          const source = routeData.length ? routeData : liveData ? [liveData] : [];
          const busesAtStop = source
            .filter((bus) => contains(`${bus.current_stop || ''} ${bus.upcoming_stops?.join(' ') || ''}`, arrivalStop))
            .sort((a, b) => Number(a.eta_next_stop_min || 999) - Number(b.eta_next_stop_min || 999))
            .slice(0, 6);

          if (busesAtStop.length) {
            const arrivalDetails = busesAtStop
              .map(
                (bus, index) => `Next bus ${index + 1}:\n${formatBusDetailsSimple(bus, bus.route_code || 'N/A')}`
              )
              .join('\n\n');
            return `${tripLine}\n\nAlso for ${arrivalStop}, next arrivals are:\n\n${arrivalDetails}`;
          }
        }

        return tripLine;
      }

      if (!fromStop || !toStop) {
        const unknown = !fromStop ? fromStopInput : toStopInput;
        const knownStop = fromStop || toStop;

        if (knownStop) {
          const knownStopRoutes = routeCards
            .filter((card) => routeServesStop(card, knownStop))
            .slice(0, 5);

          if (knownStopRoutes.length) {
            return [
              `I could not match "${unknown}" exactly in live feed.`,
              `But I found live buses for ${knownStop}:`,
              knownStopRoutes
                .map((route) => `${route.routeCode} (${route.routeName}) - next ${route.next} min`)
                .join('\n'),
              `Try: "when will bus come to ${knownStop}" for exact arrivals.`
            ].join('\n\n');
          }
        }

        return buildHelpfulFallback(unknown);
      }

      const closeMatches = routeCards
        .filter((card) => {
          const text = `${card.routeName} ${card.via} ${card.currentStop}`;
          return contains(text, fromStop || fromStopInput) || contains(text, toStop || toStopInput);
        })
        .slice(0, 3);

      const startRoutes = routeCards.filter((card) => routeServesStop(card, fromStop || fromStopInput)).slice(0, 4);
      const endRoutes = routeCards.filter((card) => routeServesStop(card, toStop || toStopInput)).slice(0, 4);

      if (startRoutes.length && endRoutes.length) {
        let interchange = null;
        let startChoice = null;
        let endChoice = null;

        for (const sRoute of startRoutes) {
          for (const eRoute of endRoutes) {
            const common = findCommonStopBetween(sRoute, eRoute);
            if (common) {
              interchange = common;
              startChoice = sRoute;
              endChoice = eRoute;
              break;
            }
          }
          if (interchange) break;
        }

        if (interchange && startChoice && endChoice) {
          return [
            `No single direct bus found now from ${fromStop || fromStopInput} to ${toStop || toStopInput}.`,
            `Easy plan:`,
            `Step 1: Take ${startChoice.routeCode} from ${fromStop || fromStopInput} and get down at ${interchange}.`,
            `Step 2: From ${interchange}, take ${endChoice.routeCode} to ${toStop || toStopInput}.`,
            `If one bus is full, check the next bus in the same route.`
          ].join('\n\n');
        }
      }

      if (closeMatches.length) {
        return [
          `No direct live bus found now from ${fromStop || fromStopInput} to ${toStop || toStopInput}.`,
          `Try these nearby routes: ${closeMatches.map((r) => `${r.routeCode} (${r.routeName})`).join(', ')}.`,
          `Tip: Ask "when will bus come to ${toStop || toStopInput}" for next arrivals.`
        ].join('\n\n');
      }

      return buildHelpfulFallback(`${fromStop || fromStopInput} to ${toStop || toStopInput}`);
    }

    const arrivalClause = clauses.find((part) => /when|arrive|come|reach/.test(part)) || q;
    const stopMentionRaw =
      arrivalClause.match(/(?:to|at|for)\s+([a-z0-9\s]+)/i)?.[1]?.trim() ||
      arrivalClause.match(/(?:come|reach|arrive)\s+(?:to\s+)?([a-z0-9\s]+)/i)?.[1]?.trim();
    const stopMention = findBestStop(stopMentionRaw);

    if (stopMention && (q.includes('when') || q.includes('come') || q.includes('arrive') || q.includes('reach'))) {
      const source = routeData.length ? routeData : liveData ? [liveData] : [];
      const matches = source
        .filter((bus) => contains(`${bus.current_stop || ''} ${bus.upcoming_stops?.join(' ') || ''}`, stopMention))
        .sort((a, b) => Number(a.eta_next_stop_min || 999) - Number(b.eta_next_stop_min || 999))
        .slice(0, 8);

      if (matches.length) {
        const busList = matches
          .map(
            (bus, index) =>
              `Bus ${index + 1}:\nRoute: ${bus.route_code || 'N/A'}\nBus number: ${bus.bus_number || 'N/A'}\nCurrent location: ${bus.current_stop || 'Unknown'}\nArrives in: ${bus.eta_next_stop_min || 'N/A'} min\nOccupancy: ${Math.round(bus.occupancy_percent || 0)}%\nStatus: ${bus.status || 'On Time'}`
          )
          .join('\n\n');
        return `Next buses coming to ${stopMention}:\n\n${busList}`;
      }
      return `I could not find live arrivals for ${stopMention} right now.`;
    }

    if (stopMentionRaw && (q.includes('when') || q.includes('come') || q.includes('arrive') || q.includes('reach'))) {
      return buildHelpfulFallback(stopMentionRaw);
    }

    if (q.includes('where am i') || q.includes('my location')) {
      return `Your current location is ${userAddress || 'Unknown'}.`;
    }

    if (q.includes('nearest') || q.includes('closest')) {
      const distance = nearest.distanceKm !== null ? ` (${nearest.distanceKm.toFixed(1)} km away)` : '';
      return `Nearest route is ${nearest.routeCode}, currently near ${nearest.currentStop}. Next bus in about ${nearest.next} min${distance}.`;
    }

    if (targetRoute && (q.includes('where') || q.includes('location') || q.includes('current'))) {
      return `Route ${targetRoute.routeCode} is currently at ${targetRoute.currentLabel}.`;
    }

    if (targetRoute && (q.includes('eta') || q.includes('next') || q.includes('arrive') || q.includes('when'))) {
      return `Route ${targetRoute.routeCode}: next bus in ${targetRoute.next} min, frequency every ${targetRoute.every} min.`;
    }

    if (targetRoute && (q.includes('crowd') || q.includes('occupancy') || q.includes('full'))) {
      return `Route ${targetRoute.routeCode} crowd is ${Math.round(targetRoute.occupancy)}% (${crowdLabel(targetRoute.occupancy)}).`;
    }

    if (targetRoute && (q.includes('status') || q.includes('delay') || q.includes('late') || q.includes('on time'))) {
      return `Route ${targetRoute.routeCode} status: ${targetRoute.status}.`;
    }

    if (q.includes('crowd') || q.includes('occupancy') || q.includes('full')) {
      const source = routeData.length ? routeData : liveData ? [liveData] : [];
      const byOccupancy = [...source].sort((a, b) => Number(b.occupancy_percent || 0) - Number(a.occupancy_percent || 0)).slice(0, 6);

      if (byOccupancy.length) {
        const crowdList = byOccupancy
          .map(
            (bus) =>
              `${bus.route_code} - Bus ${bus.bus_number}: ${Math.round(bus.occupancy_percent || 0)}% (${crowdLabel(Math.round(bus.occupancy_percent || 0))}), At ${bus.current_stop}, ETA ${bus.eta_next_stop_min || 'N/A'} min`
          )
          .join('\n\n');
        return `Bus occupancy levels (highest first):\n${crowdList}`;
      }
    }

    if (q.includes('eta') || q.includes('next') || q.includes('arrive') || q.includes('when')) {
      const source = routeData.length ? routeData : liveData ? [liveData] : [];
      const nextBuses = source
        .sort((a, b) => Number(a.eta_next_stop_min || 999) - Number(b.eta_next_stop_min || 999))
        .slice(0, 6);

      if (nextBuses.length) {
        const busList = nextBuses
          .map(
            (bus) =>
              `${bus.route_code || 'N/A'} - Bus ${bus.bus_number || 'N/A'}: ${bus.eta_next_stop_min || 'N/A'} min, At: ${bus.current_stop || 'Unknown'}, Occupancy: ${Math.round(bus.occupancy_percent || 0)}%, ${bus.status || 'On Time'}`
          )
          .join('\n\n');
        return `Next buses coming:\n${busList}`;
      }
    }

    if (q.includes('status') || q.includes('delay') || q.includes('late') || q.includes('on time')) {
      const source = routeData.length ? routeData : liveData ? [liveData] : [];
      const delayed = source.filter((bus) => String(bus.status || '').toLowerCase().includes('delay'));
      const onTime = source.filter((bus) => !String(bus.status || '').toLowerCase().includes('delay'));

      let response = '';
      if (delayed.length) {
        response += `Delayed buses (${delayed.length}):\n`;
        response += delayed
          .slice(0, 4)
          .map((bus) => `${bus.route_code} - Bus ${bus.bus_number}: ${bus.current_stop}, Occupancy: ${Math.round(bus.occupancy_percent || 0)}%`)
          .join('\n\n');
      }
      if (onTime.length) {
        response += delayed.length ? '\n\nOn-Time buses:\n' : 'On-Time buses:\n';
        response += onTime
          .slice(0, 4)
          .map((bus) => `${bus.route_code} - Bus ${bus.bus_number}: ETA ${bus.eta_next_stop_min || 'N/A'} min`)
          .join('\n\n');
      }
      return response || 'All buses currently on time.';
    }

    if (routeCodeTokens.length) {
      return `I could not find that exact route in live feed. Try one of these: ${routeCards.slice(0, 6).map((r) => r.routeCode).join(', ')}.`;
    }

    return buildHelpfulFallback(q);
  };

  const onChatSubmit = async (e) => {
    e.preventDefault();
    const question = chatInput.trim();
    if (!question) return;

    const now = Date.now();
    const userMsg = {
      id: now,
      sender: 'user',
      text: question
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');

    let replyText = '';
    let llmErrorDetail = '';
    const isTransitIntent = /\b(from\s+.+\s+to\s+.+|to\s+.+\s+from\s+.+|nearest|closest|eta|arrive|when|crowd|occupancy|status|delay|route|bus)\b/i.test(question);

    // For transit-intent questions, trust deterministic logic first to avoid LLM hallucinations.
    if (isTransitIntent) {
      replyText = buildGuruReply(question);
      if (replyText && /could not (fully )?understand|could not match/i.test(replyText)) {
        replyText += '\n\nNote: Current answer is based on active live-feed routes only, not full city-wide BMTC inventory.';
      }
    }

    const candidateRoutes = getGuruRouteCandidates(question).map((card) => ({
      routeCode: card.routeCode,
      routeName: card.routeName,
      currentStop: card.currentStop,
      nextStop: card.nextStop,
      every: card.every,
      next: card.next,
      occupancy: card.occupancy,
      status: card.status
    }));
    if (!replyText) {
      try {
        const llm = await liveTrackingApi.guruAsk(
          question,
          candidateRoutes,
          userAddress || 'Unknown'
        );
        replyText = llm?.answer || '';
      } catch (err) {
        llmErrorDetail = err?.response?.data?.detail || '';
        replyText = '';
      }
    }

    if (!replyText) {
      try {
        const openRouterReply = await liveTrackingApi.guruAskOpenRouter(
          question,
          candidateRoutes,
          userAddress || 'Unknown'
        );
        replyText = openRouterReply?.answer || '';
      } catch {
        replyText = '';
      }
    }

    if (!replyText) {
      const localReply = buildGuruReply(question);
      replyText = llmErrorDetail ? `LLM is not active right now (${llmErrorDetail}).\n\n${localReply}` : localReply;
    }

    replyText = normalizeGuruReply(replyText);

    const guruMsg = {
      id: now + 1,
      sender: 'guru',
      text: replyText
    };

    setChatMessages((prev) => [...prev, guruMsg]);
  };

  return (
    <main className="tracking-page">
      {error && <p className="error-text">{error}</p>}

      <section className="tracking-grid">
        <article className="panel map-panel">
          <button
            type="button"
            className={`location-btn ${locationStatus === 'granted' ? 'active' : ''}`}
            onClick={requestUserLocation}
            disabled={locationStatus === 'requesting'}
          >
            {locationStatus === 'requesting' ? 'Locating...' : locationStatus === 'granted' ? 'Location On' : 'Use My Location'}
          </button>

          <button
            type="button"
            className="location-fab"
            onClick={handleLocateNow}
            title="Show my current location"
            aria-label="Show my current location"
          >
            ◎
          </button>

          {isLoaded ? (
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              center={center}
              zoom={userLocation ? 15 : 13}
              onLoad={(map) => {
                mapRef.current = map;
              }}
            >
              {userLocation ? (
                <Marker
                  position={userLocation}
                  title="You are here"
                  icon={{
                    url: 'http://maps.google.com/mapfiles/ms/icons/red-dot.png',
                    scaledSize: window.google ? new window.google.maps.Size(48, 48) : undefined,
                  }}
                />
              ) : liveData ? (
                <Marker
                  position={{ lat: liveData.latitude, lng: liveData.longitude }}
                  title={`Bus: ${liveData.bus_number || 'Transit Pulse'}`}
                  icon={{ url: 'http://maps.google.com/mapfiles/ms/icons/red-dot.png' }}
                />
              ) : null}
            </GoogleMap>
          ) : (
            <div className="map-fallback">
              <h3>Map Preview</h3>
              <p>Google Map is loading or API key is unavailable.</p>
              <p>Bus coordinates: {liveData ? `${liveData.latitude.toFixed(5)}, ${liveData.longitude.toFixed(5)}` : 'Waiting for live feed'}</p>
            </div>
          )}
          {locationHint && <p className="location-hint">{locationHint}</p>}
        </article>

        <article className="panel routes-panel">
          <div className="routes-head">
            <h3>Bus Routes</h3>
          </div>
          <input
            value={routeSearch}
            onChange={(e) => setRouteSearch(e.target.value)}
            className="routes-search"
            placeholder="Search routes, destinations..."
          />
          <div className="route-filters">
            <span className="chip chip-active">All</span>
            <span className="chip">BMTC</span>
          </div>

          <div className="routes-list">
            {displayedRouteCards.length === 0 ? (
              <p className="routes-empty">No route matches found.</p>
            ) : (
              displayedRouteCards.map((card) => (
                <article className="route-card" key={card.routeId}>
                  <div className="route-left-badge">{card.routeCode}</div>
                  <div className="route-main">
                    <div className="route-topline">
                      <strong>{card.routeName}</strong>
                      <span className="mini-badge">BMTC</span>
                    </div>
                    <p><b>Current:</b> {card.currentLabel}</p>
                    <p><b>Via:</b> {card.via}</p>
                    <p><b>Next Stop:</b> {card.nextStop}</p>
                    <div className="route-metrics">
                      <span>Every: {card.every} min</span>
                      <span>Occupancy {Math.round(card.occupancy)}%</span>
                    </div>
                    <div className="progress-wrap">
                      <span>Next: {card.next} min</span>
                      <div className="progress-bar">
                        <div
                          style={{ width: `${Math.min(100, Math.max(4, card.occupancy))}%` }}
                          className={`progress-fill ${occupancyClassName(card.occupancy)}`}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="route-right-state">
                    <span className={`pill ${statusClassName(card.status)}`}>{card.status}</span>
                    <span className={`pill crowd-pill ${occupancyClassName(card.occupancy)}`}>{crowdLabel(card.occupancy)}</span>
                  </div>
                </article>
              ))
            )}
          </div>
        </article>

        <section className="panel guru-chat-panel">
          <div className="guru-chat-head">
            <h3>Bus Guru AI</h3>
            <span className="guru-chat-status">Live Assistant</span>
          </div>

          <div className="guru-chat-messages">
            {chatMessages.map((msg) => (
              <div key={msg.id} className={`guru-msg ${msg.sender === 'user' ? 'user' : 'guru'}`}>
                {msg.text}
              </div>
            ))}
          </div>

          <form className="guru-chat-form" onSubmit={onChatSubmit}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask Bus Guru AI..."
            />
            <button type="submit">Send</button>
          </form>
        </section>
      </section>

    </main>
  );
}

export default LiveTrackingPage;
