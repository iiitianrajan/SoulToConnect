import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, CameraOff, Loader2, Mic, MicOff, PhoneOff, ShieldCheck } from 'lucide-react';
import { useSocket } from '../contexts/SocketContext';

const defaultIceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
const getIceServers = () => {
  try {
    const configured = JSON.parse(import.meta.env.VITE_RTC_ICE_SERVERS || 'null');
    return Array.isArray(configured) && configured.length ? configured : defaultIceServers;
  } catch { return defaultIceServers; }
};
const hasTurnServer = (servers) => servers.some((server) => {
  const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
  return urls.some((url) => /^turns?:/i.test(String(url || '')));
});

export default function BookingVideoCall() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { socket, isConnected, connectionError } = useSocket();
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const localStream = useRef(null);
  const peerConnection = useRef(null);
  const peerId = useRef('');
  const pendingCandidates = useRef([]);
  const role = useRef('customer');
  const [status, setStatus] = useState('Preparing camera…');
  const [error, setError] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [serviceName, setServiceName] = useState('Online service');

  useEffect(() => {
    if (!socket || !isConnected) return undefined;
    let active = true;

    const closePeer = () => {
      peerConnection.current?.close();
      peerConnection.current = null;
      peerId.current = '';
      pendingCandidates.current = [];
      if (remoteVideo.current) remoteVideo.current.srcObject = null;
    };

    const createPeer = () => {
      if (peerConnection.current) return peerConnection.current;
      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      localStream.current?.getTracks().forEach((track) => pc.addTrack(track, localStream.current));
      pc.onicecandidate = ({ candidate }) => {
        if (candidate && peerId.current) socket.emit('webrtc_ice_candidate', { bookingId, to: peerId.current, signal: candidate });
      };
      pc.ontrack = ({ streams }) => {
        if (remoteVideo.current && streams[0]) remoteVideo.current.srcObject = streams[0];
        setStatus('Connected');
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setStatus('Connected');
        if (['failed', 'disconnected'].includes(pc.connectionState)) setStatus('Connection interrupted');
      };
      peerConnection.current = pc;
      return pc;
    };

    const flushCandidates = async (pc) => {
      const queued = pendingCandidates.current.splice(0);
      for (const candidate of queued) await pc.addIceCandidate(candidate);
    };

    const handlePeerReady = async ({ bookingId: eventBookingId, peerId: nextPeerId, shouldCreateOffer }) => {
      if (!active || eventBookingId !== bookingId) return;
      peerId.current = nextPeerId;
      setStatus('Connecting to participant…');
      if (shouldCreateOffer) {
        const pc = createPeer();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc_offer', { bookingId, to: nextPeerId, signal: offer });
      }
    };
    const handleOffer = async ({ bookingId: eventBookingId, from, signal }) => {
      if (!active || eventBookingId !== bookingId) return;
      peerId.current = from;
      const pc = createPeer();
      await pc.setRemoteDescription(signal);
      await flushCandidates(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc_answer', { bookingId, to: from, signal: answer });
    };
    const handleAnswer = async ({ bookingId: eventBookingId, signal }) => {
      if (!active || eventBookingId !== bookingId || !peerConnection.current) return;
      await peerConnection.current.setRemoteDescription(signal);
      await flushCandidates(peerConnection.current);
    };
    const handleCandidate = async ({ bookingId: eventBookingId, signal }) => {
      if (!active || eventBookingId !== bookingId || !signal) return;
      const candidate = new RTCIceCandidate(signal);
      if (peerConnection.current?.remoteDescription) await peerConnection.current.addIceCandidate(candidate);
      else pendingCandidates.current.push(candidate);
    };
    const handlePeerLeft = ({ bookingId: eventBookingId }) => {
      if (eventBookingId !== bookingId) return;
      closePeer();
      setStatus('The other participant left. Waiting for them to rejoin…');
    };

    socket.on('booking_peer_ready', handlePeerReady);
    socket.on('webrtc_offer', handleOffer);
    socket.on('webrtc_answer', handleAnswer);
    socket.on('webrtc_ice_candidate', handleCandidate);
    socket.on('booking_peer_left', handlePeerLeft);

    const join = async () => {
      try {
        const iceServers = getIceServers();
        if (import.meta.env.PROD && !hasTurnServer(iceServers)) {
          throw new Error('Video calling is unavailable until a TURN server is configured. Please use the provider meeting link.');
        }
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone access is not supported in this browser');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        localStream.current = stream;
        if (localVideo.current) localVideo.current.srcObject = stream;
        setStatus('Joining secure booking room…');
        socket.emit('join_booking_call', { bookingId }, (result) => {
          if (!active) return;
          if (!result?.success) {
            stream.getTracks().forEach((track) => track.stop());
            localStream.current = null;
            if (localVideo.current) localVideo.current.srcObject = null;
            setError(result?.message || 'Unable to join this call');
            return;
          }
          role.current = result.role;
          setServiceName(result.booking?.serviceName || 'Online service');
          setStatus('Waiting for the other participant…');
        });
      } catch (mediaError) {
        setError(mediaError.message || 'Camera and microphone permission is required');
      }
    };
    join();

    return () => {
      active = false;
      socket.emit('leave_booking_call', { bookingId });
      socket.off('booking_peer_ready', handlePeerReady);
      socket.off('webrtc_offer', handleOffer);
      socket.off('webrtc_answer', handleAnswer);
      socket.off('webrtc_ice_candidate', handleCandidate);
      socket.off('booking_peer_left', handlePeerLeft);
      closePeer();
      localStream.current?.getTracks().forEach((track) => track.stop());
      localStream.current = null;
    };
  }, [bookingId, isConnected, socket]);

  const toggleTrack = (kind) => {
    const track = localStream.current?.getTracks().find((item) => item.kind === kind);
    if (!track) return;
    track.enabled = !track.enabled;
    if (kind === 'audio') setMicOn(track.enabled);
    else setCameraOn(track.enabled);
    if (peerId.current) socket?.emit('booking_media_state', { bookingId, to: peerId.current, media: { kind, enabled: track.enabled } });
  };
  const endCall = () => navigate(role.current === 'provider' ? '/provider/deliveries' : '/profile/service-bookings');

  return <main style={{ minHeight: 'calc(100vh - 64px)', background: '#0b1120', color: 'white', padding: 18, display: 'grid', placeItems: 'center' }}>
    <div style={{ width: 'min(1100px,100%)', display: 'grid', gap: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><div><p style={{ color: '#f59e0b', fontSize: 12, fontWeight: 800, textTransform: 'uppercase' }}>SoulToConnect video</p><h1 style={{ fontSize: 24, fontWeight: 850 }}>{serviceName}</h1></div><span style={{ display: 'flex', gap: 7, alignItems: 'center', color: '#cbd5e1', fontSize: 13 }}><ShieldCheck size={16} color="#22c55e" /> Booking-authorized room</span></header>
      {(error || connectionError) && <div style={{ background: '#7f1d1d', border: '1px solid #ef4444', borderRadius: 12, padding: 13 }}>{error || connectionError}</div>}
      <section style={{ position: 'relative', minHeight: 'min(68vh,650px)', borderRadius: 20, overflow: 'hidden', background: '#111827', border: '1px solid #334155' }}>
        <video ref={remoteVideo} autoPlay playsInline style={{ width: '100%', height: '100%', minHeight: 'min(68vh,650px)', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', inset: 0, display: status === 'Connected' ? 'none' : 'grid', placeItems: 'center', pointerEvents: 'none' }}><div style={{ textAlign: 'center', color: '#cbd5e1' }}><Loader2 className="animate-spin" style={{ margin: '0 auto 10px' }} /><p>{status}</p></div></div>
        <video ref={localVideo} autoPlay muted playsInline style={{ position: 'absolute', right: 16, bottom: 16, width: 'clamp(120px,22vw,240px)', aspectRatio: '16/10', objectFit: 'cover', borderRadius: 14, background: '#020617', border: '2px solid #475569', transform: 'scaleX(-1)' }} />
      </section>
      <footer style={{ display: 'flex', justifyContent: 'center', gap: 12 }}><button onClick={() => toggleTrack('audio')} aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'} style={controlButton}>{micOn ? <Mic /> : <MicOff />}</button><button onClick={() => toggleTrack('video')} aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'} style={controlButton}>{cameraOn ? <Camera /> : <CameraOff />}</button><button onClick={endCall} aria-label="End call" style={{ ...controlButton, background: '#dc2626', borderColor: '#ef4444' }}><PhoneOff /></button></footer>
    </div>
  </main>;
}

const controlButton = { width: 52, height: 52, borderRadius: 999, display: 'grid', placeItems: 'center', cursor: 'pointer', color: 'white', background: '#1e293b', border: '1px solid #475569' };
