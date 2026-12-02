import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useSocket } from '../contexts/SocketContext';

const defaultIceServers = [{ urls: 'stun:stun.l.google.com:19302' }];

const getIceServers = () => {
  try {
    const configured = JSON.parse(import.meta.env.VITE_RTC_ICE_SERVERS || 'null');
    return Array.isArray(configured) && configured.length ? configured : defaultIceServers;
  } catch {
    return defaultIceServers;
  }
};

const hasTurnServer = (servers) => servers.some((server) => {
  const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
  return urls.some((url) => /^turns?:/i.test(String(url || '')));
});

const mediaConstraints = (mode) => ({
  video: mode === 'video'
    ? {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user',
      }
    : false,
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
});

const mediaErrorDetails = (error, mode) => {
  const audioOnlyAvailable = mode === 'video'
    && ['NotReadableError', 'TrackStartError', 'NotFoundError', 'OverconstrainedError', 'AbortError'].includes(error?.name);

  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return {
        message: 'Camera or microphone permission is blocked. Allow access in the browser address bar, then retry.',
        audioOnlyAvailable: false,
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        message: 'The camera or microphone is already being used by another app or browser tab. Close it there, then retry.',
        audioOnlyAvailable,
      };
    case 'NotFoundError':
      return {
        message: mode === 'video'
          ? 'No available camera was found. Connect a camera or continue with microphone only.'
          : 'No available microphone was found on this device.',
        audioOnlyAvailable,
      };
    case 'OverconstrainedError':
      return {
        message: 'The selected media device cannot satisfy the requested settings. Retry or continue with microphone only.',
        audioOnlyAvailable,
      };
    case 'AbortError':
      return {
        message: 'The browser could not start the media device. Check the device and retry.',
        audioOnlyAvailable,
      };
    default:
      return {
        message: error?.message || 'Camera and microphone access could not be started.',
        audioOnlyAvailable: false,
      };
  }
};

const requestSocket = (socket, eventName, payload, timeoutMs = 10000) => new Promise((resolve, reject) => {
  let settled = false;
  const timeout = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    reject(new Error('The real-time server did not respond. Please retry.'));
  }, timeoutMs);

  socket.emit(eventName, payload, (result) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timeout);
    resolve(result || { success: false, message: 'The server returned an empty response.' });
  });
});

const stopStream = (stream) => {
  stream?.getTracks().forEach((track) => track.stop());
};

export default function BookingVideoCall() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { socket, isConnected, connectionError, reconnect } = useSocket();
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const localStream = useRef(null);
  const peerConnection = useRef(null);
  const peerId = useRef('');
  const pendingCandidates = useRef([]);
  const role = useRef('customer');

  const [status, setStatus] = useState('Connecting to secure room...');
  const [error, setError] = useState('');
  const [failureKind, setFailureKind] = useState('');
  const [allowAudioOnly, setAllowAudioOnly] = useState(false);
  const [notice, setNotice] = useState('');
  const [micOn, setMicOn] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [hasMicrophone, setHasMicrophone] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [joined, setJoined] = useState(false);
  const [accessVerified, setAccessVerified] = useState(false);
  const [serviceName, setServiceName] = useState('Online service');
  const [mediaMode, setMediaMode] = useState('video');
  const [mediaAttempt, setMediaAttempt] = useState(0);

  useEffect(() => {
    if (!socket || !isConnected) return undefined;

    let active = true;
    let joinedRoom = false;

    const clearLocalMedia = () => {
      stopStream(localStream.current);
      localStream.current = null;
      if (localVideo.current) localVideo.current.srcObject = null;
    };

    const closePeer = () => {
      peerConnection.current?.close();
      peerConnection.current = null;
      peerId.current = '';
      pendingCandidates.current = [];
      if (remoteVideo.current) remoteVideo.current.srcObject = null;
    };

    const reportSignalError = (message, signalError) => {
      if (!active) return;
      console.error(message, signalError);
      setFailureKind('signal');
      setError('The participant connection could not be established. Retry the call or check your network.');
      setStatus('Connection failed');
    };

    const createPeer = () => {
      if (peerConnection.current) return peerConnection.current;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      localStream.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localStream.current);
      });

      pc.onicecandidate = ({ candidate }) => {
        if (candidate && peerId.current) {
          socket.emit('webrtc_ice_candidate', {
            bookingId,
            to: peerId.current,
            signal: candidate,
          });
        }
      };

      pc.ontrack = ({ streams }) => {
        if (!remoteVideo.current || !streams[0]) return;
        remoteVideo.current.srcObject = streams[0];
        remoteVideo.current.play().catch(() => undefined);
        setStatus('Connected');
        setError('');
        setFailureKind('');
      };

      pc.onconnectionstatechange = () => {
        if (!active) return;
        if (pc.connectionState === 'connected') {
          setStatus('Connected');
          setError('');
          setFailureKind('');
        } else if (pc.connectionState === 'disconnected') {
          setStatus('Connection interrupted. Reconnecting...');
        } else if (pc.connectionState === 'failed') {
          setFailureKind('signal');
          setError('The peer connection failed. A TURN server may be required on this network.');
          setStatus('Connection failed');
        }
      };

      peerConnection.current = pc;
      return pc;
    };

    const flushCandidates = async (pc) => {
      const queued = pendingCandidates.current.splice(0);
      for (const candidate of queued) {
        await pc.addIceCandidate(candidate);
      }
    };

    const handlePeerReady = async ({ bookingId: eventBookingId, peerId: nextPeerId, shouldCreateOffer }) => {
      if (!active || eventBookingId !== bookingId) return;
      try {
        peerId.current = nextPeerId;
        setStatus('Connecting to participant...');
        if (!shouldCreateOffer) return;

        const pc = createPeer();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc_offer', { bookingId, to: nextPeerId, signal: offer });
      } catch (signalError) {
        reportSignalError('CREATE WEBRTC OFFER ERROR:', signalError);
      }
    };

    const handleOffer = async ({ bookingId: eventBookingId, from, signal }) => {
      if (!active || eventBookingId !== bookingId) return;
      try {
        peerId.current = from;
        const pc = createPeer();
        await pc.setRemoteDescription(signal);
        await flushCandidates(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc_answer', { bookingId, to: from, signal: answer });
      } catch (signalError) {
        reportSignalError('HANDLE WEBRTC OFFER ERROR:', signalError);
      }
    };

    const handleAnswer = async ({ bookingId: eventBookingId, signal }) => {
      if (!active || eventBookingId !== bookingId || !peerConnection.current) return;
      try {
        await peerConnection.current.setRemoteDescription(signal);
        await flushCandidates(peerConnection.current);
      } catch (signalError) {
        reportSignalError('HANDLE WEBRTC ANSWER ERROR:', signalError);
      }
    };

    const handleCandidate = async ({ bookingId: eventBookingId, signal }) => {
      if (!active || eventBookingId !== bookingId || !signal) return;
      try {
        const candidate = new RTCIceCandidate(signal);
        if (peerConnection.current?.remoteDescription) {
          await peerConnection.current.addIceCandidate(candidate);
        } else {
          pendingCandidates.current.push(candidate);
        }
      } catch (signalError) {
        reportSignalError('ADD WEBRTC CANDIDATE ERROR:', signalError);
      }
    };

    const handlePeerLeft = ({ bookingId: eventBookingId }) => {
      if (eventBookingId !== bookingId) return;
      closePeer();
      setStatus('The other participant left. Waiting for them to rejoin...');
    };

    socket.on('booking_peer_ready', handlePeerReady);
    socket.on('webrtc_offer', handleOffer);
    socket.on('webrtc_answer', handleAnswer);
    socket.on('webrtc_ice_candidate', handleCandidate);
    socket.on('booking_peer_left', handlePeerLeft);

    const setupCall = async () => {
      setError('');
      setFailureKind('');
      setAllowAudioOnly(false);
      setNotice('');
      setJoined(false);
      setAccessVerified(false);
      setHasCamera(false);
      setHasMicrophone(false);
      setCameraOn(false);
      setMicOn(false);
      setStatus('Checking booking access...');

      try {
        const access = await requestSocket(socket, 'check_booking_call_access', { bookingId });
        if (!active) return;
        if (!access?.success) {
          setFailureKind('access');
          setError(access?.message || 'This booking is not available for a video call.');
          setStatus('Video room unavailable');
          return;
        }

        role.current = access.role;
        setServiceName(access.booking?.serviceName || 'Online service');
        setAccessVerified(true);

        const iceServers = getIceServers();
        if (!hasTurnServer(iceServers)) {
          setNotice('This call is using direct peer connectivity. A TURN server is recommended for restrictive networks.');
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          setFailureKind('media');
          setError('Camera and microphone access is not supported in this browser.');
          setStatus('Media unavailable');
          return;
        }

        setStatus(mediaMode === 'audio' ? 'Preparing microphone...' : 'Preparing camera and microphone...');
        clearLocalMedia();
        const stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(mediaMode));
        if (!active) {
          stopStream(stream);
          return;
        }

        localStream.current = stream;
        if (localVideo.current) {
          localVideo.current.srcObject = stream;
          localVideo.current.play().catch(() => undefined);
        }

        const audioTrack = stream.getAudioTracks()[0];
        const videoTrack = stream.getVideoTracks()[0];
        setHasMicrophone(Boolean(audioTrack));
        setHasCamera(Boolean(videoTrack));
        setMicOn(Boolean(audioTrack?.enabled));
        setCameraOn(Boolean(videoTrack?.enabled));
        setStatus('Joining secure booking room...');

        const joinResult = await requestSocket(socket, 'join_booking_call', { bookingId });
        if (!active) return;
        if (!joinResult?.success) {
          clearLocalMedia();
          setFailureKind('access');
          setError(joinResult?.message || 'Unable to join this call.');
          setStatus('Unable to join');
          return;
        }

        joinedRoom = true;
        role.current = joinResult.role;
        setServiceName(joinResult.booking?.serviceName || 'Online service');
        setJoined(true);
        setStatus('Waiting for the other participant...');
      } catch (setupError) {
        clearLocalMedia();
        if (!active) return;

        const isMediaFailure = [
          'NotAllowedError',
          'SecurityError',
          'NotReadableError',
          'TrackStartError',
          'NotFoundError',
          'OverconstrainedError',
          'AbortError',
        ].includes(setupError?.name);

        if (isMediaFailure) {
          const details = mediaErrorDetails(setupError, mediaMode);
          setFailureKind('media');
          setError(details.message);
          setAllowAudioOnly(details.audioOnlyAvailable);
          setStatus(mediaMode === 'audio' ? 'Microphone unavailable' : 'Camera unavailable');
        } else {
          setFailureKind('connection');
          setError(setupError?.message || 'Unable to start the video call.');
          setStatus('Unable to join');
        }
      }
    };

    setupCall();

    return () => {
      active = false;
      if (joinedRoom) socket.emit('leave_booking_call', { bookingId });
      socket.off('booking_peer_ready', handlePeerReady);
      socket.off('webrtc_offer', handleOffer);
      socket.off('webrtc_answer', handleAnswer);
      socket.off('webrtc_ice_candidate', handleCandidate);
      socket.off('booking_peer_left', handlePeerLeft);
      closePeer();
      clearLocalMedia();
    };
  }, [bookingId, isConnected, mediaAttempt, mediaMode, socket]);

  const retryWithMode = (mode) => {
    setMediaMode(mode);
    setMediaAttempt((value) => value + 1);
  };

  const toggleTrack = (kind) => {
    const track = localStream.current?.getTracks().find((item) => item.kind === kind);
    if (!track) return;

    track.enabled = !track.enabled;
    if (kind === 'audio') setMicOn(track.enabled);
    else setCameraOn(track.enabled);

    if (peerId.current) {
      socket?.emit('booking_media_state', {
        bookingId,
        to: peerId.current,
        media: { kind, enabled: track.enabled },
      });
    }
  };

  const endCall = () => {
    socket?.emit('leave_booking_call', { bookingId });
    stopStream(localStream.current);
    peerConnection.current?.close();
    navigate(role.current === 'provider' ? '/provider/deliveries' : '/profile/service-bookings');
  };

  const realtimeError = !isConnected ? connectionError : '';
  const displayedError = error || realtimeError;
  const displayedFailureKind = error ? failureKind : 'socket';
  const waiting = !displayedError && status !== 'Connected';

  return (
    <main className="grid min-h-[calc(100vh-64px)] place-items-center bg-slate-950 px-4 py-6 text-white sm:px-6">
      <div className="grid w-full max-w-6xl gap-4">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-400">SoulToConnect video</p>
            <h1 className="mt-1 text-2xl font-bold">{serviceName}</h1>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-slate-300">
            <ShieldCheck size={16} className={accessVerified && isConnected ? 'text-emerald-400' : 'text-slate-400'} aria-hidden="true" />
            {accessVerified && isConnected
              ? 'Booking authorized'
              : isConnected
                ? 'Secure booking room'
                : 'Connecting to video service'}
          </span>
        </header>

        {notice && !displayedError && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-700/60 bg-amber-950/50 px-4 py-3 text-sm leading-6 text-amber-100">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {displayedError && (
          <section className="rounded-xl border border-red-700 bg-red-950/70 p-4" role="alert">
            <div className="flex items-start gap-3">
              <AlertTriangle size={19} className="mt-0.5 shrink-0 text-red-300" aria-hidden="true" />
              <div>
                <h2 className="font-bold text-red-100">
                  {displayedFailureKind === 'media'
                    ? 'Media device unavailable'
                    : displayedFailureKind === 'socket'
                      ? 'Real-time connection unavailable'
                      : 'Unable to join video room'}
                </h2>
                <p className="mt-1 text-sm leading-6 text-red-100/85">{displayedError}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {displayedFailureKind === 'media' && (
                <button type="button" onClick={() => retryWithMode('video')} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  <RefreshCw size={15} aria-hidden="true" /> Retry camera
                </button>
              )}
              {displayedFailureKind === 'media' && allowAudioOnly && (
                <button type="button" onClick={() => retryWithMode('audio')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-300/40 px-4 text-sm font-bold text-white hover:bg-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  <Mic size={15} aria-hidden="true" /> Use microphone only
                </button>
              )}
              {displayedFailureKind === 'socket' && (
                <button type="button" onClick={reconnect} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  <RefreshCw size={15} aria-hidden="true" /> Retry connection
                </button>
              )}
              <button type="button" onClick={endCall} className="min-h-10 rounded-lg border border-red-300/40 px-4 text-sm font-bold text-white hover:bg-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Back to bookings
              </button>
            </div>
          </section>
        )}

        <section className="relative min-h-[min(68vh,650px)] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
          <video
            ref={remoteVideo}
            autoPlay
            playsInline
            onClick={() => remoteVideo.current?.play().catch(() => undefined)}
            className="h-full min-h-[min(68vh,650px)] w-full object-cover"
          />

          {waiting && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="px-6 text-center text-slate-300">
                {joined && status.includes('Waiting')
                  ? <UserRound className="mx-auto mb-3 text-slate-400" size={30} aria-hidden="true" />
                  : <Loader2 className="mx-auto mb-3 animate-spin motion-reduce:animate-none" size={27} aria-hidden="true" />}
                <p className="font-semibold">{status}</p>
              </div>
            </div>
          )}

          <div className="absolute bottom-4 right-4 h-[clamp(110px,20vw,210px)] w-[clamp(150px,27vw,300px)] overflow-hidden rounded-xl border-2 border-slate-600 bg-slate-950 shadow-xl">
            <video
              ref={localVideo}
              autoPlay
              muted
              playsInline
              className={`h-full w-full object-cover [transform:scaleX(-1)] ${hasCamera && cameraOn ? 'block' : 'hidden'}`}
            />
            {(!hasCamera || !cameraOn) && (
              <div className="grid h-full place-items-center text-slate-400">
                <div className="text-center">
                  <CameraOff className="mx-auto" size={25} aria-hidden="true" />
                  <p className="mt-2 text-xs">{hasMicrophone ? 'Microphone only' : 'Camera off'}</p>
                </div>
              </div>
            )}
            <span className="absolute left-2 top-2 rounded-md bg-slate-950/75 px-2 py-1 text-[10px] font-bold">You</span>
          </div>
        </section>

        <footer className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => toggleTrack('audio')}
            disabled={!joined || !hasMicrophone}
            aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
            className={controlButtonClass}
          >
            {micOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => (hasCamera ? toggleTrack('video') : retryWithMode('video'))}
            disabled={!joined}
            aria-label={hasCamera ? (cameraOn ? 'Turn camera off' : 'Turn camera on') : 'Retry with camera'}
            className={controlButtonClass}
          >
            {cameraOn ? <Camera aria-hidden="true" /> : <CameraOff aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={endCall}
            aria-label="End call"
            className={`${controlButtonClass} border-red-500 bg-red-600 hover:bg-red-500`}
          >
            <PhoneOff aria-hidden="true" />
          </button>
        </footer>
      </div>
    </main>
  );
}

const controlButtonClass = 'grid size-14 place-items-center rounded-full border border-slate-600 bg-slate-800 text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none';
